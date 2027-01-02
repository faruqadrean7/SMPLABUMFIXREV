<?php

namespace App\Services\TataUsaha;

use App\Models\AuditLog;
use App\Models\File as StorageFile;
use App\Models\School;
use App\Models\Student;
use App\Models\TuAgenda;
use App\Models\TuDocument;
use App\Models\TuLetter;
use App\Models\TuNumberingConfig;
use App\Models\TuServiceRequest;
use App\Models\User;
use App\Services\Academic\ReportPdfRenderer;
use App\Services\SiteSettingService;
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

    public const CLASSIFICATION_PRESETS = [
        ['code' => '000', 'label' => '000 — Umum & Ketatalaksanaan'],
        ['code' => '421.3', 'label' => '421.3 — Pendidikan Menengah (SMP) / Kurikulum & Kesiswaan'],
        ['code' => '800', 'label' => '800 — Kepegawaian & SK Tugas'],
        ['code' => '900', 'label' => '900 — Keuangan & Administrasi BOS'],
        ['code' => 'TU', 'label' => 'TU — Administrasi Umum Tata Usaha'],
        ['code' => 'SK', 'label' => 'SK — Surat Keputusan'],
        ['code' => 'UND', 'label' => 'UND — Undangan Rapat / Kegiatan'],
        ['code' => 'KET', 'label' => 'KET — Surat Keterangan'],
        ['code' => 'LEG', 'label' => 'LEG — Pengesahan & Legalisir'],
        ['code' => 'SP', 'label' => 'SP — Surat Tugas / Pengantar'],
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
     * Mengecek keunikan lintas tabel tu_letters dan tu_service_requests untuk mencegah duplikasi.
     */
    public function generateFormalNumber(?string $schoolId, string $classificationCode, ?string $dateStr = null): string
    {
        $config = $this->getNumberingConfig($schoolId);
        $date = $dateStr ? Carbon::parse($dateStr) : Carbon::now();
        $year = (int) $date->format('Y');
        $month = (int) $date->format('n');
        $romanMonth = self::ROMAN_MONTHS[$month] ?? 'I';

        $letterCountQuery = TuLetter::withTrashed()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $serviceCountQuery = TuServiceRequest::withTrashed()
            ->whereNotNull('issued_letter_number')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        if ($config->reset_yearly) {
            $letterCountQuery->whereYear('letter_date', $year);
            $serviceCountQuery->whereYear('created_at', $year);
        }

        $nextSeq = $letterCountQuery->count() + $serviceCountQuery->count() + 1;
        $code = strtoupper(trim($classificationCode ?: 'TU'));
        $pattern = $config->pattern ?: '{seq}/{code}/SMP-LAB/{roman_month}/{year}';

        $formatNumber = function (int $seq) use ($config, $code, $pattern, $romanMonth, $month, $year): string {
            $seqFormatted = str_pad((string) $seq, max(1, (int) $config->seq_padding), '0', STR_PAD_LEFT);

            return str_replace(
                ['{seq}', '{code}', '{institution}', '{roman_month}', '{month}', '{year}'],
                [$seqFormatted, $code, $config->institution_code, $romanMonth, str_pad((string) $month, 2, '0', STR_PAD_LEFT), (string) $year],
                $pattern
            );
        };

        $number = $formatNumber($nextSeq);

        while ($this->letterNumberExists($number, $schoolId)) {
            $nextSeq++;
            $number = $formatNumber($nextSeq);
        }

        return $number;
    }

    private function letterNumberExists(string $number, ?string $schoolId): bool
    {
        $inLetters = TuLetter::withTrashed()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('letter_number', $number)
            ->exists();

        if ($inLetters) {
            return true;
        }

        return TuServiceRequest::withTrashed()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('issued_letter_number', $number)
            ->exists();
    }

    private function generateAgendaNumber(?string $schoolId, ?string $dateStr = null): string
    {
        $date = $dateStr ? Carbon::parse($dateStr) : Carbon::now();
        $year = (int) $date->format('Y');

        $seq = TuLetter::withTrashed()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->whereYear('letter_date', $year)
            ->count() + 1;

        $candidate = sprintf('AGD/%d/%04d', $year, $seq);
        while (TuLetter::withTrashed()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('agenda_no', $candidate)->exists()) {
            $seq++;
            $candidate = sprintf('AGD/%d/%04d', $year, $seq);
        }

        return $candidate;
    }

    private function generateVerifyToken(): string
    {
        return 'TU-'.strtoupper(Str::random(12));
    }

    public function getDashboardSummary(User $user): array
    {
        $schoolId = $this->resolveSchoolScope($user);
        $letterBase = TuLetter::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $docBase = TuDocument::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $reqBase = TuServiceRequest::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $agendaBase = TuAgenda::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        $configSchoolId = $schoolId ?? $user->school_id;
        $config = $this->getNumberingConfig($configSchoolId);
        $today = Carbon::today();
        $expiringLimit = (clone $today)->addDays(30)->toDateString();

        return [
            'letters_in_count' => (clone $letterBase)->where('direction', 'masuk')->count(),
            'letters_out_count' => (clone $letterBase)->where('direction', 'keluar')->count(),
            'pending_dispositions_count' => (clone $letterBase)->where('direction', 'masuk')->where('status', 'terdaftar')->count(),
            'disposed_active_count' => (clone $letterBase)->where('direction', 'masuk')->where('status', 'disposisi')->count(),
            'documents_count' => (clone $docBase)->count(),
            'documents_expiring_soon_count' => (clone $docBase)
                ->where('status', 'aktif')
                ->whereNotNull('valid_until')
                ->whereBetween('valid_until', [$today->toDateString(), $expiringLimit])
                ->count(),
            'service_requests_pending' => (clone $reqBase)->whereIn('status', ['diajukan', 'diproses'])->count(),
            'service_requests_completed' => (clone $reqBase)->where('status', 'selesai')->count(),
            'upcoming_agendas_count' => (clone $agendaBase)->where('event_date', '>=', $today->toDateString())->count(),
            'numbering_config' => $config,
            'preview_next_number' => $this->generateFormalNumber($configSchoolId, 'TU'),
            'classification_presets' => self::CLASSIFICATION_PRESETS,
        ];
    }

    public function listLetters(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuLetter::query()
            ->with(['file', 'dispositionByUser:id,username,email'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['direction']), fn ($q) => $q->where('direction', $filters['direction']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['priority']), fn ($q) => $q->where('priority', $filters['priority']))
            ->when(! empty($filters['needs_disposition']), fn ($q) => $q->where('direction', 'masuk')->whereIn('status', ['terdaftar', 'disposisi']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('letter_number', 'ilike', "%{$s}%")
                        ->orWhere('agenda_no', 'ilike', "%{$s}%")
                        ->orWhere('subject', 'ilike', "%{$s}%")
                        ->orWhere('sender_or_recipient', 'ilike', "%{$s}%")
                        ->orWhere('disposition_to', 'ilike', "%{$s}%");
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
                'agenda_no' => $this->generateAgendaNumber($schoolId, $data['letter_date'] ?? null),
                'classification_code' => strtoupper($data['classification_code'] ?? 'TU'),
                'subject' => $data['subject'],
                'sender_or_recipient' => $data['sender_or_recipient'],
                'letter_date' => $data['letter_date'],
                'priority' => $data['priority'] ?? 'biasa',
                'status' => $data['status'] ?? 'terdaftar',
                'summary' => $data['summary'] ?? null,
                'attachments_count' => $attachment ? max(1, (int) ($data['attachments_count'] ?? 1)) : (int) ($data['attachments_count'] ?? 0),
                'file_id' => $fileId,
                'verify_token' => $this->generateVerifyToken(),
                'created_by' => $user->id,
                'updated_by' => $user->id,
            ]);

            $this->logAudit($user->id, 'tu.letter.created', 'TuLetter', $letter->id, null, $letter->toArray(), $request);

            return $letter->loadMissing(['file', 'dispositionByUser:id,username,email']);
        });
    }

    public function updateLetter(User $user, string $id, array $data, ?UploadedFile $attachment, Request $request): TuLetter
    {
        return DB::transaction(function () use ($user, $id, $data, $attachment, $request) {
            $letter = $this->findScoped(TuLetter::class, $id, $user);
            $old = $letter->toArray();

            $payload = array_intersect_key($data, array_flip([
                'direction', 'letter_number', 'classification_code', 'subject',
                'sender_or_recipient', 'letter_date', 'priority', 'status', 'summary', 'attachments_count',
            ]));

            if (isset($payload['classification_code'])) {
                $payload['classification_code'] = strtoupper((string) $payload['classification_code']);
            }
            if ($attachment) {
                $payload['file_id'] = $this->storePrivateFile($attachment, $letter->school_id ?? $user->school_id, $user->id, 'TuLetter');
                $payload['attachments_count'] = max(1, (int) ($payload['attachments_count'] ?? $letter->attachments_count ?? 1));
            }
            $payload['updated_by'] = $user->id;

            $letter->update($payload);
            $this->logAudit($user->id, 'tu.letter.updated', 'TuLetter', $letter->id, $old, $letter->toArray(), $request);

            return $letter->fresh(['file', 'dispositionByUser:id,username,email']);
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
            'due_date' => $data['due_date'] ?? $letter->due_date,
            'disposition_at' => now(),
            'disposition_by' => $user->id,
            'verify_token' => $letter->verify_token ?: $this->generateVerifyToken(),
            'updated_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'tu.letter.disposed', 'TuLetter', $letter->id, $old, $letter->toArray(), $request);

        return $letter->fresh(['file', 'dispositionByUser:id,username,email']);
    }

    public function deleteLetter(User $user, string $id, Request $request): void
    {
        $letter = $this->findScoped(TuLetter::class, $id, $user);
        $old = $letter->toArray();
        $letter->delete();
        $this->logAudit($user->id, 'tu.letter.deleted', 'TuLetter', $id, $old, null, $request);
    }

    public function renderDispositionPdf(User $user, string $id, Request $request): string
    {
        $letter = $this->findScoped(TuLetter::class, $id, $user);
        $letter->loadMissing('dispositionByUser:id,username,email');
        if (empty($letter->verify_token)) {
            $letter->update(['verify_token' => $this->generateVerifyToken()]);
        }

        $schoolName = $letter->school_id ? School::find($letter->school_id)?->name : null;
        $this->logAudit($user->id, 'tu.letter.disposition_pdf', 'TuLetter', $letter->id, null, null, $request);

        return app(ReportPdfRenderer::class)->renderTuDispositionSheet($letter, $schoolName);
    }

    public function listDocuments(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuDocument::query()
            ->with('file')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['category']), fn ($q) => $q->where('category', $filters['category']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('code', 'ilike', "%{$s}%")
                        ->orWhere('title', 'ilike', "%{$s}%")
                        ->orWhere('rack_location', 'ilike', "%{$s}%");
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
                'code' => ! empty($data['code']) ? trim((string) $data['code']) : ('DOK-'.strtoupper(Str::random(6))),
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

            return $doc->loadMissing('file');
        });
    }

    public function updateDocument(User $user, string $id, array $data, ?UploadedFile $attachment, Request $request): TuDocument
    {
        return DB::transaction(function () use ($user, $id, $data, $attachment, $request) {
            $doc = $this->findScoped(TuDocument::class, $id, $user);
            $old = $doc->toArray();

            $payload = array_intersect_key($data, array_flip([
                'code', 'title', 'category', 'rack_location', 'document_year',
                'valid_until', 'status', 'description',
            ]));

            if ($attachment) {
                $payload['file_id'] = $this->storePrivateFile($attachment, $doc->school_id ?? $user->school_id, $user->id, 'TuDocument');
            }

            $doc->update($payload);
            $this->logAudit($user->id, 'tu.document.updated', 'TuDocument', $doc->id, $old, $doc->toArray(), $request);

            return $doc->fresh('file');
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
            ->with(['file', 'processor:id,username'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['service_type']), fn ($q) => $q->where('service_type', $filters['service_type']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('request_no', 'ilike', "%{$s}%")
                        ->orWhere('applicant_name', 'ilike', "%{$s}%")
                        ->orWhere('applicant_identifier', 'ilike', "%{$s}%")
                        ->orWhere('issued_letter_number', 'ilike', "%{$s}%")
                        ->orWhere('purpose', 'ilike', "%{$s}%");
                });
            })
            ->orderByDesc('created_at')
            ->paginate(max(1, min(100, (int) ($filters['limit'] ?? 20))));
    }

    public function listMyServiceRequests(User $user)
    {
        return TuServiceRequest::query()
            ->with('file')
            ->where('requested_by', $user->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();
    }

    public function createServiceRequest(User $user, array $data, Request $request): TuServiceRequest
    {
        $requestNo = 'TU-REQ-'.date('Y').'-'.strtoupper(Str::random(5));
        $item = TuServiceRequest::create([
            'school_id' => $user->school_id,
            'requested_by' => $data['requested_by'] ?? $user->id,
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

        return $item->loadMissing(['file', 'processor:id,username']);
    }

    public function createMyServiceRequest(User $user, array $data, Request $request): TuServiceRequest
    {
        $student = Student::where('user_id', $user->id)->first();
        $teacher = $student ? null : $user->teacher;
        $staff = ($student || $teacher) ? null : $user->staff;

        $applicantName = $student?->full_name
            ?? $teacher?->full_name
            ?? $staff?->full_name
            ?? $user->username;

        $applicantRole = $student ? 'siswa' : ($teacher ? 'guru' : ($staff ? 'pegawai' : 'umum'));
        $applicantIdentifier = $student?->nis ?? $teacher?->nip ?? $staff?->nip ?? null;

        return $this->createServiceRequest($user, [
            'requested_by' => $user->id,
            'service_type' => $data['service_type'],
            'applicant_name' => $applicantName,
            'applicant_role' => $applicantRole,
            'applicant_identifier' => $applicantIdentifier,
            'purpose' => $data['purpose'],
            'copies_count' => $data['copies_count'] ?? 1,
            'notes' => $data['notes'] ?? null,
        ], $request);
    }

    public function processServiceRequest(User $user, string $id, array $data, Request $request, ?UploadedFile $attachment = null): TuServiceRequest
    {
        return DB::transaction(function () use ($user, $id, $data, $request, $attachment) {
            $item = TuServiceRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($item->school_id) && (string) $item->school_id !== (string) $user->school_id) {
                throw new HttpException(403, 'Akses ditolak: Data berada di luar sekolah penugasan Anda.');
            }

            $old = $item->toArray();
            $targetSchoolId = $item->school_id ?? $user->school_id;

            $issuedNumber = trim((string) ($data['issued_letter_number'] ?? $item->issued_letter_number ?? ''));
            $verifyToken = $item->verify_token;
            $issuedSnapshot = $item->issued_snapshot;
            $processedAt = now();

            if (($data['status'] ?? '') === 'selesai') {
                if ($issuedNumber === '') {
                    $code = $item->service_type === 'legalisir' ? 'LEG' : 'KET';
                    $issuedNumber = $this->generateFormalNumber($targetSchoolId, $code);
                }
                if (empty($verifyToken)) {
                    $verifyToken = $this->generateVerifyToken();
                }
                if (empty($issuedSnapshot)) {
                    $issuedSnapshot = $this->buildServiceRequestIssuedSnapshot(
                        $item,
                        $targetSchoolId,
                        $user,
                        $issuedNumber,
                        $verifyToken,
                        $processedAt->toISOString()
                    );
                }
            }

            $fileId = $attachment
                ? $this->storePrivateFile($attachment, $targetSchoolId, $user->id, 'TuServiceRequest')
                : $item->file_id;

            $item->update([
                'status' => $data['status'],
                'issued_letter_number' => $issuedNumber !== '' ? $issuedNumber : null,
                'verify_token' => $verifyToken,
                'issued_snapshot' => $issuedSnapshot,
                'file_id' => $fileId,
                'notes' => array_key_exists('notes', $data) ? $data['notes'] : $item->notes,
                'processed_by' => $user->id,
                'processed_at' => $processedAt,
            ]);

            $this->logAudit($user->id, 'tu.service_request.processed', 'TuServiceRequest', $item->id, $old, $item->toArray(), $request);

            return $item->fresh(['file', 'processor:id,username']);
        });
    }

    /**
     * ERP-05: Bekukan identitas sekolah, kop, pejabat penandatangan, dan isi surat saat terbit
     * agar cetak ulang di masa depan tidak berubah ketika profil sekolah atau kepala sekolah berganti.
     *
     * @return array<string, mixed>
     */
    protected function buildServiceRequestIssuedSnapshot(
        TuServiceRequest $item,
        ?string $schoolId,
        User $processor,
        string $issuedNumber,
        string $verifyToken,
        string $issuedAtIso
    ): array {
        $schoolName = $schoolId ? (School::find($schoolId)?->name ?? 'SMP Laboratorium UM') : 'SMP Laboratorium UM';
        $principal = User::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->whereHas('roles', fn ($q) => $q->where('code', 'principal'))
            ->with('teacher:id,user_id,full_name,nip')
            ->first();

        $siteProfile = app(SiteSettingService::class)->getSiteProfile();
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];
        $contact = is_array($siteProfile['contact'] ?? null) ? $siteProfile['contact'] : [];

        // P0-3: Samakan nama penerbit pada kop PDF dan verifikasi QR.
        $resolvedIssuerName = $schoolId
            ? (School::find($schoolId)?->name ?? trim((string) ($identity['name'] ?? '')) ?: 'SMP Laboratorium UM')
            : (trim((string) ($identity['name'] ?? '')) !== '' ? trim((string) $identity['name']) : 'SMP Laboratorium UM');
        $addressParts = array_filter([
            $address['street'] ?? null,
            $address['city'] ?? null,
            $address['postal_code'] ?? null,
        ]);

        return [
            'school_id' => $schoolId,
            'school_name' => $resolvedIssuerName,
            'school_header' => [
                'name' => $resolvedIssuerName,
                'tagline' => (string) ($identity['tagline'] ?? 'P2LP Universitas Negeri Malang'),
                'address' => ! empty($addressParts) ? implode(', ', $addressParts) : 'Malang, Jawa Timur',
                'phone' => (string) ($contact['phone'] ?? ''),
                'email' => (string) ($contact['email'] ?? ''),
                'city' => (string) ($address['city'] ?? 'Kota Malang'),
                'logo_url' => $identity['logo_url'] ?? null,
            ],
            'principal_name' => $principal?->teacher?->full_name ?? $principal?->username ?? 'Kepala Sekolah',
            'principal_nip' => $principal?->teacher?->nip,
            'processor_name' => $processor->name ?? $processor->username ?? 'Admin Tata Usaha',
            'request_no' => $item->request_no,
            'service_type' => $item->service_type,
            'issued_letter_number' => $issuedNumber,
            'verify_token' => $verifyToken,
            'applicant_name' => $item->applicant_name,
            'applicant_role' => $item->applicant_role,
            'applicant_identifier' => $item->applicant_identifier,
            'purpose' => $item->purpose,
            'notes' => $item->notes,
            'copies_count' => $item->copies_count,
            'issued_at' => $issuedAtIso,
        ];
    }

    public function renderServiceRequestPdf(User $user, string $id, Request $request): string
    {
        $item = TuServiceRequest::with('processor:id,username')->findOrFail($id);

        $isOwner = $item->requested_by && (string) $item->requested_by === (string) $user->id;
        $canManage = $user->hasRole('super_admin')
            || (($user->hasRole('admin_tu') || $user->hasPermission('tata_usaha.manage'))
                && (empty($user->school_id) || empty($item->school_id) || (string) $item->school_id === (string) $user->school_id));

        if (! $isOwner && ! $canManage) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak berwenang mengunduh dokumen layanan ini.');
        }

        if ($item->status !== 'selesai') {
            throw new HttpException(422, 'Dokumen PDF resmi hanya dapat diunduh setelah layanan berstatus selesai.');
        }

        if (empty($item->verify_token)) {
            $item->update(['verify_token' => $this->generateVerifyToken()]);
        }

        $snapshot = is_array($item->issued_snapshot) ? $item->issued_snapshot : null;

        if ($snapshot) {
            $schoolName = (string) ($snapshot['school_name'] ?? 'SMP Laboratorium UM');
            $principalName = (string) ($snapshot['principal_name'] ?? 'Kepala Sekolah');
            $principalNip = $snapshot['principal_nip'] ?? null;
            $frozenHeader = is_array($snapshot['school_header'] ?? null) ? $snapshot['school_header'] : null;
            $processorName = isset($snapshot['processor_name']) ? (string) $snapshot['processor_name'] : null;
            $issuedAt = $snapshot['issued_at'] ?? $item->processed_at;
        } else {
            // Fallback hanya untuk surat lama yang diterbitkan sebelum fitur snapshot (ERP-05).
            $schoolName = $item->school_id ? School::find($item->school_id)?->name : null;
            $principal = User::query()
                ->when($item->school_id, fn ($q) => $q->where('school_id', $item->school_id))
                ->whereHas('roles', fn ($q) => $q->where('code', 'principal'))
                ->with('teacher:id,user_id,full_name,nip')
                ->first();

            $principalName = $principal?->teacher?->full_name ?? $principal?->username ?? 'Kepala Sekolah';
            $principalNip = $principal?->teacher?->nip;
            $frozenHeader = null;
            $processorName = null;
            $issuedAt = $item->processed_at;
        }

        $this->logAudit($user->id, 'tu.service_request.pdf_downloaded', 'TuServiceRequest', $item->id, null, null, $request);

        return app(ReportPdfRenderer::class)->renderTuServiceCertificate(
            $item,
            $schoolName,
            $principalName,
            $principalNip,
            $frozenHeader,
            $processorName,
            $issuedAt,
            $snapshot && array_key_exists('notes', $snapshot) ? (string) ($snapshot['notes'] ?? '') : null
        );
    }

    public function verifyPublicToken(string $token): ?array
    {
        $serviceReq = TuServiceRequest::where('verify_token', $token)->first();
        if ($serviceReq && $serviceReq->status === 'selesai') {
            $snapshot = is_array($serviceReq->issued_snapshot) ? $serviceReq->issued_snapshot : null;
            $schoolName = $snapshot['school_name']
                ?? ($serviceReq->school_id ? (School::find($serviceReq->school_id)?->name ?? 'SMP Laboratorium UM') : 'SMP Laboratorium UM');
            $applicantName = $snapshot['applicant_name'] ?? $serviceReq->applicant_name;
            $registrationNo = $snapshot['issued_letter_number'] ?? $serviceReq->issued_letter_number ?? $serviceReq->request_no;
            $submittedAt = $snapshot['issued_at'] ?? $serviceReq->processed_at?->toISOString();

            return [
                'document_type' => 'tata_usaha_service',
                'is_valid' => true,
                'status' => $serviceReq->status,
                'verification_token' => $serviceReq->verify_token,
                'document_title' => $serviceReq->service_type === 'legalisir'
                    ? 'Surat Keterangan Pengesahan Legalisir'
                    : 'Surat Keterangan Resmi Tata Usaha',
                'school_name' => $schoolName,
                'registration_no' => $registrationNo,
                'applicant' => [
                    'name' => $applicantName,
                ],
                'submitted_at' => $submittedAt,
                'message' => 'Dokumen layanan Tata Usaha sah dan terdaftar resmi di sistem.',
            ];
        }

        $letter = TuLetter::where('verify_token', $token)->first();
        if ($letter) {
            $schoolName = $letter->school_id ? (School::find($letter->school_id)?->name ?? 'SMP Laboratorium UM') : 'SMP Laboratorium UM';

            return [
                'document_type' => 'tata_usaha_letter',
                'is_valid' => true,
                'status' => $letter->status,
                'verification_token' => $letter->verify_token,
                'document_title' => 'Naskah Dinas / Disposisi: '.$letter->subject,
                'school_name' => $schoolName,
                'registration_no' => $letter->letter_number,
                'submitted_at' => $letter->letter_date?->toDateString(),
                'message' => 'Naskah surat/disposisi Tata Usaha sah dan tercatat di agenda sekolah.',
            ];
        }

        return null;
    }

    public function listAgendas(User $user, array $filters)
    {
        $schoolId = $this->resolveSchoolScope($user);

        return TuAgenda::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['category']), fn ($q) => $q->where('category', $filters['category']))
            ->when(! empty($filters['search']), function ($q) use ($filters) {
                $s = trim((string) $filters['search']);
                $q->where(function ($sub) use ($s) {
                    $sub->where('title', 'ilike', "%{$s}%")
                        ->orWhere('location', 'ilike', "%{$s}%")
                        ->orWhere('pic_name', 'ilike', "%{$s}%");
                });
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
