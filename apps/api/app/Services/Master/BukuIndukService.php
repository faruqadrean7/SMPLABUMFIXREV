<?php

namespace App\Services\Master;

use App\Models\AuditLog;
use App\Models\Guardian;
use App\Models\Student;
use App\Models\User;
use App\Services\SiteSettingService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class BukuIndukService
{
    public function __construct(
        protected SiteSettingService $siteSettingService
    ) {}

    /**
     * Susun struktur lengkap Lembar Buku Induk Siswa (Bagian A - J).
     */
    public function getBukuIndukData(Student $student, Request $request, bool $forPdf = false): array
    {
        $student->loadMissing([
            'photoFile',
            'classes' => function ($q) {
                $q->with(['gradeLevel', 'academicYear', 'homeroomTeacher'])
                    ->orderByPivot('joined_at', 'desc');
            },
            'guardians',
            'documents.file',
            'statusHistory' => function ($q) {
                $q->orderBy('effective_date', 'desc')->orderBy('created_at', 'desc');
            },
        ]);

        $actor = $request->user();
        $canViewUnmaskedNik = $actor && ($actor->hasRole(['super_admin', 'admin_tu', 'principal']) || $actor->hasPermission('master.student.read'));

        $activeClass = $student->classes->first(fn ($c) => is_null($c->pivot->left_at)) ?? $student->classes->first();
        $father = $this->findGuardianByRelation($student, ['ayah', 'father', 'ayah_kandung']);
        $mother = $this->findGuardianByRelation($student, ['ibu', 'mother', 'ibu_kandung']);
        $wali = $this->findGuardianByRelation($student, ['wali', 'guardian']);

        $payload = [
            'student_id' => $student->id,
            'nis' => $student->nis,
            'nisn' => $student->nisn,
            'status' => $student->status,
            'class_name' => $activeClass?->name,
            'grade_level' => $activeClass?->gradeLevel?->name,
            'academic_year' => $activeClass?->academicYear?->name,
            'homeroom_teacher' => $activeClass?->homeroomTeacher?->full_name,
            'program_type' => $student->program_type,
            'photo_url' => $student->photo_file_id ? "/api/v1/files/{$student->photo_file_id}/url" : null,
            'section_a' => [
                'full_name' => $student->full_name,
                'nickname' => $student->nickname,
                'gender' => $student->gender,
                'gender_label' => $student->gender === 'L' ? 'Laki-laki' : ($student->gender === 'P' ? 'Perempuan' : '-'),
                'nisn' => $student->nisn,
                'birth_place' => $student->birth_place,
                'birth_date' => $student->birth_date?->format('Y-m-d'),
                'birth_date_label' => $student->birth_date?->translatedFormat('d F Y'),
                'nik' => $this->formatSensitiveId($student->nik_enc, $canViewUnmaskedNik),
                'kk_number' => $this->formatSensitiveId($student->kk_number_enc, $canViewUnmaskedNik),
                'akta_reg_no' => $student->akta_reg_no,
                'religion' => $student->religion,
                'nationality' => $student->nationality ?? 'WNI',
                'special_needs' => $student->special_needs,
                'child_order' => $student->child_order,
                'siblings_count' => $student->siblings_count,
                'siblings_step_count' => $student->siblings_step_count,
                'siblings_foster_count' => $student->siblings_foster_count,
                'blood_type' => $student->blood_type,
                'orphan_status' => $student->orphan_status,
                'home_language' => $student->home_language,
            ],
            'section_b' => [
                'ktp_address' => [
                    'street' => $student->ktp_address,
                    'rt_rw' => $student->ktp_rt_rw,
                    'dusun' => $student->ktp_dusun,
                    'village' => $student->ktp_village,
                    'district' => $student->ktp_district,
                    'city' => $student->ktp_city,
                    'province' => $student->ktp_province,
                    'postal_code' => $student->ktp_postal_code,
                ],
                'domicile_address' => [
                    'street' => $student->address,
                    'rt_rw' => $student->rt_rw,
                    'dusun' => $student->dusun,
                    'village' => $student->village,
                    'district' => $student->district,
                    'city' => $student->city,
                    'province' => $student->province,
                    'postal_code' => $student->postal_code,
                ],
                'phone' => $student->whatsapp_number ?: $student->phone,
                'email' => $student->email,
                'living_with' => $student->living_with,
                'distance_km' => $student->distance_km,
                'travel_time_minutes' => $student->travel_time_minutes,
                'transportation_mode' => $student->transportation_mode,
            ],
            'section_c' => [
                'blood_type' => $student->blood_type,
                'medical_history' => $student->medical_history,
                'physical_disability' => $student->physical_disability,
                'height_cm' => $student->height_cm,
                'weight_kg' => $student->weight_kg,
                'head_circumference_cm' => $student->head_circumference_cm,
            ],
            'section_d' => [
                'paud_formal' => $student->paud_formal,
                'paud_nonformal' => $student->paud_nonformal,
                'paud_school_name' => $student->paud_school_name,
                'origin_school_name' => $student->origin_school_name,
                'origin_school_npsn' => $student->origin_school_npsn,
                'origin_school_address' => $student->origin_school_address,
                'sd_district' => $student->sd_district,
                'sd_city' => $student->sd_city,
                'sd_province' => $student->sd_province,
                'graduation_year' => $student->graduation_year,
                'ijazah_number' => $student->ijazah_number,
                'ijazah_date' => $student->ijazah_date?->format('Y-m-d'),
                'skhun_number' => $student->skhun_number,
                'sd_study_duration_years' => $student->sd_study_duration_years,
                // D.4 Khusus Siswa Mutasi/Pindahan
                'transfer_from_school' => $student->transfer_from_school,
                'transfer_from_npsn' => $student->transfer_from_npsn,
                'transfer_from_district' => $student->transfer_from_district,
                'transfer_from_city' => $student->transfer_from_city,
                'transfer_from_province' => $student->transfer_from_province,
                'transfer_from_grade' => $student->transfer_from_grade,
                'transfer_letter_number' => $student->transfer_letter_number,
                'transfer_letter_date' => $student->transfer_letter_date?->format('Y-m-d'),
                'transfer_date' => $student->transfer_date?->format('Y-m-d'),
                'transfer_reason' => $student->transfer_reason,
                // D.5 Diterima di Sekolah Ini (Baru & Mutasi)
                'admission_type' => $student->admission_type ?? 'Baru',
                'admission_grade_level' => $student->admission_grade_level ?? $activeClass?->gradeLevel?->name ?? 'Kelas VII',
                'acceptance_decree_no' => $student->acceptance_decree_no,
                'class_name' => $activeClass?->name,
                'program_type' => $student->program_type,
                'entry_date' => $student->entry_date?->format('Y-m-d'),
            ],
            'section_e_father' => $this->formatGuardian($father, $canViewUnmaskedNik),
            'section_f_mother' => $this->formatGuardian($mother, $canViewUnmaskedNik),
            'section_g_guardian' => $this->formatGuardian($wali, $canViewUnmaskedNik),
            'section_h' => [
                'hobby' => $student->hobby,
                'aspiration' => $student->aspiration,
                'arts_interest' => $student->arts_interest,
                'sports_interest' => $student->sports_interest,
                'organization_interest' => $student->organization_interest,
            ],
            'section_i' => [
                'status' => $student->status,
                'mutation_destination' => $student->mutation_destination,
                'mutation_letter_no' => $student->mutation_letter_no,
                'mutation_reason' => $student->mutation_reason,
                'graduated_at' => $student->graduated_at?->format('Y-m-d'),
                'ijazah_date' => $student->ijazah_date?->format('Y-m-d'),
                'ijazah_number' => $student->ijazah_number,
                'graduation_destination' => $student->graduation_destination,
                'history' => $student->statusHistory->map(fn ($h) => [
                    'status' => $h->status,
                    'reason' => $h->reason,
                    'destination_school' => $h->destination_school,
                    'letter_number' => $h->letter_number,
                    'effective_date' => $h->effective_date?->format('Y-m-d'),
                ])->values()->all(),
            ],
            'section_j' => [
                'important_notes' => $student->important_notes,
            ],
            'documents' => $student->documents->map(fn ($doc) => [
                'id' => $doc->id,
                'document_type' => $doc->document_type,
                'original_name' => $doc->file?->original_name ?? $doc->document_type,
                'download_url' => "/api/v1/students/{$student->id}/documents/{$doc->id}/download",
            ])->values()->all(),
        ];

        $this->recordAudit(
            $actor,
            $forPdf ? 'student.buku_induk.exported' : 'student.buku_induk.viewed',
            $student->id,
            ['nis' => $student->nis, 'class_name' => $activeClass?->name],
            $request
        );

        return $payload;
    }

    /**
     * Render PDF resmi A4 Lembar Buku Induk Siswa.
     */
    public function renderPdf(Student $student, Request $request): string
    {
        $data = $this->getBukuIndukData($student, $request, true);
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];
        $contact = is_array($siteProfile['contact'] ?? null) ? $siteProfile['contact'] : [];

        $schoolHeader = [
            'name' => trim((string) ($identity['name'] ?? '')) ?: 'SMP Laboratorium Universitas Negeri Malang',
            'tagline' => trim((string) ($identity['tagline'] ?? '')),
            'address' => implode(', ', array_filter([
                $address['street'] ?? 'Jl. Simpang Bogor T.7',
                $address['city'] ?? 'Malang',
            ])),
            'phone' => $contact['phone'] ?? '',
        ];

        $pdf = Pdf::loadView('master.buku-induk', [
            'data' => $data,
            'schoolHeader' => $schoolHeader,
            'printedAt' => now('Asia/Jakarta')->format('d/m/Y H:i'),
        ])->setPaper('a4', 'portrait')->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    protected function findGuardianByRelation(Student $student, array $candidates): ?Guardian
    {
        return $student->guardians->first(function (Guardian $g) use ($candidates) {
            $rel = strtolower(trim((string) ($g->pivot->relationship ?? '')));

            return in_array($rel, $candidates, true);
        });
    }

    protected function formatGuardian(?Guardian $guardian, bool $unmasked): ?array
    {
        if (! $guardian) {
            return null;
        }

        return [
            'id' => $guardian->id,
            'relationship' => $guardian->pivot->relationship ?? null,
            'full_name' => $guardian->full_name,
            'nik' => $this->formatSensitiveId($guardian->nik_enc, $unmasked),
            'birth_place' => $guardian->birth_place,
            'birth_date' => $guardian->birth_date?->format('Y-m-d'),
            'religion' => $guardian->religion,
            'nationality' => $guardian->nationality ?? 'WNI',
            'education' => $guardian->education,
            'occupation' => $guardian->occupation,
            'income_range' => $guardian->income_range,
            'special_needs' => $guardian->special_needs,
            'address' => $guardian->address,
            'rt_rw' => $guardian->rt_rw,
            'dusun' => $guardian->dusun,
            'village' => $guardian->village,
            'district' => $guardian->district,
            'city' => $guardian->city,
            'province' => $guardian->province,
            'postal_code' => $guardian->postal_code,
            'phone' => $guardian->whatsapp_number ?: $guardian->phone,
            'email' => $guardian->email,
            'is_alive' => $guardian->is_alive,
        ];
    }

    protected function formatSensitiveId(?string $value, bool $unmasked): ?string
    {
        if (! $value) {
            return null;
        }
        if ($unmasked) {
            return $value;
        }

        return strlen($value) >= 8
            ? substr($value, 0, 4).'********'.substr($value, -4)
            : '********';
    }

    protected function recordAudit(?User $actor, string $action, string $studentId, array $meta, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actor?->id,
                'action' => $action,
                'entity' => 'StudentBukuInduk',
                'entity_id' => $studentId,
                'new_value' => $meta,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
