<?php

namespace App\Services\Cbt;

use App\Models\AuditLog;
use App\Models\CbtSyncLog;
use App\Models\Exam;
use App\Models\ExamAnswer;
use App\Models\ExamParticipant;
use App\Models\ExamQuestion;
use App\Models\ExamSession;
use App\Models\ExamViolation;
use App\Models\User;
use App\Services\Concerns\GuardsExamOwnership;
use App\Services\Cbt\ExamGradingService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ExamSyncService
{
    use GuardsExamOwnership;

    /**
     * BE-CBT-11: Ekspor Paket Soal & Peserta untuk Server Lokal Sekolah.
     * POST /api/v1/cbt/sync/pull
     */
    public function pullPackage(array $data, Request $request): array
    {
        $examId = $data['exam_id'];
        $nodeId = $data['node_id'];
        $syncToken = $data['sync_token'] ?? null;
        $syncBatchId = $data['sync_batch_id'] ?? null;
        $roomId = $data['room_id'] ?? null;

        $exam = Exam::with(['subject', 'questions.question.options', 'rooms.room'])->findOrFail($examId);
        $user = $request->user('sanctum') ?? $request->user();
        $this->authorizeSyncNodeOrAdmin($exam, $syncToken, $user);

        $participantsQuery = ExamParticipant::with(['student'])
            ->where('exam_id', $examId);

        if ($roomId) {
            $participantsQuery->where('exam_room_id', $roomId);
        }

        $participants = $participantsQuery->get();

        // P1-08 & AGENTS.md §6.6: Kunci jawaban (is_correct, is_correct_hash, match_key)
        // DILARANG keras dikirim dalam paket sinkronisasi node lokal. Penilaian resmi
        // tetap dilakukan terpusat saat push via ExamGradingService.
        $questionsPayload = $exam->questions->map(function ($eq) {
            $q = $eq->question;
            if (! $q) {
                return null;
            }

            return [
                'id' => $q->id,
                'sort_order' => $eq->sort_order,
                'weight' => (float) ($eq->weight_override ?? $q->weight ?? 1.0),
                'package_code' => $eq->package_code,
                'question_type' => $q->question_type,
                'body' => $q->body,
                'options' => $q->options->map(function ($opt) {
                    return [
                        'id' => $opt->id,
                        'label' => $opt->label,
                        'body' => $opt->body,
                    ];
                })->all(),
            ];
        })->filter()->values()->all();

        $participantsPayload = $participants->map(function ($p) {
            return [
                'participant_id' => $p->id,
                'student_id' => $p->student_id,
                'student_name' => $p->student?->full_name,
                'student_nis' => $p->student?->nis,
                'exam_room_id' => $p->exam_room_id,
                'package_code' => $p->package_code,
                'seed' => Str::random(12),
            ];
        })->all();

        $serializedData = json_encode([
            'exam_id' => $exam->id,
            'questions' => $questionsPayload,
            'participants_count' => count($participantsPayload),
        ]);
        $packageHash = hash('sha256', $serializedData);

        // Catat ke cbt_sync_logs
        CbtSyncLog::create([
            'school_id' => $exam->school_id,
            'exam_id' => $exam->id,
            'node_id' => $nodeId,
            'sync_batch_id' => $syncBatchId,
            'sync_type' => 'pull',
            'package_hash' => $packageHash,
            'records_count' => count($participantsPayload),
            'status' => 'success',
            'meta' => [
                'room_id' => $roomId,
                'ip' => $request->ip(),
            ],
        ]);

        $this->logAudit(
            $request->user()?->id,
            'cbt.sync_pull',
            'exams',
            $exam->id,
            null,
            ['node_id' => $nodeId, 'package_hash' => $packageHash, 'participants' => count($participantsPayload)],
            $request
        );

        return [
            'status' => 'success',
            'node_id' => $nodeId,
            'package_hash' => $packageHash,
            'exported_at' => Carbon::now()->toIso8601String(),
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'subject_name' => $exam->subject?->name,
                'exam_type' => $exam->exam_type,
                'duration_min' => $exam->duration_min,
                'passing_grade' => (float) $exam->passing_grade,
                'start_at' => $exam->start_at?->toIso8601String(),
                'end_at' => $exam->end_at?->toIso8601String(),
                'shuffle_questions' => $exam->shuffle_questions,
                'shuffle_options' => $exam->shuffle_options,
            ],
            'questions' => $questionsPayload,
            'participants' => $participantsPayload,
        ];
    }

    /**
     * BE-CBT-11: Sinkronisasi Hasil Ujian Offline dari Server Lokal ke Server Pusat.
     * POST /api/v1/cbt/sync/push
     */
    public function pushResults(array $data, Request $request): array
    {
        $examId = $data['exam_id'];
        $nodeId = $data['node_id'];
        $syncToken = $data['sync_token'] ?? null;
        $syncBatchId = $data['sync_batch_id'] ?? null;
        $sessionsData = $data['sessions'] ?? [];

        $exam = Exam::findOrFail($examId);
        $user = $request->user('sanctum') ?? $request->user();
        $this->authorizeSyncNodeOrAdmin($exam, $syncToken, $user);

        $enrolledStudentLookup = array_flip(
            ExamParticipant::where('exam_id', $exam->id)->pluck('student_id')->all()
        );
        $examQuestionLookup = array_flip(
            ExamQuestion::where('exam_id', $exam->id)->pluck('question_id')->all()
        );

        // P1-11: Validasi seluruh student_id & question_id benar-benar milik ujian ini sebelum transaksi
        foreach ($sessionsData as $item) {
            $studentId = $item['student_id'] ?? null;
            if (! $studentId || ! isset($enrolledStudentLookup[$studentId])) {
                throw new HttpException(422, 'Data sinkronisasi ditolak: Terdapat peserta yang tidak terdaftar pada ujian ini.');
            }
            if (! empty($item['answers']) && is_array($item['answers'])) {
                foreach ($item['answers'] as $ans) {
                    $questionId = $ans['question_id'] ?? null;
                    if (! $questionId || ! isset($examQuestionLookup[$questionId])) {
                        throw new HttpException(422, 'Data sinkronisasi ditolak: Terdapat soal yang tidak termasuk pada ujian ini.');
                    }
                }
            }
        }

        $processedSessions = 0;
        $processedAnswers = 0;
        $conflictCount = 0;
        $processedSessionIds = [];

        DB::transaction(function () use ($exam, $sessionsData, &$processedSessions, &$processedAnswers, &$conflictCount, &$processedSessionIds) {
            foreach ($sessionsData as $item) {
                $studentId = $item['student_id'];
                $session = ExamSession::where('exam_id', $exam->id)
                    ->where('student_id', $studentId)
                    ->first();

                $startedAt = ! empty($item['started_at']) ? Carbon::parse($item['started_at']) : Carbon::now()->subMinutes($exam->duration_min);
                $submittedAt = ! empty($item['submitted_at']) ? Carbon::parse($item['submitted_at']) : Carbon::now();
                $deadlineAt = $startedAt->copy()->addMinutes($exam->duration_min);

                if (! $session) {
                    $session = ExamSession::create([
                        'exam_id' => $exam->id,
                        'student_id' => $studentId,
                        'status' => 'selesai',
                        'started_at' => $startedAt,
                        'deadline_at' => $deadlineAt,
                        'ends_at' => $deadlineAt,
                        'submitted_at' => $submittedAt,
                        'seed' => $item['seed'] ?? Str::random(10),
                    ]);
                } else {
                    // Idempotency: Jika sesi sudah berstatus selesai di server pusat, lewati penimpaan jawaban & pelanggaran
                    if ($session->status === 'selesai' && $session->score !== null) {
                        $conflictCount++;
                        // Count the record as accepted/idempotently handled in
                        // the response, while leaving the authoritative score
                        // and answers untouched.
                        $processedSessions++;

                        continue;
                    } else {
                        $session->status = 'selesai';
                        $session->deadline_at = $session->deadline_at ?? $deadlineAt;
                        $session->ends_at = $session->ends_at ?? $session->deadline_at;
                        $session->submitted_at = $submittedAt;
                        $session->save();
                    }
                }

                $processedSessions++;
                $processedSessionIds[] = $session->id;

                // Sinkronkan lembar jawaban
                if (! empty($item['answers']) && is_array($item['answers'])) {
                    foreach ($item['answers'] as $ans) {
                        $questionId = $ans['question_id'];
                        $answerVal = $ans['answer'] ?? null;

                        ExamAnswer::updateOrCreate(
                            [
                                'session_id' => $session->id,
                                'question_id' => $questionId,
                            ],
                            [
                                'answer' => $answerVal,
                                'is_flagged' => (bool) ($ans['is_flagged'] ?? false),
                                'answered_at' => ! empty($ans['answered_at']) ? Carbon::parse($ans['answered_at']) : Carbon::now(),
                            ]
                        );

                        $processedAnswers++;
                    }
                }

                // Sinkronkan rekaman pelanggaran jika ada
                if (! empty($item['violations']) && is_array($item['violations'])) {
                    $knownFingerprints = ExamViolation::where('session_id', $session->id)
                        ->get(['client_event_id', 'violation_type', 'meta', 'occurred_at'])
                        ->mapWithKeys(fn (ExamViolation $existing): array => [
                            $existing->client_event_id ?: $this->violationFingerprint(
                                $existing->violation_type,
                                $existing->meta,
                                $existing->occurred_at?->toIso8601String()
                            ) => true,
                        ])
                        ->all();

                    foreach ($item['violations'] as $viol) {
                        $violationType = $viol['violation_type'] ?? 'offline_event';
                        $meta = $viol['meta'] ?? null;
                        $occurredAt = ! empty($viol['occurred_at'])
                            ? Carbon::parse($viol['occurred_at'])
                            : Carbon::now();
                        $fingerprint = $viol['client_event_id'] ?? $this->violationFingerprint($violationType, $meta, $occurredAt->toIso8601String());

                        if (isset($knownFingerprints[$fingerprint])) {
                            continue;
                        }

                        ExamViolation::create([
                            'session_id' => $session->id,
                            'client_event_id' => $viol['client_event_id'] ?? null,
                            'violation_type' => $violationType,
                            'meta' => $meta,
                            'occurred_at' => $occurredAt,
                        ]);
                        $knownFingerprints[$fingerprint] = true;
                    }
                }
            }
        });

        // Offline sessions must receive the same objective grading as online
        // submissions before the sync response is considered complete.
        foreach (array_unique($processedSessionIds) as $sessionId) {
            app(ExamGradingService::class)->gradeSessionObjectiveAnswers(
                ExamSession::findOrFail($sessionId)
            );
        }

        $packageHash = hash('sha256', $nodeId.$examId.count($sessionsData).Carbon::now()->timestamp);

        // Catat ke cbt_sync_logs
        CbtSyncLog::create([
            'school_id' => $exam->school_id,
            'exam_id' => $exam->id,
            'node_id' => $nodeId,
            'sync_batch_id' => $syncBatchId,
            'sync_type' => 'push',
            'package_hash' => $packageHash,
            'records_count' => $processedSessions,
            'status' => 'success',
            'meta' => [
                'processed_answers' => $processedAnswers,
                'conflicts' => $conflictCount,
                'ip' => $request->ip(),
            ],
        ]);

        $this->logAudit(
            $request->user()?->id,
            'cbt.sync_push',
            'exams',
            $exam->id,
            null,
            ['node_id' => $nodeId, 'sessions_count' => $processedSessions, 'answers_count' => $processedAnswers],
            $request
        );

        return [
            'status' => 'success',
            'exam_id' => $exam->id,
            'node_id' => $nodeId,
            'processed_sessions' => $processedSessions,
            'processed_answers' => $processedAnswers,
            'conflicts' => $conflictCount,
            'synced_at' => Carbon::now()->toIso8601String(),
        ];
    }

    protected function violationFingerprint(string $type, ?array $meta, ?string $occurredAt): string
    {
        if (is_array($meta)) {
            ksort($meta);
        }

        return hash('sha256', json_encode([
            'type' => $type,
            'meta' => $meta,
            'occurred_at' => $occurredAt,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    protected function authorizeSyncNodeOrAdmin(Exam $exam, ?string $syncToken, ?User $user): void
    {
        // 1. Otorisasi via Node Token
        if (! empty($syncToken)) {
            if ($exam->sync_node_token && hash_equals($exam->sync_node_token, $syncToken)) {
                return;
            }
            if (config('services.cbt.master_sync_token') && hash_equals(config('services.cbt.master_sync_token'), $syncToken)) {
                return;
            }
        }

        // 2. Otorisasi via User Role / Pemilik Ujian (P1-11: cbt.exam.manage tidak bypass kepemilikan)
        if ($user && $this->canManageExam($exam, $user)) {
            return;
        }

        throw new HttpException(403, 'Akses ditolak: Token sinkronisasi tidak valid atau tidak memiliki hak akses server lokal.');
    }

    protected function logAudit(
        ?string $actorId,
        string $action,
        string $entity,
        ?string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
