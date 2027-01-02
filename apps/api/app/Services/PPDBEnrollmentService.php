<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\ApplicantParent;
use App\Models\ApplicantStatusHistory;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\Guardian;
use App\Models\PPDBApplicantUniform;
use App\Models\PPDBReRegistration;
use App\Models\Role;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentDocument;
use App\Models\StudentStatusHistory;
use App\Models\User;
use App\Services\Integration\StudentLifecycleSyncService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PPDBEnrollmentService
{
    /**
     * BE-PPDB-08: Confirm candidate re-registration.
     * Calon siswa diterima mengonfirmasi daftar ulang.
     */
    public function confirmReRegistration(string $applicantId, array $data, Request $request): array
    {
        /** @var User $currentUser */
        $currentUser = $request->user();

        $applicant = Applicant::with(['reRegistration', 'wave', 'track'])->findOrFail($applicantId);

        // IDOR Protection: only owner or staff with ppdb.applicant.verify permission (same school)
        if ($applicant->user_id !== $currentUser->id) {
            if (! $currentUser->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk mengonfirmasi daftar ulang pendaftaran ini');
            }
            if (! $currentUser->hasRole('super_admin') && ! empty($applicant->wave?->school_id) && (
                empty($currentUser->school_id)
                || (string) $applicant->wave->school_id !== (string) $currentUser->school_id
            )) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }
        }

        // Acceptance validation
        $isAccepted = $applicant->decision === 'diterima' || in_array($applicant->status, ['selected', 'enrolled'], true);
        if (! $isAccepted) {
            throw new HttpException(422, 'Hanya calon siswa yang dinyatakan diterima yang dapat melakukan konfirmasi daftar ulang');
        }

        // Idempotent return if already enrolled/verified
        if ($applicant->status === 'enrolled' || $applicant->reRegistration?->status === 'diverifikasi') {
            return [
                're_registration' => $applicant->reRegistration,
                'applicant' => $applicant,
                'message' => 'Calon siswa sudah terdaftar dan diverifikasi sebagai siswa.',
            ];
        }

        // Decision #4 & P0-23: Batas waktu daftar ulang 3 hari kerja setelah pengumuman (atau tenggat khusus promosi cadangan)
        if (! $currentUser->hasPermission('ppdb.applicant.verify')) {
            $wave = $applicant->wave;
            $publishAt = $wave?->result_publish_at ?? $wave?->close_at;
            $deadline = $applicant->re_registration_deadline_at
                ?? ($publishAt ? $publishAt->copy()->addWeekdays(3)->endOfDay() : null);

            if ($deadline && Carbon::now()->gt($deadline)) {
                $formattedDeadline = $deadline->translatedFormat('d F Y H:i');
                throw new HttpException(
                    422,
                    "Batas waktu konfirmasi daftar ulang telah berakhir pada tanggal {$formattedDeadline} WIB (3 hari kerja setelah pengumuman hasil seleksi). Silakan hubungi panitia PPDB."
                );
            }
        }

        return DB::transaction(function () use ($applicant, $data, $currentUser, $request) {
            $lockedApplicant = Applicant::with('reRegistration')
                ->lockForUpdate()
                ->findOrFail($applicant->id);

            if ($lockedApplicant->status === 'enrolled' || $lockedApplicant->reRegistration?->status === 'diverifikasi') {
                return [
                    're_registration' => $lockedApplicant->reRegistration,
                    'applicant' => $lockedApplicant->load(['wave', 'track']),
                    'message' => 'Calon siswa sudah terdaftar dan diverifikasi sebagai siswa.',
                ];
            }

            $notes = $data['notes'] ?? null;

            $reReg = PPDBReRegistration::updateOrCreate(
                ['applicant_id' => $lockedApplicant->id],
                [
                    'confirmed_at' => Carbon::now(),
                    'status' => 'dikonfirmasi',
                    'notes' => $notes,
                ]
            );

            ApplicantStatusHistory::create([
                'applicant_id' => $lockedApplicant->id,
                'from_status' => $lockedApplicant->status,
                'to_status' => $lockedApplicant->status,
                'note' => 'Konfirmasi daftar ulang dilakukan oleh calon siswa',
                'actor_id' => $currentUser->id,
            ]);

            $this->logAudit(
                $currentUser->id,
                'ppdb_re_registration.confirmed',
                'PPDBReRegistration',
                $reReg->id,
                null,
                $reReg->toArray(),
                $request
            );

            return [
                're_registration' => $reReg->fresh(),
                'applicant' => $lockedApplicant->fresh(['reRegistration', 'wave', 'track']),
            ];
        });
    }

    /**
     * BE-PPDB-08: Validate and enroll applicant into student.
     * Admin/Panitia memvalidasi dan mengonversi pendaftar ke siswa.
     * Operasi bersifat idempoten: jika di-run berulang kali, tidak membuat duplikat siswa/user.
     */
    public function enrollApplicant(string $applicantId, array $data, Request $request): array
    {
        /** @var User $currentUser */
        $currentUser = $request->user();

        // P0-23: Bungkus seluruh pemeriksaan idempotensi, validasi status, & pembuatan NIS di dalam
        // DB::transaction() dengan lockForUpdate() pada Applicant agar bebas race condition duplikat.
        return DB::transaction(function () use ($applicantId, $data, $currentUser, $request) {
            $applicant = Applicant::with(['wave', 'track', 'parents', 'reRegistration', 'user', 'documents'])
                ->lockForUpdate()
                ->findOrFail($applicantId);

            // P1-25: Isolasi school_id pada enrollment oleh staf/panitia non-super_admin
            if ($currentUser && ! $currentUser->hasRole('super_admin') && ! empty($applicant->wave?->school_id) && (
                empty($currentUser->school_id)
                || (string) $applicant->wave->school_id !== (string) $currentUser->school_id
            )) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }

            // 1. Idempotency Check di bawah row lock eksklusif
            if ($applicant->student_id !== null || $applicant->status === 'enrolled') {
                $existingStudent = Student::with(['user.roles', 'guardians.user', 'classes'])->find($applicant->student_id);
                if ($existingStudent) {
                    $primaryGuardian = $existingStudent->guardians->firstWhere('pivot.is_primary', true)
                        ?? $existingStudent->guardians->first();

                    return [
                        'is_idempotent' => true,
                        'message' => 'Pendaftar telah dikonversi menjadi siswa sebelumnya (idempoten). Gunakan tombol Kirim Akun ke WA bila ingin menerbitkan ulang kata sandi baru.',
                        'student' => $existingStudent,
                        'applicant' => $applicant->fresh(['statusHistory', 'reRegistration']),
                        'credentials' => [
                            'student' => $existingStudent->user ? [
                                'username' => $existingStudent->user->username,
                                'nis' => $existingStudent->nis,
                                'nisn' => $existingStudent->nisn,
                                'email' => $existingStudent->user->email,
                                'whatsapp_number' => $existingStudent->whatsapp_number ?: $applicant->whatsapp_number,
                            ] : null,
                            'guardian' => $primaryGuardian?->user ? [
                                'full_name' => $primaryGuardian->full_name,
                                'username' => $primaryGuardian->user->username,
                                'email' => $primaryGuardian->user->email,
                                'whatsapp_number' => $primaryGuardian->whatsapp_number ?: $primaryGuardian->phone,
                            ] : null,
                        ],
                    ];
                }

                throw new HttpException(409, 'Data pendaftar sudah berstatus terdaftar tetapi data siswa tidak ditemukan. Periksa integritas data sebelum mengulangi aktivasi.');
            }

            // 2. Acceptance Verification (mendukung alur lama 'selected' dan alur baru 4 tahap 'accepted_final' / 're_registration_submitted')
            $isAccepted = $applicant->decision === 'diterima'
                || in_array($applicant->status, ['selected', 're_registration_submitted', 'accepted_final'], true);
            if (! $isAccepted) {
                throw new HttpException(422, 'Calon siswa belum dinyatakan diterima untuk gelombang seleksi ini');
            }

            // 3. Re-registration Check
            $forceEnroll = (bool) ($data['force_enroll'] ?? false);
            $reReg = $applicant->reRegistration;
            $reRegValid = $reReg && in_array($reReg->status, ['dikonfirmasi', 'diverifikasi'], true);
            if (! $forceEnroll && ! $reRegValid && $applicant->status !== 'accepted_final') {
                throw new HttpException(422, 'Calon siswa belum melakukan konfirmasi daftar ulang');
            }

            // A. Roles Setup (T2B-CONC-02: aman terhadap race condition transaksi PostgreSQL)
            $roleStudent = Role::ensureSystemRole('student', 'Siswa');
            $roleGuardian = Role::ensureSystemRole('guardian', 'Orang Tua / Wali Murid');

            // B. Resolve NIS & NISN terlebih dahulu secara atomik (P0-23) agar NISN bisa dijadikan username akun siswa
            $nis = $data['nis'] ?? null;
            if (! $nis) {
                $year = Carbon::now()->format('Y');
                if (DB::getDriverName() === 'pgsql') {
                    DB::selectOne('SELECT pg_advisory_xact_lock(?)', [crc32("ppdb_nis_seq:{$year}")]);
                    $row = DB::selectOne(
                        "SELECT MAX(CAST(SUBSTRING(nis FROM 5) AS INTEGER)) AS max_seq
                         FROM students
                         WHERE nis LIKE ? AND LENGTH(nis) >= 5 AND SUBSTRING(nis FROM 5) ~ '^[0-9]+$'",
                        [$year.'%']
                    );
                    $seq = ((int) ($row->max_seq ?? 0)) + 1;
                } else {
                    $maxSeq = 0;
                    $existingNis = Student::withTrashed()->where('nis', 'like', $year.'%')->pluck('nis');
                    foreach ($existingNis as $n) {
                        $suffix = substr((string) $n, 4);
                        if (ctype_digit($suffix) && (int) $suffix > $maxSeq) {
                            $maxSeq = (int) $suffix;
                        }
                    }
                    $seq = $maxSeq + 1;
                }

                $nis = $year.str_pad((string) $seq, 5, '0', STR_PAD_LEFT);
                while (Student::withTrashed()->where('nis', $nis)->exists()) {
                    $seq++;
                    $nis = $year.str_pad((string) $seq, 5, '0', STR_PAD_LEFT);
                }
            }

            $nisn = $data['nisn'] ?? ($applicant->step_data['personal']['nisn'] ?? ($applicant->step_data['nisn'] ?? $applicant->nisn));
            if ($nisn && Student::withTrashed()->where('nisn', $nisn)->exists()) {
                throw new HttpException(422, 'NISN sudah digunakan oleh data siswa lain. Aktivasi dihentikan agar NISN yang diisi tidak diganti otomatis.');
            }
            if (! $nisn) {
                $seqNisn = random_int(10000000, 99999999);
                $nisn = '00'.$seqNisn;
                while (Student::withTrashed()->where('nisn', $nisn)->exists()) {
                    $seqNisn = random_int(10000000, 99999999);
                    $nisn = '00'.$seqNisn;
                }
            }

            // C. Resolve or Create & Activate Official Student User Account (Username = NISN, Password Awal Acak)
            $studentPlainPassword = PPDBInitialFlowService::generateTapCopyPassword();
            $studentUser = null;
            $studentUserId = null;

            $studentWaPhone = $applicant->step_data['personal']['whatsapp_number']
                ?? ($applicant->step_data['personal']['phone'] ?? $applicant->whatsapp_number);
            $studentEmailInput = ! empty($applicant->step_data['personal']['email'])
                ? strtolower(trim((string) $applicant->step_data['personal']['email']))
                : null;

            $resolveUniqueUsername = function (string $base, ?string $ignoreUserId = null): string {
                $candidate = $base;
                $suffix = 1;
                while (User::withTrashed()
                    ->where('username', $candidate)
                    ->when($ignoreUserId, fn ($q) => $q->where('id', '!=', $ignoreUserId))
                    ->exists()) {
                    $candidate = $base.'_'.$suffix;
                    $suffix++;
                }

                return $candidate;
            };

            $parentEmails = $applicant->parents
                ->pluck('email')
                ->filter()
                ->map(fn ($e) => strtolower(trim((string) $e)))
                ->values()
                ->all();

            if ($applicant->user_id) {
                $alreadyUsed = Student::where('user_id', $applicant->user_id)->exists();
                if (! $alreadyUsed && $applicant->user) {
                    $studentUser = $applicant->user;
                    $studentUsername = $resolveUniqueUsername((string) $nisn, $studentUser->id);
                    $isTemporaryPpdbEmail = $studentUser->email
                        && str_ends_with(strtolower((string) $studentUser->email), '@ppdb.smplab.sch.id');
                    $existingNonTempEmail = (! $isTemporaryPpdbEmail && $studentUser->email)
                        ? $studentUser->email
                        : null;
                    $canUsePersonalEmail = $studentEmailInput
                        && ! in_array($studentEmailInput, $parentEmails, true)
                        && ! User::withTrashed()->where('email', $studentEmailInput)->where('id', '!=', $studentUser->id)->exists();
                    $studentEmail = $canUsePersonalEmail
                        ? $studentEmailInput
                        : ($existingNonTempEmail ?: "{$studentUsername}@siswa.sistlabum.sch.id");

                    if ($studentUser->trashed()) {
                        $studentUser->restore();
                    }
                    $studentUser->update([
                        'school_id' => $applicant->wave?->school_id ?? $studentUser->school_id,
                        'username' => $studentUsername,
                        'email' => $studentEmail,
                        'phone' => $studentWaPhone ?: $studentUser->phone,
                        'status' => 'active',
                        'password_hash' => Hash::make($studentPlainPassword),
                        'must_change_password' => false,
                    ]);
                    $studentUser->roles()->sync([$roleStudent->id]);
                    $studentUser->tokens()->delete();
                    $studentUser->flushPermissionCache();
                    $studentUserId = $studentUser->id;
                }
            }

            if (! $studentUserId) {
                $studentUsername = $resolveUniqueUsername((string) $nisn);
                $canUsePersonalEmail = $studentEmailInput
                    && ! in_array($studentEmailInput, $parentEmails, true)
                    && ! User::withTrashed()->where('email', $studentEmailInput)->exists();
                $studentEmail = $canUsePersonalEmail
                    ? $studentEmailInput
                    : "{$studentUsername}@siswa.sistlabum.sch.id";

                $studentActivationToken = Str::random(48);

                $studentUser = User::create([
                    'school_id' => $applicant->wave?->school_id,
                    'username' => $studentUsername,
                    'email' => $studentEmail,
                    'phone' => $studentWaPhone,
                    'password_hash' => Hash::make($studentPlainPassword),
                    'status' => 'active',
                    'must_change_password' => false,
                ]);

                $studentUser->roles()->attach($roleStudent->id);
                $studentUserId = $studentUser->id;

                Cache::put("student_activation:{$studentUser->id}", $studentActivationToken, 86400 * 7);
                Cache::put("student_activation_token:{$studentActivationToken}", $studentUser->id, 86400 * 7);
            }

            // D. Extract Complete Personal, Origin School, & Academic Info
            $personal = $applicant->step_data['personal'] ?? [];
            $originSchool = $applicant->step_data['origin_school'] ?? [];
            $grades = $applicant->step_data['grades'] ?? null;

            $gender = $personal['gender'] ?? ($personal['jenis_kelamin'] ?? ($applicant->gender ?? 'L'));
            $birthPlace = $personal['birth_place'] ?? ($personal['tempat_lahir'] ?? 'Kota Asal');
            $birthDate = $applicant->birth_date ?? (! empty($personal['birth_date']) ? Carbon::parse($personal['birth_date']) : Carbon::now()->subYears(12));
            $religion = $personal['religion'] ?? ($personal['agama'] ?? null);
            $address = $personal['address'] ?? ($personal['alamat'] ?? null);
            $entryDate = $data['entry_date'] ?? Carbon::now()->toDateString();
            $programType = PPDBInitialFlowService::normalizeProgramChoice($data['program_type'] ?? $applicant->program_choice);

            // Link photo if uploaded
            $photoDoc = $applicant->documents()
                ->where(function ($q) {
                    $q->whereIn('document_type', ['foto', 'pas_foto', 'photo', 'foto_siswa', 'FOTO', 'PAS_FOTO', 'PHOTO', 'FOTO_SISWA'])
                        ->orWhereRaw("LOWER(document_type) IN ('foto', 'pas_foto', 'photo', 'foto_siswa', 'pasfoto')");
                })
                ->first();
            $photoFileId = $photoDoc?->file_id;

            // E. Create Complete Student Record in School Database
            $student = Student::create([
                'school_id' => $applicant->wave?->school_id,
                'user_id' => $studentUserId,
                'nis' => $nis,
                'nisn' => $nisn,
                'nik_enc' => $applicant->nik_enc ?: ($personal['nik'] ?? '0000000000000000'),
                'kk_number_enc' => ! empty($personal['kk_number']) ? (string) $personal['kk_number'] : null,
                'akta_reg_no' => $personal['akta_reg_no'] ?? null,
                'full_name' => $applicant->full_name,
                'nickname' => $personal['nickname'] ?? null,
                'gender' => in_array($gender, ['L', 'P'], true) ? $gender : 'L',
                'birth_place' => $birthPlace,
                'birth_date' => $birthDate,
                'religion' => $religion,
                'special_needs' => $personal['special_needs'] ?? null,
                'address' => $address,
                'phone' => $personal['phone'] ?? $applicant->whatsapp_number,
                'whatsapp_number' => $personal['whatsapp_number'] ?? $applicant->whatsapp_number,
                'email' => $studentEmail,
                'nationality' => $personal['nationality'] ?? 'WNI',
                'child_order' => isset($personal['child_order']) && $personal['child_order'] !== '' ? (int) $personal['child_order'] : null,
                'siblings_count' => isset($personal['siblings_count']) && $personal['siblings_count'] !== '' ? (int) $personal['siblings_count'] : null,
                'siblings_step_count' => isset($personal['siblings_step_count']) && $personal['siblings_step_count'] !== '' ? (int) $personal['siblings_step_count'] : null,
                'siblings_foster_count' => isset($personal['siblings_foster_count']) && $personal['siblings_foster_count'] !== '' ? (int) $personal['siblings_foster_count'] : null,
                'blood_type' => $personal['blood_type'] ?? null,
                'orphan_status' => $personal['orphan_status'] ?? null,
                'home_language' => $personal['home_language'] ?? null,
                'living_with' => $personal['living_with'] ?? null,
                'distance_km' => isset($personal['distance_km']) && $personal['distance_km'] !== '' ? (float) $personal['distance_km'] : null,
                'travel_time_minutes' => isset($personal['travel_time_minutes']) && $personal['travel_time_minutes'] !== '' ? (int) $personal['travel_time_minutes'] : null,
                'transportation_mode' => $personal['transportation_mode'] ?? null,
                'medical_history' => $personal['medical_history'] ?? null,
                'physical_disability' => $personal['physical_disability'] ?? null,
                'height_cm' => isset($personal['height_cm']) && $personal['height_cm'] !== '' ? (int) $personal['height_cm'] : null,
                'weight_kg' => isset($personal['weight_kg']) && $personal['weight_kg'] !== '' ? (int) $personal['weight_kg'] : null,
                'head_circumference_cm' => isset($personal['head_circumference_cm']) && $personal['head_circumference_cm'] !== '' ? (int) $personal['head_circumference_cm'] : null,
                'paud_formal' => array_key_exists('paud_formal', $originSchool) ? (bool) $originSchool['paud_formal'] : null,
                'paud_nonformal' => array_key_exists('paud_nonformal', $originSchool) ? (bool) $originSchool['paud_nonformal'] : null,
                'paud_school_name' => $originSchool['paud_school_name'] ?? null,
                'rt_rw' => $personal['rt_rw'] ?? null,
                'dusun' => $personal['dusun'] ?? null,
                'village' => $personal['village'] ?? null,
                'district' => $personal['district'] ?? null,
                'city' => $personal['city'] ?? null,
                'province' => $personal['province'] ?? null,
                'postal_code' => $personal['postal_code'] ?? null,
                'latitude' => $personal['latitude'] ?? null,
                'longitude' => $personal['longitude'] ?? null,
                'domicile_same_as_ktp' => (bool) ($personal['domicile_same_as_ktp'] ?? false),
                'ktp_address' => $personal['ktp_address'] ?? null,
                'ktp_rt_rw' => $personal['ktp_rt_rw'] ?? null,
                'ktp_dusun' => $personal['ktp_dusun'] ?? null,
                'ktp_village' => $personal['ktp_village'] ?? null,
                'ktp_district' => $personal['ktp_district'] ?? null,
                'ktp_city' => $personal['ktp_city'] ?? null,
                'ktp_province' => $personal['ktp_province'] ?? null,
                'ktp_postal_code' => $personal['ktp_postal_code'] ?? null,
                'ktp_latitude' => $personal['ktp_latitude'] ?? null,
                'ktp_longitude' => $personal['ktp_longitude'] ?? null,
                'origin_school_name' => $originSchool['school_name'] ?? $applicant->origin_school,
                'origin_school_npsn' => $originSchool['npsn'] ?? null,
                'origin_school_address' => $originSchool['school_address'] ?? null,
                'sd_district' => $originSchool['sd_district'] ?? null,
                'sd_city' => $originSchool['sd_city'] ?? null,
                'sd_province' => $originSchool['sd_province'] ?? null,
                'sd_study_duration_years' => isset($originSchool['sd_study_duration_years']) && $originSchool['sd_study_duration_years'] !== '' ? (int) $originSchool['sd_study_duration_years'] : null,
                'transfer_from_school' => $originSchool['transfer_from_school'] ?? null,
                'transfer_from_npsn' => $originSchool['transfer_from_npsn'] ?? null,
                'transfer_from_district' => $originSchool['transfer_from_district'] ?? null,
                'transfer_from_city' => $originSchool['transfer_from_city'] ?? null,
                'transfer_from_province' => $originSchool['transfer_from_province'] ?? null,
                'transfer_from_grade' => $originSchool['transfer_from_grade'] ?? null,
                'transfer_letter_number' => $originSchool['transfer_letter_number'] ?? null,
                'transfer_letter_date' => ! empty($originSchool['transfer_letter_date']) ? $originSchool['transfer_letter_date'] : null,
                'transfer_date' => ! empty($originSchool['transfer_date']) ? $originSchool['transfer_date'] : null,
                'transfer_reason' => $originSchool['transfer_reason'] ?? null,
                'admission_type' => $originSchool['admission_type'] ?? 'Baru',
                'admission_grade_level' => $originSchool['admission_grade_level'] ?? 'Kelas VII',
                'acceptance_decree_no' => $originSchool['acceptance_decree_no'] ?? null,
                'hobby' => $personal['hobby'] ?? null,
                'aspiration' => $personal['aspiration'] ?? null,
                'arts_interest' => $personal['arts_interest'] ?? null,
                'sports_interest' => $personal['sports_interest'] ?? null,
                'organization_interest' => $personal['organization_interest'] ?? null,
                'graduation_year' => isset($originSchool['graduation_year']) ? (int) $originSchool['graduation_year'] : null,
                'ijazah_number' => $originSchool['ijazah_number'] ?? null,
                'ijazah_date' => ! empty($originSchool['ijazah_date']) ? $originSchool['ijazah_date'] : null,
                'skhun_number' => $originSchool['skhun_number'] ?? null,
                'previous_academic_scores' => is_array($grades) && $grades !== [] ? $grades : null,
                'ppdb_applicant_id' => $applicant->id,
                'ppdb_registration_no' => $applicant->registration_no,
                'photo_file_id' => $photoFileId,
                'status' => 'aktif',
                'program_type' => $programType,
                'entry_date' => $entryDate,
            ]);

            // E2. Copy ALL uploaded PPDB documents (termasuk KTP Ayah/Ibu/Wali, KK, Akta, Rapor, & Bukti Bayar) into student_documents
            foreach ($applicant->documents as $doc) {
                StudentDocument::create([
                    'student_id' => $student->id,
                    'file_id' => $doc->file_id,
                    'document_type' => $doc->document_type,
                    'source_applicant_document_id' => $doc->id,
                    'uploaded_by' => $currentUser->id,
                ]);
            }
            if ($applicant->payment_proof_file_id) {
                StudentDocument::create([
                    'student_id' => $student->id,
                    'file_id' => $applicant->payment_proof_file_id,
                    'document_type' => 'BUKTI_BAYAR_FORMULIR',
                    'uploaded_by' => $currentUser->id,
                    'notes' => 'Bukti pembayaran formulir pendaftaran SPMB',
                ]);
            }
            if ($applicant->reRegistration?->payment_proof_file_id) {
                StudentDocument::create([
                    'student_id' => $student->id,
                    'file_id' => $applicant->reRegistration->payment_proof_file_id,
                    'document_type' => 'BUKTI_BAYAR_DAFTAR_ULANG',
                    'uploaded_by' => $currentUser->id,
                    'notes' => 'Bukti pembayaran daftar ulang SPMB',
                ]);
            }
            if ($applicant->reRegistration?->dpp_proof_file_id) {
                StudentDocument::create([
                    'student_id' => $student->id,
                    'file_id' => $applicant->reRegistration->dpp_proof_file_id,
                    'document_type' => 'BUKTI_BAYAR_DPP',
                    'uploaded_by' => $currentUser->id,
                    'notes' => 'Bukti pembayaran DPP daftar ulang SPMB',
                ]);
            }
            if ($applicant->reRegistration?->uniform_proof_file_id) {
                StudentDocument::create([
                    'student_id' => $student->id,
                    'file_id' => $applicant->reRegistration->uniform_proof_file_id,
                    'document_type' => 'BUKTI_BAYAR_SERAGAM',
                    'uploaded_by' => $currentUser->id,
                    'notes' => 'Bukti pembayaran seragam SPMB',
                ]);
            }

            // F. Initial Student Status History
            StudentStatusHistory::create([
                'student_id' => $student->id,
                'status' => 'aktif',
                'reason' => 'Konversi dari pendaftaran SPMB No: '.$applicant->registration_no,
                'effective_date' => $entryDate,
            ]);

            // G. Process Complete Parents/Guardians + 1 Primary Parent Portal Account
            // Seluruh data orang tua (Ayah, Ibu, Wali) tersimpan lengkap di tabel guardians & student_guardians.
            // Sesuai keputusan operasional: dibuat 1 akun Portal Orang Tua utama per siswa untuk mencegah duplikasi login.
            $activationLinks = [];
            $primaryGuardianCredentials = null;

            if ($applicant->parents->isNotEmpty()) {
                $primaryParent = $applicant->parents->firstWhere('is_primary_contact', true)
                    ?? $applicant->parents->first();
                $stepParents = collect($applicant->step_data['parents'] ?? []);

                foreach ($applicant->parents as $parent) {
                    $isPrimary = $primaryParent && $parent->id === $primaryParent->id;
                    $guardianUserId = null;
                    $reusableGuardian = null;
                    $extraParent = $stepParents->firstWhere('parent_type', $parent->parent_type) ?? [];

                    if ($isPrimary) {
                        $rawWa = trim((string) ($parent->whatsapp_number ?: $parent->phone ?: ''));
                        $waDigits = preg_replace('/[^0-9]/', '', $rawWa);
                        $guardianPhone = $rawWa !== '' ? $rawWa : ('08'.random_int(10000000, 99999999));
                        $baseWaUsername = $waDigits !== '' ? $waDigits : preg_replace('/[^0-9]/', '', $guardianPhone);

                        $activationToken = Str::random(48);
                        $guardianPlainPassword = PPDBInitialFlowService::generateTapCopyPassword();

                        // Cek apakah akun wali dengan nomor WA tersebut sudah ada.
                        // Nomor HP yang sama belum tentu orang yang sama: dua keluarga berbeda bisa
                        // memakai nomor kontak identik. Akun hanya dipakai ulang bila baris guardian
                        // milik user tersebut memang orang yang sama (nama wali identik) — kalau tidak,
                        // pemakaian ulang menabrak indeks unik parsial uq_guardians_user_id_active dan
                        // melanggar isolasi data antar keluarga (P1-25).
                        $targetSchoolId = $applicant->wave?->school_id;
                        $existingGuardianUser = User::where('username', $baseWaUsername)
                            ->whereHas('roles', fn ($q) => $q->where('code', 'guardian'))
                            ->when($targetSchoolId, fn ($q) => $q->where('school_id', $targetSchoolId))
                            ->first();

                        if ($existingGuardianUser) {
                            $candidateGuardian = Guardian::where('user_id', $existingGuardianUser->id)
                                ->when($targetSchoolId, fn ($q) => $q->where('school_id', $targetSchoolId))
                                ->first();

                            if ($candidateGuardian && $this->isSameGuardianPerson($candidateGuardian, $parent)) {
                                $reusableGuardian = $candidateGuardian;
                            } else {
                                // Nomor sama, orang berbeda: jangan pakai ulang akun keluarga lain.
                                $existingGuardianUser = null;
                            }
                        }

                        if ($existingGuardianUser) {
                            $guardianUser = $existingGuardianUser;
                            $guardianUser->update([
                                'password_hash' => Hash::make($guardianPlainPassword),
                                'status' => 'active',
                                'must_change_password' => false,
                            ]);
                            $guardianUser->roles()->syncWithoutDetaching([$roleGuardian->id]);
                            $guardianUser->flushPermissionCache();
                        } else {
                            $guardianUsername = $resolveUniqueUsername($baseWaUsername);
                            $guardianEmailInput = ! empty($parent->email) ? strtolower(trim((string) $parent->email)) : null;
                            $guardianEmail = $guardianEmailInput && ! User::withTrashed()->where('email', $guardianEmailInput)->exists()
                                ? $guardianEmailInput
                                : "{$guardianUsername}@wali.sistlabum.sch.id";

                            $guardianUser = User::create([
                                'school_id' => $applicant->wave?->school_id,
                                'username' => $guardianUsername,
                                'email' => $guardianEmail,
                                'phone' => $guardianPhone,
                                'password_hash' => Hash::make($guardianPlainPassword),
                                'status' => 'active',
                                'must_change_password' => false,
                            ]);

                            $guardianUser->roles()->attach($roleGuardian->id);
                        }
                        $guardianUserId = $guardianUser->id;

                        Cache::put("guardian_activation:{$guardianUser->id}", $activationToken, 86400 * 7);
                        Cache::put("guardian_activation_token:{$activationToken}", $guardianUser->id, 86400 * 7);

                        $primaryGuardianCredentials = [
                            'user_id' => $guardianUser->id,
                            'full_name' => $parent->name,
                            'relationship' => $parent->parent_type,
                            'username' => $guardianUser->username,
                            'email' => $guardianUser->email,
                            'password' => $guardianPlainPassword,
                            'phone' => $guardianPhone,
                            'activation_token' => $activationToken,
                            'activation_url' => url('/auth/activate-guardian?token='.$activationToken),
                        ];
                    }

                    $guardianAttributes = [
                        'school_id' => $applicant->wave?->school_id,
                        'user_id' => $guardianUserId,
                        'full_name' => $parent->name,
                        'nik_enc' => $parent->nik_enc,
                        'gender' => $parent->gender,
                        'birth_place' => $parent->birth_place,
                        'birth_date' => $parent->birth_date,
                        'religion' => $extraParent['religion'] ?? null,
                        'nationality' => $extraParent['nationality'] ?? 'WNI',
                        'education' => $parent->education,
                        'phone' => $parent->phone ?? ($parent->whatsapp_number ?? '-'),
                        'whatsapp_number' => $parent->whatsapp_number ?? $parent->phone,
                        'email' => $parent->email,
                        'occupation' => $parent->occupation,
                        'income_range' => $parent->income_range,
                        'special_needs' => $extraParent['special_needs'] ?? null,
                        'address' => $parent->address ?? $address,
                        'rt_rw' => $extraParent['rt_rw'] ?? null,
                        'dusun' => $extraParent['dusun'] ?? null,
                        'village' => $extraParent['village'] ?? null,
                        'district' => $extraParent['district'] ?? null,
                        'city' => $extraParent['city'] ?? null,
                        'province' => $extraParent['province'] ?? null,
                        'postal_code' => $extraParent['postal_code'] ?? null,
                        'latitude' => $extraParent['latitude'] ?? null,
                        'longitude' => $extraParent['longitude'] ?? null,
                        'domicile_same_as_ktp' => (bool) ($extraParent['domicile_same_as_ktp'] ?? false),
                        'ktp_address' => $extraParent['ktp_address'] ?? null,
                        'ktp_latitude' => $extraParent['ktp_latitude'] ?? null,
                        'ktp_longitude' => $extraParent['ktp_longitude'] ?? null,
                        'work_address' => $parent->work_address,
                        'is_alive' => $parent->is_alive ?? true,
                    ];

                    if ($reusableGuardian) {
                        // Saudara kandung: baris guardian milik orang yang sama dipakai ulang dan
                        // dihubungkan ke siswa baru, bukan digandakan.
                        $reusableGuardian->update($guardianAttributes);
                        $guardian = $reusableGuardian->fresh();
                    } else {
                        $guardian = Guardian::create($guardianAttributes);
                    }

                    if ($isPrimary && $primaryGuardianCredentials) {
                        $primaryGuardianCredentials['guardian_id'] = $guardian->id;
                        $activationLinks[] = $primaryGuardianCredentials;
                    }

                    $student->guardians()->syncWithoutDetaching([
                        $guardian->id => [
                            'relationship' => in_array($parent->parent_type, ['ayah', 'ibu', 'wali'], true) ? $parent->parent_type : 'wali',
                            'is_primary' => $isPrimary,
                        ],
                    ]);
                }
            }

            // H. Class Placement if requested
            if (! empty($data['class_id'])) {
                $classQuery = SchoolClass::query();
                if (! empty($applicant->wave?->school_id)) {
                    $classQuery->where('school_id', $applicant->wave->school_id);
                }
                $class = $classQuery->find($data['class_id']);
                if (! $class) {
                    throw new HttpException(422, 'Kelas tujuan penempatan siswa tidak ditemukan pada sekolah ini.');
                }
                ClassStudent::firstOrCreate(
                    [
                        'class_id' => $class->id,
                        'student_id' => $student->id,
                    ],
                    [
                        'joined_at' => $entryDate,
                    ]
                );
            }

            // I. Update Applicant & Re-registration
            $oldStatus = $applicant->status;
            $applicant->student_id = $student->id;
            $applicant->status = 'enrolled';
            $applicant->login_expires_at = null;
            $applicant->save();

            PPDBApplicantUniform::where('applicant_id', $applicant->id)
                ->update(['student_id' => $student->id]);

            if ($applicant->reRegistration) {
                $applicant->reRegistration->status = 'diverifikasi';
                $applicant->reRegistration->save();
            }

            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => $oldStatus,
                'to_status' => 'enrolled',
                'note' => 'Pendaftar resmi menjadi peserta didik SMP LAB Malang dengan NIS '.$student->nis,
                'actor_id' => $currentUser->id,
            ]);

            // I2. Cross-module lifecycle sync (UKS & Perpustakaan). Enrollment harus
            // rollback bila integrasi internal gagal, agar admin tidak melihat siswa aktif
            // yang belum memiliki data modul wajib.
            try {
                app(StudentLifecycleSyncService::class)
                    ->syncAfterStudentEnrolled($student, $currentUser);
            } catch (\Throwable $e) {
                report($e);
                throw new HttpException(503, 'Integrasi data siswa ke modul sekolah gagal. Aktivasi dibatalkan dan dapat diulangi setelah layanan siap.');
            }

            // J. Dispatch Hybrid WhatsApp Notifications for Official Student & Primary Parent Accounts
            $studentPhone = $student->whatsapp_number ?: $applicant->whatsapp_number;
            $studentWa = $this->dispatchStudentAccountWhatsApp(
                $student->full_name,
                $student->nis,
                $studentUser->username,
                $studentPlainPassword,
                $studentPhone
            );

            $guardianWa = null;
            if ($primaryGuardianCredentials) {
                $guardianWa = $this->dispatchGuardianAccountWhatsApp(
                    $primaryGuardianCredentials['full_name'],
                    $student->full_name,
                    $student->nis,
                    $primaryGuardianCredentials['username'],
                    $primaryGuardianCredentials['password'],
                    $primaryGuardianCredentials['phone']
                );
            }

            // K. Audit Log (tanpa password plaintext!)
            $this->logAudit(
                $currentUser->id,
                'ppdb_applicant.enrolled',
                'Applicant',
                $applicant->id,
                ['status' => $oldStatus],
                [
                    'status' => 'enrolled',
                    'student_id' => $student->id,
                    'nis' => $student->nis,
                    'program_type' => $programType,
                    'class_id' => $data['class_id'] ?? null,
                    'student_wa_status' => $studentWa['wa_status'],
                    'guardian_wa_status' => $guardianWa['wa_status'] ?? null,
                ],
                $request
            );

            return [
                'is_idempotent' => false,
                'message' => 'Pendaftar resmi menjadi peserta didik SMP LAB Malang. Akun belajar siswa (NISN) dan akun orang tua (No. WA) telah diaktifkan.',
                'student' => $student->fresh(['user.roles', 'guardians.user', 'classes', 'documents.file']),
                'applicant' => $applicant->fresh(['statusHistory', 'reRegistration']),
                'activation_links' => $activationLinks,
                'credentials' => [
                    'student' => array_merge([
                        'username' => $studentUser->username,
                        'nis' => $student->nis,
                        'nisn' => $student->nisn,
                        'email' => $studentUser->email,
                        'password' => $studentPlainPassword,
                    ], $studentWa),
                    'guardian' => $primaryGuardianCredentials && $guardianWa
                        ? array_merge([
                            'full_name' => $primaryGuardianCredentials['full_name'],
                            'username' => $primaryGuardianCredentials['username'],
                            'email' => $primaryGuardianCredentials['email'],
                            'password' => $primaryGuardianCredentials['password'],
                        ], $guardianWa)
                        : null,
                ],
            ];
        });
    }

    /**
     * Admin PPDB: Terbitkan ulang password acak awal & kirim/buka WhatsApp akun belajar siswa (NISN) dan akun orang tua (No. WA).
     */
    public function resendPortalAccounts(string $applicantId, Request $request): array
    {
        /** @var User $currentUser */
        $currentUser = $request->user();

        return DB::transaction(function () use ($applicantId, $currentUser, $request) {
            $applicant = Applicant::with(['wave', 'parents', 'convertedStudent.user', 'convertedStudent.guardians.user'])
                ->lockForUpdate()
                ->findOrFail($applicantId);

            if ($currentUser && ! $currentUser->hasRole('super_admin') && ! empty($applicant->wave?->school_id) && (
                empty($currentUser->school_id)
                || (string) $applicant->wave->school_id !== (string) $currentUser->school_id
            )) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }

            $student = $applicant->convertedStudent;
            if (! $student || $applicant->status !== 'enrolled') {
                throw new HttpException(422, 'Siswa belum dikonversi ke Data Induk Siswa. Lakukan aktivasi & integrasi DB terlebih dahulu.');
            }

            $roleStudent = Role::ensureSystemRole('student', 'Siswa');
            $roleGuardian = Role::ensureSystemRole('guardian', 'Orang Tua / Wali Murid');

            // 1. Akun Belajar Siswa (Username = NISN, Password acak awal, wajib/bisa ganti password)
            $studentPlainPassword = PPDBInitialFlowService::generateTapCopyPassword();
            $studentUser = $student->user;
            if (! $studentUser) {
                $username = (string) $student->nisn;
                $suffix = 1;
                while (User::withTrashed()->where('username', $username)->exists()) {
                    $username = $student->nisn.'_'.$suffix++;
                }
                $studentUser = User::create([
                    'school_id' => $student->school_id,
                    'username' => $username,
                    'email' => $student->email ?: "{$username}@siswa.sistlabum.sch.id",
                    'phone' => $student->whatsapp_number ?: $applicant->whatsapp_number,
                    'password_hash' => Hash::make($studentPlainPassword),
                    'status' => 'active',
                    'must_change_password' => false,
                ]);
                $studentUser->roles()->attach($roleStudent->id);
                $student->update(['user_id' => $studentUser->id]);
            } else {
                $normalizedStudentEmail = $studentUser->email;
                if (! $normalizedStudentEmail || str_ends_with(strtolower((string) $normalizedStudentEmail), '@ppdb.smplab.sch.id')) {
                    $normalizedStudentEmail = "{$studentUser->username}@siswa.sistlabum.sch.id";
                }
                if ($studentUser->trashed()) {
                    $studentUser->restore();
                }
                $studentUser->update([
                    'school_id' => $student->school_id ?? $studentUser->school_id,
                    'email' => $normalizedStudentEmail,
                    'password_hash' => Hash::make($studentPlainPassword),
                    'status' => 'active',
                    'must_change_password' => false,
                ]);
                if (! $student->email || str_ends_with(strtolower((string) $student->email), '@ppdb.smplab.sch.id')) {
                    $student->update(['email' => $normalizedStudentEmail]);
                }
                $studentUser->roles()->sync([$roleStudent->id]);
                $studentUser->flushPermissionCache();
            }

            if ($applicant->login_expires_at !== null) {
                $applicant->update(['login_expires_at' => null]);
            }

            $studentPhone = $student->whatsapp_number ?: $applicant->whatsapp_number;
            $studentWa = $this->dispatchStudentAccountWhatsApp(
                $student->full_name,
                $student->nis,
                $studentUser->username,
                $studentPlainPassword,
                $studentPhone
            );

            // 2. Akun Portal Orang Tua Utama (Username = No. WA, Password acak awal)
            $primaryGuardian = $student->guardians->firstWhere('pivot.is_primary', true)
                ?? $student->guardians->first();
            $guardianCreds = null;

            if ($primaryGuardian) {
                $guardianPlainPassword = PPDBInitialFlowService::generateTapCopyPassword();
                $guardianPhone = $primaryGuardian->whatsapp_number ?: $primaryGuardian->phone;
                $guardianUser = $primaryGuardian->user;

                if (! $guardianUser) {
                    $waDigits = preg_replace('/[^0-9]/', '', (string) $guardianPhone);
                    $username = $waDigits !== '' ? $waDigits : ('ortu_'.random_int(100000, 999999));
                    $suffix = 1;
                    while (User::withTrashed()->where('username', $username)->exists()) {
                        $username = ($waDigits ?: 'ortu').'_'.$suffix++;
                    }
                    $guardianUser = User::create([
                        'school_id' => $student->school_id,
                        'username' => $username,
                        'email' => $primaryGuardian->email ?: "{$username}@wali.sistlabum.sch.id",
                        'phone' => $guardianPhone,
                        'password_hash' => Hash::make($guardianPlainPassword),
                        'status' => 'active',
                        'must_change_password' => false,
                    ]);
                    $guardianUser->roles()->attach($roleGuardian->id);
                    $primaryGuardian->update(['user_id' => $guardianUser->id]);
                } else {
                    $guardianUser->update([
                        'password_hash' => Hash::make($guardianPlainPassword),
                        'status' => 'active',
                        'must_change_password' => false,
                    ]);
                    $guardianUser->roles()->syncWithoutDetaching([$roleGuardian->id]);
                    $guardianUser->flushPermissionCache();
                }

                $guardianWa = $this->dispatchGuardianAccountWhatsApp(
                    $primaryGuardian->full_name,
                    $student->full_name,
                    $student->nis,
                    $guardianUser->username,
                    $guardianPlainPassword,
                    $guardianPhone
                );

                $guardianCreds = array_merge([
                    'full_name' => $primaryGuardian->full_name,
                    'username' => $guardianUser->username,
                    'email' => $guardianUser->email,
                    'password' => $guardianPlainPassword,
                ], $guardianWa);
            }

            $this->logAudit(
                $currentUser->id,
                'ppdb_applicant.portal_accounts_resent',
                'Applicant',
                $applicant->id,
                null,
                [
                    'student_id' => $student->id,
                    'student_wa_status' => $studentWa['wa_status'],
                    'guardian_wa_status' => $guardianCreds['wa_status'] ?? null,
                ],
                $request
            );

            return [
                'message' => 'Kredensial akun belajar siswa & akun orang tua siap dikirim melalui WhatsApp.',
                'student' => $student->fresh(['user.roles', 'guardians.user', 'classes', 'documents.file']),
                'credentials' => [
                    'student' => array_merge([
                        'username' => $studentUser->username,
                        'nis' => $student->nis,
                        'nisn' => $student->nisn,
                        'email' => $studentUser->email,
                        'password' => $studentPlainPassword,
                    ], $studentWa),
                    'guardian' => $guardianCreds,
                ],
            ];
        });
    }

    /**
     * Tahap 4 (Admin): Aktivasi siswa massal dan/atau kirim ulang akun portal via WhatsApp.
     */
    public function bulkEnrollApplicants(array $applicantIds, array $data, Request $request): array
    {
        $resendIfEnrolled = (bool) ($data['resend_if_enrolled'] ?? true);
        $processed = [];
        $skipped = [];

        foreach ($applicantIds as $applicantId) {
            try {
                $applicant = Applicant::select(['id', 'registration_no', 'full_name', 'status', 'student_id'])
                    ->find($applicantId);
                if (! $applicant) {
                    $skipped[] = [
                        'applicant_id' => $applicantId,
                        'reason' => 'Data pendaftar tidak ditemukan.',
                    ];

                    continue;
                }

                if ($applicant->status === 'enrolled' && $applicant->student_id) {
                    if ($resendIfEnrolled) {
                        $res = $this->resendPortalAccounts($applicantId, $request);
                        $processed[] = array_merge($res, [
                            'applicant_id' => $applicant->id,
                            'registration_no' => $applicant->registration_no,
                            'full_name' => $applicant->full_name,
                            'action' => 'resend_accounts',
                        ]);
                    } else {
                        $skipped[] = [
                            'applicant_id' => $applicantId,
                            'registration_no' => $applicant->registration_no,
                            'reason' => 'Sudah aktif terdaftar sebagai siswa.',
                        ];
                    }

                    continue;
                }

                $res = $this->enrollApplicant($applicantId, $data, $request);
                $processed[] = array_merge($res, [
                    'applicant_id' => $applicant->id,
                    'registration_no' => $applicant->registration_no,
                    'full_name' => $applicant->full_name,
                    'action' => 'enrolled',
                ]);
            } catch (HttpException $e) {
                $skipped[] = [
                    'applicant_id' => $applicantId,
                    'reason' => $e->getMessage(),
                ];
            }
        }

        return [
            'processed_count' => count($processed),
            'skipped_count' => count($skipped),
            'items' => $processed,
            'skipped' => $skipped,
        ];
    }

    /**
     * Apakah baris guardian yang sudah ada adalah orang yang sama dengan wali pada pendaftaran ini?
     *
     * Dipakai sebelum memakai ulang akun wali: nomor HP identik belum tentu orang yang sama.
     * Nama wali dinormalisasi (huruf kecil, spasi dirapikan) dan NIK (hash) dipakai sebagai
     * bukti tambahan bila keduanya tersedia.
     */
    protected function isSameGuardianPerson(Guardian $guardian, ApplicantParent $parent): bool
    {
        $normalizeName = static function (?string $name): string {
            $cleaned = preg_replace('/\s+/u', ' ', mb_strtolower(trim((string) $name))) ?? '';

            return $cleaned;
        };

        $guardianNik = (string) ($guardian->nik_hash ?? '');
        $parentNik = (string) ($parent->nik_hash ?? '');

        if ($guardianNik !== '' && $parentNik !== '' && hash_equals($guardianNik, $parentNik)) {
            return true;
        }

        $guardianName = $normalizeName($guardian->full_name);
        $parentName = $normalizeName($parent->name);

        if ($guardianName === '' || $parentName === '') {
            return false;
        }

        return $guardianName === $parentName;
    }

    protected function dispatchStudentAccountWhatsApp(
        string $studentName,
        string $nis,
        string $username,
        string $plainPassword,
        ?string $phone
    ): array {
        $portalBase = rtrim((string) config('app.frontend_url', config('app.url')), '/');
        $message = "Selamat {$studentName}!\n"
            ."Anda resmi diterima sebagai Peserta Didik SMP LAB Malang (NIS: {$nis}).\n\n"
            ."Akun Belajar Portal Siswa Anda telah AKTIF:\n"
            ."Link Masuk: {$portalBase}/masuk\n\n"
            .PPDBInitialFlowService::formatWhatsAppCopyField('Username (NISN)', $username)."\n\n"
            .PPDBInitialFlowService::formatWhatsAppCopyField('Kata Sandi Awal (ketuk & salin lalu tempel)', $plainPassword)."\n\n"
            .'Demi keamanan, Anda dapat langsung mengganti kata sandi setelah login pertama.';

        return PPDBInitialFlowService::dispatchWhatsAppHybrid($phone, $message);
    }

    protected function dispatchGuardianAccountWhatsApp(
        string $guardianName,
        string $studentName,
        string $nis,
        string $username,
        string $plainPassword,
        ?string $phone
    ): array {
        $portalBase = rtrim((string) config('app.frontend_url', config('app.url')), '/');
        $message = "Yth. Bapak/Ibu {$guardianName},\n"
            ."Putra/Putri Anda ({$studentName}, NIS: {$nis}) resmi diterima sebagai Peserta Didik SMP LAB Malang.\n\n"
            ."Akun Portal Orang Tua Anda telah AKTIF:\n"
            ."Link Masuk: {$portalBase}/masuk\n\n"
            .PPDBInitialFlowService::formatWhatsAppCopyField('Username (No. WA)', $username)."\n\n"
            .PPDBInitialFlowService::formatWhatsAppCopyField('Kata Sandi Awal (ketuk & salin lalu tempel)', $plainPassword)."\n\n"
            .'Gunakan akun ini untuk memantau perkembangan belajar, presensi, dan informasi sekolah. Anda dapat mengganti kata sandi setelah login pertama.';

        return PPDBInitialFlowService::dispatchWhatsAppHybrid($phone, $message);
    }

    /**
     * Helper to write an audit log entry.
     */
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
