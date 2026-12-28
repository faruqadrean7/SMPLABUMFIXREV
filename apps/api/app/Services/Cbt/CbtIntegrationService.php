<?php

namespace App\Services\Cbt;

use App\Models\CbtAccessControl;
use App\Models\CbtGradeSyncReceipt;
use App\Models\Exam;
use App\Models\GradeComponent;
use App\Models\GradePeriod;
use App\Models\Student;
use App\Services\GradeRecorder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CbtIntegrationService
{
    public function __construct(protected GradeRecorder $gradeRecorder) {}

    /** @return array{data: array<int, array<string, mixed>>, next_cursor: ?string} */
    public function accessLocks(?string $updatedAfter): array
    {
        $query = CbtAccessControl::query()->orderBy('updated_at')->orderBy('school_id');
        if ($updatedAfter !== null && trim($updatedAfter) !== '') {
            $query->where('updated_at', '>', $updatedAfter);
        }
        $rows = $query->limit(500)->get();

        return [
            'data' => $rows->map(fn (CbtAccessControl $row): array => [
                'school_id' => $row->school_id,
                'is_locked' => (bool) $row->is_locked,
                'reason' => $row->lock_reason,
                'locked_at' => $row->locked_at?->toISOString(),
                'updated_by' => $row->updated_by,
                'updated_at' => $row->updated_at?->toISOString(),
            ])->all(),
            'next_cursor' => $rows->last()?->updated_at?->toISOString(),
        ];
    }

    /** @param array<string, mixed> $payload */
    public function receiveGrades(array $payload, string $idempotencyKey): array
    {
        $payloadHash = hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($payload, $idempotencyKey, $payloadHash): array {
            $existing = CbtGradeSyncReceipt::where('idempotency_key', $idempotencyKey)->lockForUpdate()->first();
            if ($existing) {
                if (! hash_equals((string) $existing->payload_hash, $payloadHash)) {
                    throw new HttpException(409, 'Idempotency key sudah digunakan untuk muatan berbeda.');
                }

                return $this->receiptResponse($existing);
            }

            $newVersion = (int) $payload['result_version'];
            $latestVersion = CbtGradeSyncReceipt::where('exam_id', $payload['exam_id'])->max('result_version');
            if ($latestVersion !== null && $newVersion < (int) $latestVersion) {
                throw new HttpException(409, 'Versi hasil CBT lebih lama dari sinkronisasi yang sudah diterima.');
            }

            $exam = Exam::query()->whereKey($payload['exam_id'])->where('school_id', $payload['school_id'])->firstOrFail();
            $componentId = $exam->gradebook_component_id;
            $periodId = $exam->gradebook_period_id;
            if (! $componentId || ! $periodId) {
                throw new HttpException(422, 'Ujian CBT belum dipetakan ke komponen dan periode buku nilai.');
            }
            $component = GradeComponent::query()->whereKey($componentId)->firstOrFail();
            $period = GradePeriod::query()->whereKey($periodId)->lockForUpdate()->firstOrFail();
            if ($period->status === 'locked') {
                throw new HttpException(422, 'Periode buku nilai telah dikunci. Sinkronisasi CBT ditunda.');
            }

            $items = is_array($payload['items'] ?? null) ? $payload['items'] : [];
            if ($items === []) {
                throw new HttpException(422, 'Tidak ada nilai CBT yang dikirim.');
            }
            $studentIds = collect($items)->pluck('student_external_id')->filter()->unique()->values();
            $students = Student::query()->where('school_id', $payload['school_id'])->whereIn('id', $studentIds)->pluck('id')->map(static fn ($id): string => (string) $id)->flip();
            if ($students->count() !== $studentIds->count()) {
                throw new HttpException(422, 'Terdapat peserta CBT di luar sekolah atau tidak ditemukan.');
            }
            if ($component->subject_id !== $exam->subject_id) {
                throw new HttpException(422, 'Komponen buku nilai tidak sesuai dengan mata pelajaran ujian.');
            }

            $accepted = 0;
            $skippedLocked = 0;
            $skippedResultIds = [];
            foreach ($items as $item) {
                $value = (float) ($item['value'] ?? -1);
                if ($value < 0 || $value > 100) {
                    throw new HttpException(422, 'Nilai CBT harus berada dalam rentang 0 sampai 100.');
                }
                $locked = DB::table('grades')->where('student_id', $item['student_external_id'])->where('component_id', $component->id)->where('period_id', $period->id)->whereNotNull('locked_at')->exists();
                if ($locked) {
                    $skippedLocked++;
                    $skippedResultIds[] = (string) $item['result_id'];

                    continue;
                }
                $this->gradeRecorder->recordAuto(
                    studentId: (string) $item['student_external_id'],
                    componentId: (string) $component->id,
                    periodId: (string) $period->id,
                    value: $value,
                    changeSource: GradeRecorder::SOURCE_CBT,
                    examId: (string) $exam->id,
                    note: 'Sinkronisasi nilai CBT Rust',
                );
                $accepted++;
            }

            $receipt = CbtGradeSyncReceipt::create([
                'job_id' => $payload['job_id'],
                'exam_id' => $exam->id,
                'school_id' => $exam->school_id,
                'result_version' => $newVersion,
                'idempotency_key' => $idempotencyKey,
                'payload_hash' => $payloadHash,
                'status' => $skippedLocked > 0 ? 'partial' : 'accepted',
                'accepted_count' => $accepted,
                'skipped_locked_count' => $skippedLocked,
                'skipped_result_ids' => $skippedResultIds,
                'receipt_code' => 'CBT-'.strtoupper(Str::random(24)),
            ]);
            $exam->forceFill(['gradebook_synced_at' => now()])->save();

            return $this->receiptResponse($receipt);
        });
    }

    /** @return array<string, mixed> */
    private function receiptResponse(CbtGradeSyncReceipt $receipt): array
    {
        return [
            'receipt_id' => $receipt->id,
            'receipt_code' => $receipt->receipt_code,
            'job_id' => $receipt->job_id,
            'status' => $receipt->status,
            'accepted_count' => (int) $receipt->accepted_count,
            'skipped_locked_count' => (int) $receipt->skipped_locked_count,
            'skipped_result_ids' => $receipt->skipped_result_ids ?? [],
        ];
    }
}
