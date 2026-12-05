<?php

namespace App\Services\TataUsaha;

use App\Models\AuditLog;
use App\Models\File as StorageFile;
use App\Models\TuAgenda;
use App\Models\TuDocument;
use App\Models\TuLetter;
use App\Models\TuNumberingConfig;
use App\Models\TuServiceRequest;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class TataUsahaService
{
    private const ROMAN_MONTHS = [
        1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV',
        5 => 'V', 6 => 'VI', 7 => 'VII', 8 => 'VIII',
        9 => 'IX', 10 => 'X', 11 => 'XI', 12 => 'XII',
    ];

    public function resolveSchoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function getNumberingConfig(?string $schoolId): TuNumberingConfig
    {
        return TuNumberingConfig::firstOrCreate(
            ['school_id' => $schoolId],
            [
                'pattern' => '{seq}/{code}/SMP-LAB/{roman_month}/{year}',
                'institution_code' => 'SMP-LAB',
                'seq_padding' => 3,
                'reset_yearly' => true,
            ]
        );
    }

    public function updateNumberingConfig(?string $schoolId, array $data, User $actor, Request $request): TuNumberingConfig
    {
        $config = $this->getNumberingConfig($schoolId);
        $old = $config->toArray();

        $config->update([
            'pattern' => $data['pattern'],
            'institution_code' => $data['institution_code'] ?? $config->institution_code,
            'seq_padding' => $data['seq_padding'] ?? $config->seq_padding,
            'reset_yearly' => $data['reset_yearly'] ?? $config->reset_yearly,
        ]);

        $this->logAudit($actor->id, 'tu.numbering_config.updated', 'TuNumberingConfig', $config->id, $old, $config->toArray(), $request);

        return $config->fresh();
    }

    /**
     * Format penomoran formal default: {seq}/{code}/{institution}/{roman_month}/{year}
     * Contoh: 001/TU/SMP-LAB/XII/2026
     */
    public function generateFormalNumber(?string $schoolId, string $classificationCode, ?string $dateStr = null): string
    {
        $config = $this->getNumberingConfig($schoolId);
        $date = $dateStr ? Carbon::parse($dateStr) : Carbon::now();
        $year = (int) $date->format('Y');
        $month = (int) $date->format('n');
        $romanMonth = self::ROMAN_MONTHS[$month] ?? 'I';

        $countQuery = TuLetter::withTrashed()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        if ($config->reset_yearly) {
            $countQuery->whereYear('letter_date', $year);
        }

        $nextSeq = $countQuery->count() + 1;
        $seqFormatted = str_pad((string) $nextSeq, max(1, (int) $config->seq_padding), '0', STR_PAD_LEFT);
        $code = strtoupper(trim($classificationCode ?: 'TU'));

        $pattern = $config->pattern ?: '{seq}/{code}/SMP-LAB/{roman_month}/{year}';
        $number = str_replace(
            ['{seq}', '{code}', '{institution}', '{roman_month}', '{month}', '{year}'],
            [$seqFormatted, $code, $config->institution_code, $romanMonth, str_pad((string) $month, 2, '0', STR_PAD_LEFT), (string) $year],
            $pattern
        );

        // Pastikan unik jika pola custom tanpa {seq} atau bentrok
        while (TuLetter::withTrashed()->where('letter_number', $number)->exists()) {
            $nextSeq++;
            $seqFormatted = str_pad((string) $nextSeq, max(1, (int) $config->seq_padding), '0', STR_PAD_LEFT);
            $number = str_replace(
                ['{seq}', '{code}', '{institution}', '{roman_month}', '{month}', '{year}'],
                [$seqFormatted, $code, $config->institution_code, $romanMonth, str_pad((string) $month, 2, '0', STR_PAD_LEFT), (string) $year],
                $pattern
            );
        }

        return $number;
    }

    public function getDashboardSummary(User $user): array
    {
        $schoolId = $this->resolveSchoolScope($user);
        $letterBase = TuLetter::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $docBase = TuDocument::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $reqBase = TuServiceRequest::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $agendaBase = TuAgenda::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        $config = $this->getNumberingConfig($user->school_id);

        return [
            'letters_in_count' => (clone $letterBase)->where('direction', 'masuk')->count(),
            'letters_out_count' => (clone $letterBase)->where('direction', 'keluar')->count(),
            'pending_dispositions_count' => (clone $letterBase)->where('direction', 'masuk')->where('status', 'terdaftar')->count(),
            'documents_count' => (clone $docBase)->count(),
            'service_requests_pending' => (clone $reqBase)->whereIn('status', ['diajukan', 'diproses'])->count(),
            'upcoming_agendas_count' => (clone $agendaBase)->where('event_date', '>=', Carbon::today()->toDateString())->count(),
            'numbering_config' => $config,
            'preview_next_number' => $this->generateFormalNumber($user->school_id, 'TU'),
        ];
    }

    public function listLetters(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuLetter::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['direction']), fn ($q) => $q->where('direction', $filters['direction']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('letter_number', 'ilike', "%{$s}%")
                        ->orWhere('subject', 'ilike', "%{$s}%")
                        ->orWhere('sender_or_recipient', 'ilike', "%{$s}%");
                });
            })
            ->orderByDesc('letter_date')
            ->orderByDesc('created_at')
            ->paginate(max(1, min(100, (int) ($filters['limit'] ?? 20))));
    }

    public function createLetter(User $user, array $data, ?UploadedFile $attachment, Request $request): TuLetter
    {
        return DB::transaction(function () use ($user, $data, $attachment, $request) {
            $schoolId = $user->school_id;
            $fileId = $attachment ? $this->storePrivateFile($attachment, $schoolId, $user->id, 'TuLetter') : null;

            $letterNumber = trim((string) ($data['letter_number'] ?? ''));
            if ($letterNumber === '') {
                $letterNumber = $this->generateFormalNumber(
                    $schoolId,
                    $data['classification_code'] ?? 'TU',
                    $data['letter_date'] ?? null
                );
            }

            $letter = TuLetter::create([
                'school_id' => $schoolId,
                'direction' => $data['direction'],
                'letter_number' => $letterNumber,
                'classification_code' => strtoupper($data['classification_code'] ?? 'TU'),
                'subject' => $data['subject'],
                'sender_or_recipient' => $data['sender_or_recipient'],
                'letter_date' => $data['letter_date'],
                'priority' => $data['priority'] ?? 'biasa',
                'status' => $data['status'] ?? 'terdaftar',
                'summary' => $data['summary'] ?? null,
                'file_id' => $fileId,
                'created_by' => $user->id,
                'updated_by' => $user->id,
            ]);

            $this->logAudit($user->id, 'tu.letter.created', 'TuLetter', $letter->id, null, $letter->toArray(), $request);

            return $letter;
        });
    }

    public function disposeLetter(User $user, string $id, array $data, Request $request): TuLetter
    {
        $letter = $this->findScoped(TuLetter::class, $id, $user);
        $old = $letter->toArray();

        $letter->update([
            'status' => $data['status'] ?? 'disposisi',
            'disposition_to' => $data['disposition_to'],
            'disposition_note' => $data['disposition_note'] ?? null,
            'disposition_at' => now(),
            'disposition_by' => $user->id,
            'updated_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'tu.letter.disposed', 'TuLetter', $letter->id, $old, $letter->toArray(), $request);

        return $letter->fresh();
    }

    public function deleteLetter(User $user, string $id, Request $request): void
    {
        $letter = $this->findScoped(TuLetter::class, $id, $user);
        $old = $letter->toArray();
        $letter->delete();
        $this->logAudit($user->id, 'tu.letter.deleted', 'TuLetter', $id, $old, null, $request);
    }

    public function listDocuments(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuDocument::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['category']), fn ($q) => $q->where('category', $filters['category']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('code', 'ilike', "%{$s}%")
                        ->orWhere('title', 'ilike', "%{$s}%");
                });
            })
            ->orderByDesc('created_at')
            ->paginate(max(1, min(100, (int) ($filters['limit'] ?? 20))));
    }

    public function createDocument(User $user, array $data, ?UploadedFile $attachment, Request $request): TuDocument
    {
        return DB::transaction(function () use ($user, $data, $attachment, $request) {
            $schoolId = $user->school_id;
            $fileId = $attachment ? $this->storePrivateFile($attachment, $schoolId, $user->id, 'TuDocument') : null;

            $doc = TuDocument::create([
                'school_id' => $schoolId,
                'code' => $data['code'] ?? ('DOK-'.strtoupper(Str::random(6))),
                'title' => $data['title'],
                'category' => $data['category'],
                'rack_location' => $data['rack_location'] ?? null,
                'document_year' => $data['document_year'] ?? (int) date('Y'),
                'valid_until' => $data['valid_until'] ?? null,
                'status' => $data['status'] ?? 'aktif',
                'description' => $data['description'] ?? null,
                'file_id' => $fileId,
                'created_by' => $user->id,
            ]);

            $this->logAudit($user->id, 'tu.document.created', 'TuDocument', $doc->id, null, $doc->toArray(), $request);

            return $doc;
        });
    }

    public function deleteDocument(User $user, string $id, Request $request): void
    {
        $doc = $this->findScoped(TuDocument::class, $id, $user);
        $old = $doc->toArray();
        $doc->delete();
        $this->logAudit($user->id, 'tu.document.deleted', 'TuDocument', $id, $old, null, $request);
    }

    public function listServiceRequests(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuServiceRequest::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['service_type']), fn ($q) => $q->where('service_type', $filters['service_type']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('request_no', 'ilike', "%{$s}%")
                        ->orWhere('applicant_name', 'ilike', "%{$s}%")
                        ->orWhere('purpose', 'ilike', "%{$s}%");
                });
            })
            ->orderByDesc('created_at')
            ->paginate(max(1, min(100, (int) ($filters['limit'] ?? 20))));
    }

    public function createServiceRequest(User $user, array $data, Request $request): TuServiceRequest
    {
        $requestNo = 'TU-REQ-'.date('Y').'-'.strtoupper(Str::random(5));
        $item = TuServiceRequest::create([
            'school_id' => $user->school_id,
            'request_no' => $requestNo,
            'service_type' => $data['service_type'],
            'applicant_name' => $data['applicant_name'],
            'applicant_role' => $data['applicant_role'] ?? 'siswa',
            'applicant_identifier' => $data['applicant_identifier'] ?? null,
            'purpose' => $data['purpose'],
            'copies_count' => $data['copies_count'] ?? 1,
            'status' => 'diajukan',
            'notes' => $data['notes'] ?? null,
        ]);

        $this->logAudit($user->id, 'tu.service_request.created', 'TuServiceRequest', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function processServiceRequest(User $user, string $id, array $data, Request $request): TuServiceRequest
    {
        $item = $this->findScoped(TuServiceRequest::class, $id, $user);
        $old = $item->toArray();

        $issuedNumber = $item->issued_letter_number;
        if (($data['status'] ?? '') === 'selesai' && empty($issuedNumber)) {
            $code = $item->service_type === 'legalisir' ? 'LEG' : 'KET';
            $issuedNumber = $this->generateFormalNumber($user->school_id, $code);
        }

        $item->update([
            'status' => $data['status'],
            'issued_letter_number' => $data['issued_letter_number'] ?? $issuedNumber,
            'notes' => $data['notes'] ?? $item->notes,
            'processed_by' => $user->id,
            'processed_at' => now(),
        ]);

        $this->logAudit($user->id, 'tu.service_request.processed', 'TuServiceRequest', $item->id, $old, $item->toArray(), $request);

        return $item->fresh();
    }

    public function listAgendas(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuAgenda::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where('title', 'ilike', "%{$s}%");
            })
            ->orderBy('event_date')
            ->paginate(max(1, min(100, (int) ($filters['limit'] ?? 20))));
    }

    public function createAgenda(User $user, array $data, Request $request): TuAgenda
    {
        $agenda = TuAgenda::create([
            'school_id' => $user->school_id,
            'title' => $data['title'],
            'category' => $data['category'] ?? 'rapat',
            'event_date' => $data['event_date'],
            'start_time' => $data['start_time'] ?? null,
            'end_time' => $data['end_time'] ?? null,
            'location' => $data['location'] ?? null,
            'pic_name' => $data['pic_name'] ?? null,
            'status' => $data['status'] ?? 'terjadwal',
            'description' => $data['description'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'tu.agenda.created', 'TuAgenda', $agenda->id, null, $agenda->toArray(), $request);

        return $agenda;
    }

    public function updateAgenda(User $user, string $id, array $data, Request $request): TuAgenda
    {
        $agenda = $this->findScoped(TuAgenda::class, $id, $user);
        $old = $agenda->toArray();
        $agenda->update(array_intersect_key($data, array_flip(['title', 'category', 'event_date', 'start_time', 'end_time', 'location', 'pic_name', 'status', 'description'])));
        $this->logAudit($user->id, 'tu.agenda.updated', 'TuAgenda', $agenda->id, $old, $agenda->toArray(), $request);

        return $agenda->fresh();
    }

    public function deleteAgenda(User $user, string $id, Request $request): void
    {
        $agenda = $this->findScoped(TuAgenda::class, $id, $user);
        $old = $agenda->toArray();
        $agenda->delete();
        $this->logAudit($user->id, 'tu.agenda.deleted', 'TuAgenda', $id, $old, null, $request);
    }

    private function findScoped(string $modelClass, string $id, User $user)
    {
        $record = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($record->school_id) && (string) $record->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data berada di luar sekolah penugasan Anda.');
        }

        return $record;
    }

    private function storePrivateFile(UploadedFile $file, ?string $schoolId, string $ownerId, string $ownerType): string
    {
        $ext = $file->getClientOriginalExtension() ?: 'bin';
        $objectKey = 'tata-usaha/'.Str::uuid().".{$ext}";
        Storage::disk('local')->put($objectKey, file_get_contents($file->getRealPath()));

        $stored = StorageFile::create([
            'school_id' => $schoolId,
            'owner_id' => $ownerId,
            'owner_type' => $ownerType,
            'bucket' => 'local',
            'object_key' => $objectKey,
            'mime_type' => $file->getClientMimeType() ?: 'application/octet-stream',
            'size_bytes' => $file->getSize() ?: 0,
            'visibility' => 'privat',
        ]);

        return $stored->id;
    }

    private function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
    {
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
