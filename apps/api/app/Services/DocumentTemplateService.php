<?php

namespace App\Services;

use App\Models\DocumentTemplate;
use App\Models\DocumentTemplateApproval;
use App\Models\DocumentTemplateVersion;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DocumentTemplateService
{
    public const DOC_TYPE_DOMAIN = [
        'rapor_semester' => 'rapor',
        'laporan_bulanan' => 'rapor',
        'surat_keterangan_aktif' => 'surat_tu',
        'bukti_legalisir' => 'surat_tu',
        'skl' => 'surat_tu',
        'disposisi' => 'surat_tu',
    ];

    /**
     * Allowlist variabel beserta contoh fiktif (tanpa data pribadi nyata).
     *
     * @return array<string, array<string, array{source: string, example: string}>>
     */
    public function variableCatalog(?string $docType = null): array
    {
        $raporVars = [
            'kop_sekolah' => ['source' => 'profil_sekolah', 'example' => 'SMP Contoh Nusantara'],
            'nama_sekolah' => ['source' => 'profil_sekolah', 'example' => 'SMP Contoh Nusantara'],
            'nama_siswa' => ['source' => 'buku_induk', 'example' => 'Alya Contoh'],
            'nis' => ['source' => 'buku_induk', 'example' => '260001'],
            'nisn' => ['source' => 'buku_induk', 'example' => '0099990001'],
            'kelas' => ['source' => 'riwayat_kelas', 'example' => 'VII-A'],
            'semester' => ['source' => 'periode', 'example' => 'Ganjil'],
            'tahun_ajaran' => ['source' => 'periode', 'example' => '2026/2027'],
            'mata_pelajaran' => ['source' => 'buku_nilai', 'example' => 'Matematika'],
            'nilai_akhir' => ['source' => 'buku_nilai', 'example' => '88'],
            'predikat' => ['source' => 'buku_nilai', 'example' => 'Baik'],
            'kktp' => ['source' => 'kurikulum', 'example' => '75'],
            'tp_tertinggi' => ['source' => 'buku_nilai', 'example' => 'operasi bilangan bulat'],
            'tp_terendah' => ['source' => 'buku_nilai', 'example' => 'perbandingan senilai'],
            'nama_pejabat' => ['source' => 'penugasan', 'example' => 'Drs. Budi Contoh'],
            'jabatan' => ['source' => 'penugasan', 'example' => 'Kepala Sekolah'],
            'tanggal_terbit' => ['source' => 'penerbitan', 'example' => '20 Desember 2026'],
            'ruang_tanda_tangan' => ['source' => 'cetak', 'example' => '[Ruang Tanda Tangan]'],
            'qr_verifikasi' => ['source' => 'verifikasi', 'example' => '[QR Verifikasi]'],
        ];

        $suratVars = [
            'kop_sekolah' => ['source' => 'profil_sekolah', 'example' => 'SMP Contoh Nusantara'],
            'nomor_surat' => ['source' => 'penomoran_tu', 'example' => '001/KET/CONTOH/XII/2026'],
            'nama_pejabat' => ['source' => 'penugasan', 'example' => 'Drs. Budi Contoh'],
            'jabatan' => ['source' => 'penugasan', 'example' => 'Kepala Sekolah'],
            'nama_siswa' => ['source' => 'buku_induk', 'example' => 'Alya Contoh'],
            'nis' => ['source' => 'buku_induk', 'example' => '260001'],
            'kelas' => ['source' => 'riwayat_kelas', 'example' => 'VII-A'],
            'nama_sekolah' => ['source' => 'profil_sekolah', 'example' => 'SMP Contoh Nusantara'],
            'tahun_ajaran' => ['source' => 'periode', 'example' => '2026/2027'],
            'keperluan' => ['source' => 'permohonan_tu', 'example' => 'Pendaftaran Beasiswa'],
            'tempat_terbit' => ['source' => 'profil_sekolah', 'example' => 'Kota Contoh'],
            'tanggal_terbit' => ['source' => 'penerbitan', 'example' => '20 Desember 2026'],
            'ruang_tanda_tangan' => ['source' => 'cetak', 'example' => '[Ruang Tanda Tangan]'],
            'qr_verifikasi' => ['source' => 'verifikasi', 'example' => '[QR Verifikasi]'],
        ];

        $catalog = [
            'rapor_semester' => $raporVars,
            'laporan_bulanan' => $raporVars,
            'surat_keterangan_aktif' => $suratVars,
            'bukti_legalisir' => $suratVars,
            'skl' => $suratVars,
            'disposisi' => $suratVars,
        ];

        if ($docType !== null) {
            return isset($catalog[$docType]) ? [$docType => $catalog[$docType]] : [];
        }

        return $catalog;
    }

    public function list(User $user, array $filters = [])
    {
        $query = DocumentTemplate::with('versions')
            ->when(! $user->hasRole('super_admin') && $user->school_id, fn ($q) => $q->where('school_id', $user->school_id))
            ->when(! empty($filters['domain']), fn ($q) => $q->where('domain', $filters['domain']))
            ->when(! empty($filters['doc_type']), fn ($q) => $q->where('doc_type', $filters['doc_type']))
            ->orderByDesc('updated_at');

        if (! empty($filters['status'])) {
            $status = $filters['status'];
            $query->whereHas('versions', fn ($q) => $q->where('status', $status));
        }

        return $query->paginate((int) ($filters['per_page'] ?? 20));
    }

    public function findScoped(User $user, string $templateId): DocumentTemplate
    {
        $template = DocumentTemplate::with(['versions.approvals'])->findOrFail($templateId);
        $this->assertSchoolAccess($user, $template->school_id);
        $this->assertDomainAccess($user, $template->domain);

        return $template;
    }

    public function create(User $user, array $data, Request $request): DocumentTemplate
    {
        $docType = (string) $data['doc_type'];
        $domain = self::DOC_TYPE_DOMAIN[$docType] ?? null;
        if ($domain === null) {
            throw new HttpException(422, 'Jenis dokumen template tidak dikenali.');
        }

        $this->assertDomainAccess($user, $domain);
        $schoolId = $user->hasRole('super_admin')
            ? ($data['school_id'] ?? $user->school_id)
            : $user->school_id;

        $body = $data['body_template'] ?? null;
        $layout = is_array($data['layout_json'] ?? null) ? $data['layout_json'] : ['sections' => []];
        $errors = $this->validateContent($docType, $body, $layout);
        if ($errors !== []) {
            throw new HttpException(422, implode(' ', $errors));
        }

        return DB::transaction(function () use ($user, $schoolId, $domain, $docType, $data, $body, $layout, $request) {
            $template = DocumentTemplate::create([
                'school_id' => $schoolId,
                'domain' => $domain,
                'doc_type' => $docType,
                'code' => (string) $data['code'],
                'name' => (string) $data['name'],
                'description' => $data['description'] ?? null,
                'is_system' => false,
                'created_by' => $user->id,
            ]);

            $version = DocumentTemplateVersion::create([
                'template_id' => $template->id,
                'version_number' => 1,
                'status' => 'draft',
                'paper_size' => $data['paper_size'] ?? 'a4',
                'orientation' => $data['orientation'] ?? 'portrait',
                'layout_json' => $layout,
                'body_template' => $body,
                'effective_from' => $data['effective_from'] ?? null,
                'effective_until' => $data['effective_until'] ?? null,
                'created_by' => $user->id,
            ]);

            $this->recordApproval($version->id, 'created', $user->id, 'Draf awal template dibuat.');
            $this->audit($user, 'document_template.created', 'DocumentTemplate', $template->id, null, $template->toArray(), $request);

            return $template->fresh(['versions.approvals']);
        });
    }

    public function cloneVersion(User $user, string $templateId, ?string $sourceVersionId, Request $request): DocumentTemplateVersion
    {
        $template = $this->findScoped($user, $templateId);

        return DB::transaction(function () use ($user, $template, $sourceVersionId, $request) {
            $source = $sourceVersionId
                ? DocumentTemplateVersion::where('template_id', $template->id)->findOrFail($sourceVersionId)
                : DocumentTemplateVersion::where('template_id', $template->id)->orderByDesc('version_number')->firstOrFail();

            $nextNumber = ((int) DocumentTemplateVersion::where('template_id', $template->id)->max('version_number')) + 1;

            $cloned = DocumentTemplateVersion::create([
                'template_id' => $template->id,
                'version_number' => $nextNumber,
                'status' => 'draft',
                'paper_size' => $source->paper_size,
                'orientation' => $source->orientation,
                'layout_json' => $source->layout_json,
                'body_template' => $source->body_template,
                'effective_from' => $source->effective_from,
                'effective_until' => $source->effective_until,
                'created_by' => $user->id,
            ]);

            $this->recordApproval($cloned->id, 'cloned', $user->id, "Diklon dari versi {$source->version_number}.");
            $this->audit($user, 'document_template.cloned', 'DocumentTemplateVersion', $cloned->id, null, $cloned->toArray(), $request);

            return $cloned->fresh('approvals');
        });
    }

    public function updateDraft(User $user, string $versionId, array $data, Request $request): DocumentTemplateVersion
    {
        $version = $this->findVersionScoped($user, $versionId);
        if ($version->status !== 'draft') {
            throw new HttpException(422, 'Hanya versi berstatus draft yang dapat diubah. Klon versi ini untuk membuat revisi.');
        }

        $body = array_key_exists('body_template', $data) ? $data['body_template'] : $version->body_template;
        $layout = array_key_exists('layout_json', $data) && is_array($data['layout_json'])
            ? $data['layout_json']
            : $version->layout_json;

        $errors = $this->validateContent($version->template->doc_type, $body, $layout);
        if ($errors !== []) {
            throw new HttpException(422, implode(' ', $errors));
        }

        $old = $version->toArray();
        $version->update([
            'paper_size' => $data['paper_size'] ?? $version->paper_size,
            'orientation' => $data['orientation'] ?? $version->orientation,
            'layout_json' => $layout,
            'body_template' => $body,
            'effective_from' => array_key_exists('effective_from', $data) ? $data['effective_from'] : $version->effective_from,
            'effective_until' => array_key_exists('effective_until', $data) ? $data['effective_until'] : $version->effective_until,
        ]);

        $this->audit($user, 'document_template.updated', 'DocumentTemplateVersion', $version->id, $old, $version->toArray(), $request);

        return $version->fresh('approvals');
    }

    /**
     * Validasi ketat isi template terhadap allowlist variabel, ekspresi kode, HTML mentah, dan URL eksternal.
     *
     * @param  array<string, mixed>  $layout
     * @return array<int, string>
     */
    public function validateContent(string $docType, ?string $body, array $layout): array
    {
        $errors = [];
        $catalog = $this->variableCatalog($docType)[$docType] ?? null;
        if ($catalog === null) {
            return ['Jenis dokumen template tidak dikenali.'];
        }

        $allowedKeys = array_keys($catalog);
        $serialized = (string) ($body ?? '').' '.json_encode($layout);

        if (preg_match('/<[^>]+>/', $serialized)) {
            $errors[] = 'HTML bebas tidak diizinkan dalam template dokumen.';
        }

        if (preg_match('/(\{\{|\}\}|@php|<\?php|\beval\s*\()/i', $serialized)) {
            $errors[] = 'Ekspresi kode tidak diizinkan dalam template dokumen.';
        }

        if (preg_match('/(https?:\/\/|javascript:|data:)/i', $serialized)) {
            $errors[] = 'URL aset eksternal atau skema aktif tidak diizinkan dalam template.';
        }

        if ($body !== null && $body !== '') {
            preg_match_all('/\{([a-zA-Z0-9_]+)\}/', $body, $matches);
            $usedVars = array_unique($matches[1] ?? []);
            $unknown = array_diff($usedVars, $allowedKeys);
            if ($unknown !== []) {
                $errors[] = 'Variabel tidak dikenal: '.implode(', ', array_map(fn ($v) => '{'.$v.'}', $unknown)).'.';
            }
        }

        return $errors;
    }

    public function validateVersion(User $user, string $versionId): array
    {
        $version = $this->findVersionScoped($user, $versionId);
        $errors = $this->validateContent(
            $version->template->doc_type,
            $version->body_template,
            is_array($version->layout_json) ? $version->layout_json : []
        );

        return [
            'is_valid' => $errors === [],
            'errors' => $errors,
            'version_id' => $version->id,
            'doc_type' => $version->template->doc_type,
        ];
    }

    public function previewVersion(User $user, string $versionId): array
    {
        $version = $this->findVersionScoped($user, $versionId);
        $docType = $version->template->doc_type;
        $errors = $this->validateContent(
            $docType,
            $version->body_template,
            is_array($version->layout_json) ? $version->layout_json : []
        );
        if ($errors !== []) {
            throw new HttpException(422, implode(' ', $errors));
        }

        $catalog = $this->variableCatalog($docType)[$docType] ?? [];
        $replacements = [];
        foreach ($catalog as $key => $meta) {
            $replacements['{'.$key.'}'] = $meta['example'];
        }
        if (isset($replacements['{nomor_surat}'])) {
            $replacements['{nomor_surat}'] = '[PRATINJAU - TANPA NOMOR RESMI]';
        }

        return [
            'version_id' => $version->id,
            'version_number' => $version->version_number,
            'doc_type' => $docType,
            'is_preview' => true,
            'watermark' => 'PRATINJAU CONTOH',
            'official_number_issued' => false,
            'rendered_text' => $version->body_template !== null
                ? strtr($version->body_template, $replacements)
                : '',
            'layout_json' => $version->layout_json,
        ];
    }

    public function submitForReview(User $user, string $versionId, Request $request): DocumentTemplateVersion
    {
        $version = $this->findVersionScoped($user, $versionId);
        if ($version->status !== 'draft') {
            throw new HttpException(422, 'Hanya versi berstatus draft yang dapat diajukan tinjauan.');
        }

        $errors = $this->validateContent(
            $version->template->doc_type,
            $version->body_template,
            is_array($version->layout_json) ? $version->layout_json : []
        );
        if ($errors !== []) {
            throw new HttpException(422, implode(' ', $errors));
        }

        return DB::transaction(function () use ($user, $version, $request) {
            $version->update([
                'status' => 'pending_review',
                'submitted_at' => now(),
            ]);

            $this->recordApproval($version->id, 'submitted', $user->id, 'Diajukan untuk tinjauan pejabat berwenang.');
            $this->audit($user, 'document_template.submitted', 'DocumentTemplateVersion', $version->id, null, $version->toArray(), $request);

            return $version->fresh('approvals');
        });
    }

    public function review(User $user, string $versionId, string $decision, ?string $note, Request $request): DocumentTemplateVersion
    {
        $this->assertApproverAccess($user);
        $version = $this->findVersionScoped($user, $versionId);
        if ($version->status !== 'pending_review') {
            throw new HttpException(422, 'Hanya versi berstatus pending_review yang dapat ditinjau.');
        }

        if ($decision === 'rejected' && trim((string) $note) === '') {
            throw new HttpException(422, 'Alasan penolakan wajib diisi.');
        }

        return DB::transaction(function () use ($user, $version, $decision, $note, $request) {
            $newStatus = $decision === 'approved' ? 'approved' : 'rejected';
            $version->update([
                'status' => $newStatus,
                'review_note' => $note,
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
            ]);

            $this->recordApproval($version->id, $newStatus, $user->id, $note);
            $this->audit($user, "document_template.{$newStatus}", 'DocumentTemplateVersion', $version->id, null, $version->toArray(), $request);

            return $version->fresh('approvals');
        });
    }

    public function activate(User $user, string $versionId, Request $request): DocumentTemplateVersion
    {
        $this->assertApproverAccess($user);
        $version = $this->findVersionScoped($user, $versionId);
        if ($version->status !== 'approved') {
            throw new HttpException(422, 'Hanya versi yang sudah disetujui (approved) yang dapat diaktifkan.');
        }

        return DB::transaction(function () use ($user, $version, $request) {
            $template = $version->template;

            // TPL-00: Maksimal satu versi aktif per (school_id, doc_type)
            $previousActiveIds = DocumentTemplateVersion::where('status', 'active')
                ->where('id', '!=', $version->id)
                ->whereHas('template', function ($q) use ($template) {
                    $q->where('doc_type', $template->doc_type)
                        ->when(
                            $template->school_id !== null,
                            fn ($s) => $s->where('school_id', $template->school_id),
                            fn ($s) => $s->whereNull('school_id')
                        );
                })
                ->lockForUpdate()
                ->pluck('id');

            if ($previousActiveIds->isNotEmpty()) {
                DocumentTemplateVersion::whereIn('id', $previousActiveIds)->update(['status' => 'archived']);
                foreach ($previousActiveIds as $archivedId) {
                    $this->recordApproval((string) $archivedId, 'archived', $user->id, "Digantikan oleh versi {$version->version_number}.");
                }
            }

            $version->update([
                'status' => 'active',
                'activated_by' => $user->id,
                'activated_at' => now(),
            ]);

            $this->recordApproval($version->id, 'activated', $user->id, 'Diaktifkan sebagai versi resmi.');
            $this->audit($user, 'document_template.activated', 'DocumentTemplateVersion', $version->id, null, $version->toArray(), $request);

            return $version->fresh('approvals');
        });
    }

    protected function findVersionScoped(User $user, string $versionId): DocumentTemplateVersion
    {
        $version = DocumentTemplateVersion::with('template')->findOrFail($versionId);
        $this->assertSchoolAccess($user, $version->template->school_id);
        $this->assertDomainAccess($user, $version->template->domain);

        return $version;
    }

    protected function assertSchoolAccess(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin')
            && $user->school_id !== null
            && $resourceSchoolId !== null
            && (string) $user->school_id !== (string) $resourceSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Template berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertDomainAccess(User $user, string $domain): void
    {
        if ($user->hasRole('super_admin') || $user->hasPermission('executive.approval.manage')) {
            return;
        }

        $required = $domain === 'rapor' ? 'academic.report.manage' : 'tata_usaha.manage';
        if (! $user->hasPermission($required)) {
            throw new HttpException(403, "Akses ditolak: Memerlukan izin {$required} untuk domain template ini.");
        }
    }

    protected function assertApproverAccess(User $user): void
    {
        if (! $user->hasRole('super_admin') && ! $user->hasPermission('executive.approval.manage')) {
            throw new HttpException(403, 'Akses ditolak: Hanya pejabat berwenang yang dapat meninjau atau mengaktifkan template.');
        }
    }

    protected function recordApproval(string $versionId, string $action, ?string $actorId, ?string $note): void
    {
        DocumentTemplateApproval::create([
            'template_version_id' => $versionId,
            'action' => $action,
            'actor_id' => $actorId,
            'note' => $note,
            'created_at' => now(),
        ]);
    }

    protected function audit(User $user, string $action, string $entity, string $entityId, ?array $old, ?array $new, Request $request): void
    {
        app(AuditLogService::class)->record($action, $entity, $entityId, $old, $new, null, $request, true, $user, $user->school_id);
    }
}
