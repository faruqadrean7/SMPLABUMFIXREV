<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\ApplicantParent;
use App\Models\ApplicantStatusHistory;
use App\Models\AuditLog;
use App\Models\FeeType;
use App\Models\File;
use App\Models\FinanceCashTransaction;
use App\Models\Notification;
use App\Models\PPDBApplicantUniform;
use App\Models\PPDBReRegistration;
use App\Models\PPDBTrack;
use App\Models\PPDBUniformItem;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PPDBInitialFlowService
{
    /**
     * Daftar program tetap SMP LAB Malang (selaras dengan chk_students_program_type).
     */
    public const FIXED_PROGRAMS = [
        'reguler' => 'Reguler',
        'tahfidz' => 'Tahfiz',
        'icp' => 'ICP (International Class Program)',
        'inklusi' => 'Inklusi',
    ];

    public const REG_SCHOOL_CODE = '3599';

    public const DEFAULT_ADMISSION_YEAR_2DIGIT = '27';

    public static function normalizeGender(?string $value): string
    {
        $v = strtolower(trim((string) $value));
        if (in_array($v, ['p', 'perempuan', 'female', 'f'], true)) {
            return 'P';
        }

        return 'L';
    }

    public static function resolveAdmissionYearCode(): string
    {
        $setting = SiteSetting::where('setting_key', PPDBScheduleService::SETTING_KEY)->first();
        $academicYear = trim((string) ($setting?->setting_value['academic_year'] ?? ''));
        if (preg_match('/(20\d{2})/', $academicYear, $m)) {
            return substr($m[1], -2);
        }

        return self::DEFAULT_ADMISSION_YEAR_2DIGIT;
    }

    public static function resolveWaveCode(?PPDBWave $wave): string
    {
        $name = strtolower(trim((string) ($wave?->name ?? '')));
        if (preg_match('/gelombang\s*0?(\d+)\b|\bgel\s*0?(\d+)\b|\bwave\s*0?(\d+)\b/', $name, $m)) {
            $num = $m[1] ?: ($m[2] ?: $m[3]);

            return str_pad($num, 2, '0', STR_PAD_LEFT);
        }

        return '01';
    }

    /**
     * Hasilkan nomor pendaftaran berurutan secara atomik: 3599-27-01-001.
     * Nomor pendaftaran ini sekaligus dipakai sebagai nomor daftar ulang.
     */
    public static function generateOfficialRegistrationNo(?PPDBWave $wave = null): string
    {
        $yearCode = self::resolveAdmissionYearCode();
        $waveCode = self::resolveWaveCode($wave);
        $prefix = self::REG_SCHOOL_CODE."-{$yearCode}-{$waveCode}-";

        if (DB::getDriverName() === 'pgsql') {
            DB::selectOne('SELECT pg_advisory_xact_lock(?)', [crc32('ppdb_reg_seq:'.$prefix)]);
            $row = DB::selectOne(
                "SELECT MAX(CAST(SUBSTRING(registration_no FROM ?) AS INTEGER)) AS max_seq
                 FROM applicants
                 WHERE registration_no LIKE ? AND SUBSTRING(registration_no FROM ?) ~ '^[0-9]+$'",
                [strlen($prefix) + 1, $prefix.'%', strlen($prefix) + 1]
            );
            $maxSeq = (int) ($row->max_seq ?? 0);
        } else {
            $existingNumbers = Applicant::where('registration_no', 'like', "{$prefix}%")
                ->pluck('registration_no');

            $maxSeq = 0;
            foreach ($existingNumbers as $regNum) {
                $numStr = substr((string) $regNum, strlen($prefix));
                if (ctype_digit($numStr) && (int) $numStr > $maxSeq) {
                    $maxSeq = (int) $numStr;
                }
            }
        }

        $seq = $maxSeq + 1;
        do {
            $candidate = sprintf('%s%03d', $prefix, $seq);
            $exists = Applicant::where('registration_no', $candidate)->exists();
            if (! $exists) {
                return $candidate;
            }
            $seq++;
        } while ($exists);

        return sprintf('%s%03d', $prefix, $seq);
    }

    public static function normalizeProgramChoice(?string $value): string
    {
        $normalized = strtolower(trim((string) $value));
        if (str_contains($normalized, 'tahfidz') || str_contains($normalized, 'tahfiz')) {
            return 'tahfidz';
        }
        if (str_contains($normalized, 'icp') || str_contains($normalized, 'internasional') || str_contains($normalized, 'international')) {
            return 'icp';
        }
        if (str_contains($normalized, 'inklusi')) {
            return 'inklusi';
        }

        return 'reguler';
    }

    public static function normalizeWhatsAppNumber(?string $phone): string
    {
        $digits = preg_replace('/[^0-9]/', '', (string) $phone);
        if ($digits === '' || $digits === null) {
            return '';
        }
        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }
        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        return $digits;
    }

    public static function formatWhatsAppCopyField(string $label, string $value): string
    {
        return "{$label}:\n```{$value}```";
    }

    /**
     * Hasilkan kata sandi awal 8 digit angka acak agar WhatsApp otomatis
     * mendeteksi sebagai angka yang bisa langsung diketuk untuk disalin (tap-to-copy).
     */
    public static function generateTapCopyPassword(): string
    {
        return (string) random_int(10000000, 99999999);
    }

    /**
     * Mode Hybrid WhatsApp: kirim otomatis via Gateway bila WHATSAPP_GATEWAY_URL aktif,
     * dan selalu siapkan URL fallback wa.me untuk admin.
     */
    public static function dispatchWhatsAppHybrid(?string $phone, string $message): array
    {
        $waNumber = self::normalizeWhatsAppNumber($phone);
        $waUrl = $waNumber !== '' ? 'https://wa.me/'.$waNumber.'?text='.urlencode($message) : null;
        $dispatched = false;
        $gatewayStatus = 'manual_link_only';

        $endpoint = config('services.whatsapp.endpoint');
        if ($waNumber !== '' && ! empty($endpoint)) {
            try {
                $http = Http::timeout((int) config('services.whatsapp.timeout', 10));
                $token = config('services.whatsapp.token');
                if (! empty($token)) {
                    $http = $http->withToken($token);
                }

                $response = $http->post($endpoint, [
                    'target' => $waNumber,
                    'phone' => $waNumber,
                    'message' => $message,
                ]);

                if ($response->successful()) {
                    $dispatched = true;
                    $gatewayStatus = 'sent_via_gateway';
                } else {
                    $gatewayStatus = 'gateway_failed_fallback_manual';
                }
            } catch (\Throwable $e) {
                Log::warning('PPDB WhatsApp gateway unavailable, falling back to manual wa.me link', [
                    'error' => $e->getMessage(),
                ]);
                $gatewayStatus = 'gateway_unreachable_fallback_manual';
            }
        }

        return [
            'whatsapp_number' => $waNumber,
            'whatsapp_url' => $waUrl,
            'wa_dispatched' => $dispatched,
            'wa_status' => $gatewayStatus,
        ];
    }

    /**
     * Tahap 1: Pendaftaran awal publik (tanpa login) + upload bukti bayar formulir ke disk private.
     */
    public function publicRegister(array $data, UploadedFile $paymentProof, Request $request): array
    {
        $this->assertScheduleWindow('registration_start', 'registration_end', 'Pendaftaran SPMB');
        $this->assertOperationalHours();
        $wave = ! empty($data['wave_id'])
            ? PPDBWave::find($data['wave_id'])
            : PPDBWave::where('status', 'aktif')->first() ?? PPDBWave::first();

        if (! $wave) {
            throw new HttpException(422, 'Gelombang SPMB belum tersedia.');
        }

        if (in_array($wave->status, ['ditutup', 'selesai', 'closed'], true)) {
            throw new HttpException(422, 'Gelombang SPMB yang dipilih sudah ditutup.');
        }

        $programChoice = self::normalizeProgramChoice($data['program_choice'] ?? 'reguler');

        $track = null;
        if (! empty($data['track_id'])) {
            $track = PPDBTrack::where('wave_id', $wave->id)->find($data['track_id']);
            if (! $track) {
                throw new HttpException(422, 'Jalur pendaftaran tidak valid untuk gelombang yang dipilih.');
            }
        } else {
            $candidateCodes = $programChoice === 'tahfidz'
                ? ['tahfidz', 'tahfiz']
                : [$programChoice];
            $track = PPDBTrack::where('wave_id', $wave->id)
                ->where(function ($q) use ($candidateCodes) {
                    foreach ($candidateCodes as $code) {
                        $q->orWhereRaw('LOWER(code) = ?', [strtolower($code)]);
                    }
                })
                ->first()
                ?? PPDBTrack::where('wave_id', $wave->id)->first()
                ?? PPDBTrack::whereHas('wave', function ($q) use ($wave) {
                    if ($wave->school_id) {
                        $q->where('school_id', $wave->school_id);
                    }
                })->first();
        }

        if (! $track) {
            throw new HttpException(422, 'Jalur SPMB pada gelombang ini belum tersedia.');
        }

        return DB::transaction(function () use ($data, $paymentProof, $wave, $track, $programChoice, $request) {
            $path = $paymentProof->store('ppdb/payment-proofs', 'private');

            $file = File::create([
                'school_id' => $wave->school_id,
                'owner_id' => null,
                'owner_type' => 'ppdb_initial_payment',
                'bucket' => 'private',
                'object_key' => $path,
                'mime_type' => $paymentProof->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $paymentProof->getSize(),
                'visibility' => 'private',
                'checksum' => @hash_file('sha256', $paymentProof->getRealPath()) ?: null,
            ]);

            $registrationNo = self::generateOfficialRegistrationNo($wave);
            $fullName = mb_strtoupper(trim((string) $data['full_name']), 'UTF-8');
            $nisn = trim((string) ($data['nisn'] ?? $data['nis'] ?? ''));
            $nis = ! empty($data['nis']) ? trim((string) $data['nis']) : null;
            $gender = ! empty($data['gender']) ? self::normalizeGender((string) $data['gender']) : 'L';
            $birthDate = ! empty($data['birth_date']) ? Carbon::parse((string) $data['birth_date'])->toDateString() : null;
            $whatsappNumber = trim((string) $data['whatsapp_number']);
            $originSchool = trim((string) $data['origin_school']);
            $fatherName = ! empty($data['father_name'])
                ? mb_strtoupper(trim((string) $data['father_name']), 'UTF-8')
                : null;
            $motherName = ! empty($data['mother_name'])
                ? mb_strtoupper(trim((string) $data['mother_name']), 'UTF-8')
                : null;
            $guardianName = ! empty($data['guardian_name'])
                ? mb_strtoupper(trim((string) $data['guardian_name']), 'UTF-8')
                : null;

            $stepData = [
                'personal' => array_filter([
                    'full_name' => $fullName,
                    'nisn' => $nisn,
                    'gender' => $gender,
                    'birth_date' => $birthDate,
                    'whatsapp_number' => $whatsappNumber,
                ], static fn ($value) => $value !== null && $value !== ''),
                'origin_school' => [
                    'school_name' => $originSchool,
                ],
            ];

            $initialParents = [];
            if ($fatherName !== null) {
                $initialParents[] = [
                    'parent_type' => 'ayah',
                    'name' => $fatherName,
                    'gender' => 'L',
                    'whatsapp_number' => $whatsappNumber,
                    'is_alive' => true,
                    'is_primary_contact' => true,
                ];
            }
            if ($motherName !== null) {
                $initialParents[] = [
                    'parent_type' => 'ibu',
                    'name' => $motherName,
                    'gender' => 'P',
                    'whatsapp_number' => $whatsappNumber,
                    'is_alive' => true,
                    'is_primary_contact' => $fatherName === null,
                ];
            }
            if ($guardianName !== null) {
                $initialParents[] = [
                    'parent_type' => 'wali',
                    'name' => $guardianName,
                    'gender' => 'L',
                    'whatsapp_number' => $whatsappNumber,
                    'is_alive' => true,
                    'is_primary_contact' => $fatherName === null && $motherName === null,
                ];
            }
            if ($initialParents !== []) {
                $stepData['parents'] = $initialParents;
            }

            $applicant = Applicant::create([
                'wave_id' => $wave->id,
                'track_id' => $track->id,
                'registration_no' => $registrationNo,
                'full_name' => $fullName,
                'gender' => $gender,
                'birth_date' => $birthDate,
                'nis' => $nis ?? $nisn,
                'nisn' => $nisn,
                'origin_school' => $originSchool,
                'program_choice' => $programChoice,
                'whatsapp_number' => $whatsappNumber,
                'mother_name' => $motherName,
                'payment_proof_file_id' => $file->id,
                'payment_status' => 'pending',
                'status' => 'submitted',
                'selection_status' => 'pending',
                'step_data' => $stepData,
            ]);

            foreach ($initialParents as $ip) {
                ApplicantParent::create([
                    'applicant_id' => $applicant->id,
                    'parent_type' => $ip['parent_type'],
                    'name' => $ip['name'],
                    'gender' => $ip['gender'],
                    'whatsapp_number' => $ip['whatsapp_number'],
                    'is_alive' => true,
                    'is_primary_contact' => $ip['is_primary_contact'],
                ]);
            }

            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => 'draft',
                'to_status' => 'submitted',
                'note' => 'Pendaftaran awal & bukti pembayaran formulir dikirim oleh calon murid.',
            ]);

            $this->logAudit(null, 'ppdb.initial_register', 'Applicant', $applicant->id, null, [
                'registration_no' => $registrationNo,
                'program_choice' => $programChoice,
                'status' => 'submitted',
            ], $request);

            return [
                'id' => $applicant->id,
                'registration_no' => $applicant->registration_no,
                'full_name' => $applicant->full_name,
                'gender' => $applicant->gender,
                'nisn' => $applicant->nisn,
                'mother_name' => $applicant->mother_name,
                'program_choice' => $applicant->program_choice,
                'status' => $applicant->status,
                'payment_status' => $applicant->payment_status,
            ];
        });
    }

    /**
     * Tahap 1 (Admin): Verifikasi bukti bayar formulir, buat akun calon siswa, & siapkan/kirim WA.
     */
    public function adminVerifyPaymentAndIssueAccount(string $applicantId, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();
        $action = $data['action'] ?? 'approve';

        return DB::transaction(function () use ($applicantId, $data, $actor, $action, $request) {
            $applicant = Applicant::with('wave')->lockForUpdate()->findOrFail($applicantId);
            $this->assertSchoolScope($actor, $applicant);

            if ($action === 'reject') {
                if (in_array($applicant->status, ['accepted_final', 'enrolled'], true)) {
                    throw new HttpException(422, 'Pendaftaran murid yang sudah diterima final/aktif tidak dapat ditolak bukti pembayarannya.');
                }
                $reason = trim((string) ($data['reject_reason'] ?? 'Bukti pembayaran formulir tidak valid atau belum lengkap.'));
                $oldStatus = $applicant->status;
                $applicant->update([
                    'payment_status' => 'rejected',
                    'payment_reject_reason' => $reason,
                    'status' => 'revision',
                ]);

                ApplicantStatusHistory::create([
                    'applicant_id' => $applicant->id,
                    'from_status' => $oldStatus,
                    'to_status' => 'revision',
                    'note' => 'Bukti bayar formulir ditolak: '.$reason,
                    'actor_id' => $actor->id,
                ]);

                $waMsg = "Halo {$applicant->full_name}, pendaftaran awal SPMB SMP LAB Malang ({$applicant->registration_no}) "
                    ."memerlukan perbaikan pada bukti pembayaran formulir.\nCatatan Admin: {$reason}";
                $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMsg);

                $this->logAudit($actor->id, 'ppdb.initial_payment_rejected', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                    'status' => 'revision',
                    'payment_status' => 'rejected',
                ], $request);

                return array_merge([
                    'applicant_id' => $applicant->id,
                    'status' => $applicant->status,
                    'payment_status' => 'rejected',
                ], $wa);
            }

            $roleApplicant = Role::ensureSystemRole('applicant', 'Calon Murid SPMB');
            $regNoSlug = strtolower((string) preg_replace('/[^a-zA-Z0-9]/', '', (string) $applicant->registration_no));
            $plainPassword = ($regNoSlug !== '' ? $regNoSlug : 'spmb').'@ppdb.smplab.sch.id';

            $user = $applicant->user_id ? User::find($applicant->user_id) : null;
            if (! $user) {
                $nameSlug = strtolower((string) preg_replace('/[^a-zA-Z0-9]/', '', (string) $applicant->full_name));
                $usernameBase = $nameSlug !== '' ? substr($nameSlug, 0, 40) : ($regNoSlug !== '' ? $regNoSlug : 'calon');
                $username = $usernameBase;
                $suffix = 2;
                while (
                    User::withTrashed()
                        ->where('username', $username)
                        ->orWhere('email', $username.'@ppdb.smplab.sch.id')
                        ->exists()
                ) {
                    $username = $usernameBase.$suffix;
                    $suffix++;
                }

                $email = $username.'@ppdb.smplab.sch.id';
                $user = User::create([
                    'school_id' => $applicant->wave?->school_id,
                    'username' => $username,
                    'email' => $email,
                    'phone' => $applicant->whatsapp_number,
                    'password_hash' => Hash::make($plainPassword),
                    'status' => 'active',
                    'must_change_password' => true,
                ]);
                $user->roles()->syncWithoutDetaching([$roleApplicant->id]);
            } else {
                // Re-issue password bila admin meminta kirim ulang akun
                $user->update([
                    'password_hash' => Hash::make($plainPassword),
                    'status' => 'active',
                    'must_change_password' => true,
                    'last_login_at' => null,
                ]);
                $user->roles()->syncWithoutDetaching([$roleApplicant->id]);
            }

            $oldStatus = $applicant->status;
            $applicant->update([
                'user_id' => $user->id,
                'status' => $oldStatus === 'submitted' || $oldStatus === 'revision' ? 'verified' : $oldStatus,
                'payment_status' => 'verified',
                'payment_reject_reason' => null,
                'payment_verified_at' => now(),
                'payment_verified_by' => $actor->id,
                'account_issued_at' => now(),
            ]);

            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => $oldStatus,
                'to_status' => $applicant->status,
                'note' => 'Pembayaran formulir diverifikasi & akun calon murid diterbitkan.',
                'actor_id' => $actor->id,
            ]);

            $this->recordPpdbFinanceIncome(
                $applicant,
                'PPDB-FORM-'.$applicant->registration_no,
                'PPDB - Formulir Pendaftaran',
                "Pembayaran formulir SPMB {$applicant->full_name} ({$applicant->registration_no})",
                isset($data['payment_amount']) ? (float) $data['payment_amount'] : null,
                'pendaftaran',
                250000.0,
                $actor
            );

            $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';
            $waMessage = "Halo {$applicant->full_name},\n"
                ."Pendaftaran awal SPMB SMP LAB Malang telah DIVERIFIKASI.\n\n"
                ."Silakan login ke Dashboard Calon Murid:\n"
                ."Link: {$loginUrl}\n\n"
                .self::formatWhatsAppCopyField('Nomor Pendaftaran', (string) $applicant->registration_no)."\n\n"
                .self::formatWhatsAppCopyField('Username / Email', (string) $user->email)."\n\n"
                .self::formatWhatsAppCopyField('Kata Sandi (ketuk & salin lalu tempel)', $plainPassword)."\n\n"
                ."Informasi Penyerahan Berkas:\n"
                ."Mohon segera menyerahkan berkas calon siswa maksimal 3 hari kerja (tidak termasuk Sabtu & Minggu) setelah terverifikasi, meliputi:\n\n"
                ."• Fotokopi Akte Kelahiran\n"
                ."• Fotokopi Kartu Keluarga (KK)\n"
                ."• Fotokopi KTP orang tua kandung (Ayah dan Ibu)\n"
                ."• Print Out NISN\n"
                ."• Fotokopi rapor kelas 4 dan 5 (semester 1 dan 2), serta kelas 6 (semester 1)\n"
                ."• Pas foto ukuran 3x4\n"
                ."• Fotokopi sertifikat prestasi (jika ada)\n\n"
                .'Pantau jadwal ujian & wawancara Anda di dashboard tersebut.';

            $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMessage);

            // Masa login dimulai saat pesan akun disiapkan untuk dikirim.
            // Batas berkas dihitung 3 hari kerja (melewati Sabtu & Minggu).
            $issuedAt = $applicant->account_issued_at ?? now();
            $applicant->update([
                'whatsapp_sent_at' => $wa['wa_dispatched'] ? now() : null,
                'login_expires_at' => now()->addHours(24),
                'document_deadline_at' => self::addOperationalWeekdays($issuedAt->copy(), 3),
                'document_extension_until' => null,
                'document_extension_count' => 0,
            ]);

            $this->logAudit($actor->id, 'ppdb.account_issued', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                'status' => $applicant->status,
                'user_id' => $user->id,
                'wa_status' => $wa['wa_status'],
            ], $request);

            return array_merge([
                'applicant_id' => $applicant->id,
                'registration_no' => $applicant->registration_no,
                'username' => $user->username,
                'email' => $user->email,
                'password' => $plainPassword,
                'status' => $applicant->status,
                'payment_status' => $applicant->payment_status,
                'login_expires_at' => $applicant->login_expires_at?->toIso8601String(),
                'document_deadline_at' => $applicant->document_deadline_at?->toIso8601String(),
            ], $wa);
        });
    }

    /**
     * Tahap 2 (Admin): Atur jadwal ujian & wawancara, input nilai seleksi, serta tetapkan hasil seleksi.
     */
    public function adminUpdateSelection(string $applicantId, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();

        return DB::transaction(function () use ($applicantId, $data, $actor, $request) {
            $applicant = Applicant::with(['wave', 'track.requirements', 'documents'])->lockForUpdate()->findOrFail($applicantId);
            $this->assertSchoolScope($actor, $applicant);

            // Syarat alur: pendaftar harus sudah diverifikasi pembayaran formulir / memiliki akun calon siswa
            if ($applicant->payment_status !== 'verified' && $applicant->user_id === null) {
                throw new HttpException(
                    422,
                    'Pembayaran formulir pendaftar ini belum diverifikasi. Silakan verifikasi pembayaran terlebih dahulu.'
                );
            }

            $oldStatus = $applicant->status;
            $selectionStatus = $data['selection_status'];

            $hasMandatoryTrackReqs = $applicant->track?->requirements?->contains('is_required', true) ?? false;
            if ($selectionStatus === 'scheduled' && (! empty($data['enforce_complete_documents']) || $hasMandatoryTrackReqs)) {
                $docSummary = app(PPDBApplicationService::class)->computeDocumentsSummary($applicant);
                if (! $docSummary['is_complete']) {
                    $reason = $docSummary['rejected_count'] > 0 && $docSummary['missing_labels'] === []
                        ? 'Masih ada berkas persyaratan yang berstatus ditolak.'
                        : 'Berkas persyaratan belum lengkap: '.implode(', ', $docSummary['missing_labels']).'.';
                    throw new HttpException(
                        422,
                        'Calon murid belum dapat dijadwalkan mengikuti ujian. '.$reason
                    );
                }
            }

            $examScore = array_key_exists('exam_score', $data)
                ? ($data['exam_score'] !== null && $data['exam_score'] !== '' ? round((float) $data['exam_score'], 2) : null)
                : $applicant->exam_score;
            $interviewScore = array_key_exists('interview_score', $data)
                ? ($data['interview_score'] !== null && $data['interview_score'] !== '' ? round((float) $data['interview_score'], 2) : null)
                : $applicant->interview_score;
            $programTestScore = array_key_exists('program_test_score', $data)
                ? ($data['program_test_score'] !== null && $data['program_test_score'] !== '' ? round((float) $data['program_test_score'], 2) : null)
                : $applicant->program_test_score;

            // Hitung nilai akhir seleksi (manual override atau rata-rata otomatis komponen nilai yang diisi)
            $hasExplicitFinal = array_key_exists('final_selection_score', $data)
                && $data['final_selection_score'] !== null
                && $data['final_selection_score'] !== '';

            if ($hasExplicitFinal) {
                $finalSelectionScore = round((float) $data['final_selection_score'], 2);
            } else {
                $components = array_values(array_filter(
                    [$examScore, $interviewScore, $programTestScore],
                    fn ($v) => $v !== null
                ));
                $finalSelectionScore = $components !== []
                    ? round(array_sum($components) / count($components), 2)
                    : $applicant->final_selection_score;
            }

            $anyScoreProvided = array_key_exists('exam_score', $data)
                || array_key_exists('interview_score', $data)
                || array_key_exists('program_test_score', $data)
                || $hasExplicitFinal;

            $updates = [
                'exam_schedule_at' => array_key_exists('exam_schedule_at', $data) ? $data['exam_schedule_at'] : $applicant->exam_schedule_at,
                'exam_location' => array_key_exists('exam_location', $data) ? $data['exam_location'] : $applicant->exam_location,
                'interview_schedule_at' => array_key_exists('interview_schedule_at', $data) ? $data['interview_schedule_at'] : $applicant->interview_schedule_at,
                'interview_location' => array_key_exists('interview_location', $data) ? $data['interview_location'] : $applicant->interview_location,
                'selection_status' => $selectionStatus,
                'program_choice' => ! empty($data['program_choice'])
                    ? self::normalizeProgramChoice((string) $data['program_choice'])
                    : $applicant->program_choice,
                'exam_score' => $examScore,
                'interview_score' => $interviewScore,
                'program_test_score' => $programTestScore,
                'final_selection_score' => $finalSelectionScore,
                'score' => $finalSelectionScore ?? $applicant->score,
                'selection_notes' => array_key_exists('selection_notes', $data) ? $data['selection_notes'] : $applicant->selection_notes,
            ];

            if ($anyScoreProvided) {
                $updates['scored_at'] = now();
                $updates['scored_by'] = $actor->id;
            }

            if ($selectionStatus === 'passed') {
                if (! in_array($applicant->status, ['re_registration_submitted', 'accepted_final', 'enrolled'], true)) {
                    $updates['status'] = 'selected';
                }
                $updates['decision'] = 'diterima';
                PPDBReRegistration::firstOrCreate(
                    ['applicant_id' => $applicant->id],
                    ['status' => 'menunggu', 'payment_status' => 'pending']
                );
            } elseif ($selectionStatus === 'failed') {
                if (in_array($applicant->status, ['accepted_final', 'enrolled'], true)) {
                    throw new HttpException(422, 'Murid yang sudah diterima final/aktif tidak dapat diubah menjadi tidak lulus.');
                }
                $updates['status'] = 'rejected';
                $updates['decision'] = 'ditolak';
            } else {
                if (in_array($applicant->status, ['accepted_final', 'enrolled'], true)) {
                    throw new HttpException(422, 'Murid yang sudah diterima final/aktif tidak dapat dikembalikan ke tahap jadwal/penilaian.');
                }
                if (in_array($applicant->status, ['submitted', 'selected', 'rejected'], true)) {
                    $updates['status'] = 'verified';
                }
                $updates['decision'] = null;
            }

            $applicant->update($updates);

            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => $oldStatus,
                'to_status' => $applicant->status,
                'note' => "Pembaruan seleksi & nilai: {$selectionStatus}".(! empty($data['selection_notes']) ? " ({$data['selection_notes']})" : ''),
                'actor_id' => $actor->id,
            ]);

            $this->logAudit($actor->id, 'ppdb.selection_updated', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                'status' => $applicant->status,
                'selection_status' => $selectionStatus,
                'scored' => $anyScoreProvided,
            ], $request);

            // Siapkan notifikasi WA tanpa memuat angka nilai sensitif (nilai merupakan arsip internal sekolah)
            $wa = null;
            $programLabel = self::FIXED_PROGRAMS[$applicant->program_choice] ?? ucfirst((string) $applicant->program_choice);
            if (in_array($selectionStatus, ['scheduled', 'passed', 'failed'], true) && ! empty($applicant->whatsapp_number)) {
                $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';
                $waMessage = match ($selectionStatus) {
                    'passed' => "Halo {$applicant->full_name}, pengumuman hasil seleksi SPMB SMP LAB Malang ({$applicant->registration_no}): "
                        ."Selamat, Anda dinyatakan LULUS dan DITERIMA pada Program {$programLabel}. Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melanjutkan tahap Daftar Ulang.",
                    'failed' => "Halo {$applicant->full_name}, hasil seleksi SPMB SMP LAB Malang ({$applicant->registration_no}) pada Program {$programLabel} telah tersedia. "
                        ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melihat pengumuman resmi.",
                    default => "Halo {$applicant->full_name}, jadwal ujian & wawancara SPMB SMP LAB Malang ({$applicant->registration_no}) telah diperbarui. "
                        ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melihat jadwal Anda.",
                };
                $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMessage);
            }

            $result = $applicant->fresh(['reRegistration', 'wave', 'track'])->toArray();
            $result['whatsapp_notification'] = $wa;

            return $result;
        });
    }

    /**
     * Tahap 2 & 3 (Calon Siswa): Dashboard progresif (jadwal ujian/wawancara, status seleksi, daftar ulang).
     */
    public function studentSelectionDashboard(Request $request): array
    {
        $user = $request->user();
        $applicant = Applicant::with(['wave', 'track', 'parents', 'documents.file', 'reRegistration', 'uniforms.uniformItem', 'convertedStudent.guardians'])
            ->where('user_id', $user->id)
            ->latest('created_at')
            ->first();

        if (! $applicant) {
            throw new HttpException(404, 'Data calon murid tidak ditemukan.');
        }

        $schoolId = $applicant->wave?->school_id ?? $user->school_id;
        $uniformItems = PPDBUniformItem::query()
            ->when($schoolId, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $schoolId)->orWhereNull('school_id')))
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(fn (PPDBUniformItem $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'code' => $item->code,
                'category' => $item->category,
                'available_sizes' => $item->available_sizes ?: ['S', 'M', 'L', 'XL', 'XXL'],
                'target_gender' => $item->target_gender,
            ])
            ->values();

        $canReRegister = $applicant->selection_status === 'passed'
            || in_array($applicant->status, ['selected', 'revision', 're_registration_submitted', 'accepted_final', 'enrolled'], true);

        return [
            'id' => $applicant->id,
            'registration_no' => $applicant->registration_no,
            'full_name' => $applicant->full_name,
            'gender' => $applicant->gender ?? ($applicant->step_data['personal']['gender'] ?? 'L'),
            'nis' => $applicant->nis,
            'nisn' => $applicant->nisn ?? ($applicant->step_data['personal']['nisn'] ?? $applicant->nis),
            'origin_school' => $applicant->origin_school,
            'program_choice' => $applicant->program_choice,
            'program_label' => self::FIXED_PROGRAMS[$applicant->program_choice] ?? ucfirst((string) $applicant->program_choice),
            'whatsapp_number' => $applicant->whatsapp_number,
            'login_expires_at' => $applicant->login_expires_at,
            'document_deadline_at' => $applicant->document_deadline_at,
            'document_extension_until' => $applicant->document_extension_until,
            'document_extension_count' => (int) ($applicant->document_extension_count ?? 0),
            'mother_name' => $applicant->mother_name,
            'status' => $applicant->status,
            'payment_status' => $applicant->payment_status,
            'payment_reject_reason' => $applicant->payment_reject_reason,
            'selection_status' => $applicant->selection_status ?? 'pending',
            'exam_schedule_at' => $applicant->exam_schedule_at,
            'exam_location' => $applicant->exam_location,
            'interview_schedule_at' => $applicant->interview_schedule_at,
            'interview_location' => $applicant->interview_location,
            'selection_notes' => $applicant->selection_notes,
            'can_re_register' => $canReRegister,
            'step_data' => $applicant->step_data ?? [],
            'parents' => $applicant->parents->map(function (ApplicantParent $p) use ($applicant) {
                $stepParents = collect($applicant->step_data['parents'] ?? []);
                $extra = $stepParents->firstWhere('parent_type', $p->parent_type) ?? [];

                return [
                    'id' => $p->id,
                    'parent_type' => $p->parent_type,
                    'name' => $p->name,
                    'nik' => $extra['nik'] ?? ($p->nik_enc ?: ''),
                    'gender' => $p->gender,
                    'birth_place' => $p->birth_place,
                    'birth_date' => $p->birth_date?->toDateString(),
                    'religion' => $extra['religion'] ?? null,
                    'nationality' => $extra['nationality'] ?? 'WNI',
                    'education' => $p->education,
                    'occupation' => $p->occupation,
                    'income_range' => $p->income_range,
                    'special_needs' => $extra['special_needs'] ?? null,
                    'phone' => $p->phone,
                    'whatsapp_number' => $p->whatsapp_number,
                    'email' => $p->email,
                    'address' => $p->address,
                    'rt_rw' => $extra['rt_rw'] ?? null,
                    'dusun' => $extra['dusun'] ?? null,
                    'village' => $extra['village'] ?? null,
                    'district' => $extra['district'] ?? null,
                    'city' => $extra['city'] ?? null,
                    'province' => $extra['province'] ?? null,
                    'postal_code' => $extra['postal_code'] ?? null,
                    'latitude' => $extra['latitude'] ?? null,
                    'longitude' => $extra['longitude'] ?? null,
                    'domicile_same_as_ktp' => (bool) ($extra['domicile_same_as_ktp'] ?? false),
                    'domicile_same_as_father' => (bool) ($extra['domicile_same_as_father'] ?? false),
                    'ktp_address' => $extra['ktp_address'] ?? null,
                    'ktp_latitude' => $extra['ktp_latitude'] ?? null,
                    'ktp_longitude' => $extra['ktp_longitude'] ?? null,
                    'work_address' => $p->work_address,
                    'is_alive' => (bool) $p->is_alive,
                    'is_primary_contact' => (bool) $p->is_primary_contact,
                ];
            })->values(),
            'documents' => $applicant->documents->map(fn ($d) => [
                'id' => $d->id,
                'document_type' => $d->document_type,
                'status' => $d->status,
                'reject_reason' => $d->reject_reason,
                'original_name' => $d->file?->object_key ? basename((string) $d->file->object_key) : null,
                'mime_type' => $d->file?->mime_type,
                'size_bytes' => $d->file?->size_bytes,
            ])->values(),
            're_registration' => $applicant->reRegistration ? [
                'id' => $applicant->reRegistration->id,
                'status' => $applicant->reRegistration->status,
                'confirmed_at' => $applicant->reRegistration->confirmed_at,
                'payment_status' => $applicant->reRegistration->payment_status,
                'payment_amount' => $applicant->reRegistration->payment_amount,
                'has_payment_proof' => (bool) $applicant->reRegistration->payment_proof_file_id,
                'payment_reject_reason' => $applicant->reRegistration->payment_reject_reason,
                'dpp_amount' => $applicant->reRegistration->dpp_amount,
                'dpp_paid_verified' => (bool) $applicant->reRegistration->dpp_paid_verified,
                'dpp_status' => $applicant->reRegistration->dpp_status ?? 'belum_bayar',
                'dpp_receipt_no' => $applicant->reRegistration->dpp_receipt_no,
                'dpp_verified_at' => $applicant->reRegistration->dpp_verified_at,
                'dpp_reject_reason' => $applicant->reRegistration->dpp_reject_reason,
                'has_dpp_proof' => (bool) $applicant->reRegistration->dpp_proof_file_id,
                'uniform_amount' => $applicant->reRegistration->uniform_amount,
                'uniform_paid_verified' => (bool) $applicant->reRegistration->uniform_paid_verified,
                'uniform_status' => $applicant->reRegistration->uniform_status ?? 'belum_bayar',
                'uniform_receipt_no' => $applicant->reRegistration->uniform_receipt_no,
                'uniform_verified_at' => $applicant->reRegistration->uniform_verified_at,
                'uniform_reject_reason' => $applicant->reRegistration->uniform_reject_reason,
                'has_uniform_proof' => (bool) $applicant->reRegistration->uniform_proof_file_id,
                'notes' => $applicant->reRegistration->notes,
            ] : null,
            'uniform_items' => $uniformItems,
            'uniforms' => $applicant->uniforms->map(fn (PPDBApplicantUniform $u) => [
                'id' => $u->id,
                'uniform_item_id' => $u->uniform_item_id,
                'item_name' => $u->uniformItem?->name ?? 'Item Seragam',
                'size' => $u->size,
                'quantity' => (int) $u->quantity,
                'is_delivered' => (bool) $u->is_delivered,
                'delivered_at' => $u->delivered_at?->toIso8601String(),
                'received_by_name' => $u->received_by_name,
                'notes' => $u->notes,
            ])->values(),
            'student' => $applicant->convertedStudent ? [
                'id' => $applicant->convertedStudent->id,
                'nis' => $applicant->convertedStudent->nis,
                'nisn' => $applicant->convertedStudent->nisn,
                'program_type' => $applicant->convertedStudent->program_type,
                'status' => $applicant->convertedStudent->status,
            ] : null,
            // Jadwal PPDB global (disesuaikan bila pendaftar punya link VA khusus hasil WA Blast panitia)
            'schedule' => (function () use ($applicant): array {
                $schedule = app(PPDBScheduleService::class)->get();
                $stepData = is_array($applicant->step_data) ? $applicant->step_data : [];
                $customVaUrl = isset($stepData['custom_va_url']) ? trim((string) $stepData['custom_va_url']) : '';
                $customVaNote = isset($stepData['custom_va_note']) ? trim((string) $stepData['custom_va_note']) : '';
                if ($customVaUrl !== '' && preg_match('/^https?:\/\//i', $customVaUrl)) {
                    $schedule['dpp_va_portal_url'] = $customVaUrl;
                }
                if ($customVaNote !== '') {
                    $schedule['dpp_fee_note'] = $customVaNote;
                }

                return $schedule;
            })(),
        ];
    }

    /**
     * BE-PPDB-FLOW-02: Perpanjang batas pengumpulan berkas satu kali selama 3 x 24 jam.
     */
    public function extendApplicantDocumentDeadline(string $applicantId, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();

        return DB::transaction(function () use ($applicantId, $actor, $request) {
            $applicant = Applicant::with('wave')->lockForUpdate()->findOrFail($applicantId);
            $this->assertSchoolScope($actor, $applicant);

            if (! $applicant->user_id || ! $applicant->account_issued_at) {
                throw new HttpException(422, 'Akun pendaftar belum diterbitkan sehingga batas berkas belum dapat diperpanjang.');
            }
            if ((int) ($applicant->document_extension_count ?? 0) >= 1) {
                throw new HttpException(422, 'Perpanjangan batas berkas sudah pernah digunakan untuk pendaftar ini.');
            }

            $baseDeadline = $applicant->document_extension_until
                ?? $applicant->document_deadline_at
                ?? $applicant->account_issued_at;
            $extensionUntil = self::addOperationalWeekdays(Carbon::parse($baseDeadline)->max(now()), 3);

            $applicant->update([
                'document_extension_until' => $extensionUntil,
                'document_extension_count' => 1,
            ]);

            $this->logAudit($actor->id, 'ppdb.document_deadline_extended', 'Applicant', $applicant->id, null, [
                'document_deadline_at' => $applicant->document_deadline_at?->toIso8601String(),
                'document_extension_until' => $extensionUntil->toIso8601String(),
                'extension_count' => 1,
            ], $request);

            if ($applicant->user_id) {
                Notification::create([
                    'user_id' => $applicant->user_id,
                    'notif_type' => 'ppdb_document_deadline_extended',
                    'title' => 'Batas pengumpulan berkas diperpanjang',
                    'body' => 'Batas pengumpulan berkas Anda diperpanjang sampai '.$extensionUntil->format('d/m/Y H:i').'.',
                    'data' => ['applicant_id' => $applicant->id, 'deadline' => $extensionUntil->toIso8601String()],
                ]);
            }

            $wa = self::dispatchWhatsAppHybrid(
                $applicant->whatsapp_number,
                "Halo {$applicant->full_name}, batas pengumpulan berkas SPMB Anda diperpanjang sampai "
                    .$extensionUntil->format('d/m/Y H:i').'. Silakan lengkapi berkas melalui dashboard calon murid.'
            );

            return array_merge([
                'applicant_id' => $applicant->id,
                'document_deadline_at' => $applicant->document_deadline_at?->toIso8601String(),
                'document_extension_until' => $extensionUntil->toIso8601String(),
                'document_extension_count' => 1,
            ], $wa);
        });
    }

    /**
     * Tahap 3 (Calon Siswa): Simpan/kirim data lengkap 5 kategori + bukti pembayaran daftar ulang.
     */
    public function submitReRegistrationCompleteData(
        string $applicantId,
        array $data,
        ?UploadedFile $paymentProof,
        Request $request,
        ?UploadedFile $dppProof = null,
        ?UploadedFile $uniformProof = null
    ): array {
        /** @var User $actor */
        $actor = $request->user();

        return DB::transaction(function () use ($applicantId, $data, $paymentProof, $dppProof, $uniformProof, $actor, $request) {
            $uniformEnabled = (bool) (app(PPDBScheduleService::class)->get()['uniform_enabled'] ?? true);
            if (! $uniformEnabled) {
                $uniformProof = null;
                unset($data['uniform_amount'], $data['uniform_selections']);
            }
            $applicant = Applicant::with(['wave', 'reRegistration'])->lockForUpdate()->findOrFail($applicantId);

            if ($applicant->user_id !== $actor->id && ! $actor->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak berwenang mengubah data daftar ulang pendaftar ini.');
            }
            if ($applicant->user_id !== $actor->id) {
                $this->assertSchoolScope($actor, $applicant);
            }

            if (in_array($applicant->status, ['accepted_final', 'enrolled'], true)) {
                throw new HttpException(422, 'Data daftar ulang sudah disetujui final / pendaftar sudah terdaftar sebagai peserta didik.');
            }

            $eligible = $applicant->selection_status === 'passed'
                || in_array($applicant->status, ['selected', 're_registration_submitted', 'revision'], true);
            if (! $eligible) {
                throw new HttpException(422, 'Hanya calon siswa yang lulus seleksi yang dapat mengisi data daftar ulang.');
            }

            // Calon murid yang sudah dinyatakan lulus pada tahap daftar ulang tidak diblokir oleh batas berkas Tahap 1.
            // Bila panitia mengatur tanggal akhir daftar ulang (re_registration_end), batas penutupan tetap dipatuhi.
            if (! $actor->hasPermission('ppdb.applicant.verify')) {
                $schedule = app(PPDBScheduleService::class)->get();
                $end = ! empty($schedule['re_registration_end'])
                    ? Carbon::parse($schedule['re_registration_end'])->endOfDay()
                    : null;
                if ($end && Carbon::today()->gt($end)) {
                    throw new HttpException(422, 'Daftar ulang SPMB sudah ditutup sesuai jadwal panitia.');
                }
            }

            $stepData = $applicant->step_data ?? [];
            $existingPersonal = is_array($stepData['personal'] ?? null) ? $stepData['personal'] : [];
            $existingOrigin = is_array($stepData['origin_school'] ?? null) ? $stepData['origin_school'] : [];
            $existingGrades = is_array($stepData['grades'] ?? null) ? $stepData['grades'] : [];

            // Daftar ulang dapat dikirim bertahap dari koneksi/perangkat berbeda.
            // Nilai kosong dari request baru tidak boleh menghapus nilai yang sudah tersimpan.
            $personal = isset($data['personal']) && is_array($data['personal'])
                ? $this->mergeNonDestructive($existingPersonal, $data['personal'])
                : $existingPersonal;
            $originSchool = isset($data['origin_school']) && is_array($data['origin_school'])
                ? $this->mergeNonDestructive($existingOrigin, $data['origin_school'])
                : $existingOrigin;
            $grades = isset($data['grades']) && is_array($data['grades'])
                ? $this->mergeNonDestructive($existingGrades, $data['grades'])
                : $existingGrades;

            // P0-22: Jangan simpan NIK plaintext ke JSONB step_data (NIK tersimpan di nik_enc).
            $sanitizedPersonal = $personal;
            unset($sanitizedPersonal['nik']);

            $stepData['personal'] = $sanitizedPersonal;
            $stepData['origin_school'] = $originSchool;
            $stepData['grades'] = $grades;

            $applicantUpdates = [
                'step_data' => $stepData,
            ];

            if (! empty($personal['full_name'])) {
                $applicantUpdates['full_name'] = trim((string) $personal['full_name']);
            }
            if (! empty($personal['nisn'])) {
                $applicantUpdates['nisn'] = trim((string) $personal['nisn']);
            }
            if (! empty($personal['gender'])) {
                $applicantUpdates['gender'] = self::normalizeGender((string) $personal['gender']);
            }
            if (! empty($personal['birth_date'])) {
                $applicantUpdates['birth_date'] = $personal['birth_date'];
            }
            if (! empty($personal['nik'])) {
                $applicantUpdates['nik_enc'] = (string) $personal['nik'];
            }
            if (! empty($originSchool['school_name'])) {
                $applicantUpdates['origin_school'] = trim((string) $originSchool['school_name']);
            }

            // Simpan data orang tua lengkap (Ayah, Ibu, Wali) tanpa menghapus baris
            // yang tidak ikut terkirim pada penyimpanan parsial.
            if (! empty($data['parents']) && is_array($data['parents'])) {
                $existingParentSnapshots = is_array($stepData['parents'] ?? null) ? $stepData['parents'] : [];
                if ($existingParentSnapshots === []) {
                    $existingParentSnapshots = $applicant->parents->map(static fn (ApplicantParent $parent): array => [
                        'parent_type' => $parent->parent_type,
                        'name' => $parent->name,
                        'gender' => $parent->gender,
                        'birth_place' => $parent->birth_place,
                        'birth_date' => $parent->birth_date?->toDateString(),
                        'education' => $parent->education,
                        'occupation' => $parent->occupation,
                        'income_range' => $parent->income_range,
                        'phone' => $parent->phone,
                        'whatsapp_number' => $parent->whatsapp_number,
                        'email' => $parent->email,
                        'address' => $parent->address,
                        'work_address' => $parent->work_address,
                        'is_alive' => $parent->is_alive,
                        'is_primary_contact' => $parent->is_primary_contact,
                    ])->values()->all();
                }
                $mergedParentSnapshots = $existingParentSnapshots;
                $applicantUpdates['step_data'] = $stepData;
                $hasPrimary = collect($data['parents'])->contains(fn ($p) => ! empty($p['is_primary_contact']));

                foreach ($data['parents'] as $parentIndex => $parentData) {
                    if (! is_array($parentData) || empty($parentData['name'])) {
                        continue;
                    }

                    $parentType = in_array($parentData['parent_type'] ?? '', ['ayah', 'ibu', 'wali'], true)
                        ? $parentData['parent_type']
                        : 'wali';
                    $snapshotIndex = collect($mergedParentSnapshots)->search(
                        fn ($row) => is_array($row) && ($row['parent_type'] ?? null) === $parentType
                    );
                    $oldSnapshot = $snapshotIndex !== false && is_array($mergedParentSnapshots[$snapshotIndex] ?? null)
                        ? $mergedParentSnapshots[$snapshotIndex]
                        : [];
                    $mergedSnapshot = $this->mergeNonDestructive($oldSnapshot, $parentData);
                    unset($mergedSnapshot['nik']);
                    $mergedSnapshot['parent_type'] = $parentType;
                    if ($snapshotIndex === false) {
                        $mergedParentSnapshots[] = $mergedSnapshot;
                    } else {
                        $mergedParentSnapshots[$snapshotIndex] = $mergedSnapshot;
                    }

                    $parent = ApplicantParent::where('applicant_id', $applicant->id)
                        ->where('parent_type', $parentType)
                        ->first();
                    $parentAttributes = [
                        'parent_type' => $parentType,
                        'name' => trim((string) ($parentData['name'] ?? $parent?->name)),
                    ];
                    foreach ([
                        'gender', 'birth_place', 'birth_date', 'education', 'occupation', 'income_range',
                        'phone', 'whatsapp_number', 'email', 'address', 'work_address', 'is_alive',
                    ] as $column) {
                        if (array_key_exists($column, $parentData) && ($parentData[$column] !== null && $parentData[$column] !== '')) {
                            $parentAttributes[$column] = $parentData[$column];
                        }
                    }
                    if (! empty($parentData['nik'])) {
                        $parentAttributes['nik_enc'] = (string) $parentData['nik'];
                    }
                    $parentAttributes['is_primary_contact'] = $hasPrimary
                        ? (bool) ($parentData['is_primary_contact'] ?? false)
                        : ($parent?->is_primary_contact ?? ($parent === null && $parentIndex === 0));

                    if ($parent) {
                        $parent->update($parentAttributes);
                    } else {
                        ApplicantParent::create(array_merge(['applicant_id' => $applicant->id], $parentAttributes));
                    }
                }

                $stepData['parents'] = array_values($mergedParentSnapshots);
                $applicantUpdates['step_data'] = $stepData;

            }

            $reRegPayload = [
                'notes' => $data['notes'] ?? $applicant->reRegistration?->notes,
            ];

            $storeProofFile = function (UploadedFile $uploaded, string $folder, string $ownerType) use ($applicant, $actor): File {
                $path = $uploaded->store($folder, 'private');

                return File::create([
                    'school_id' => $applicant->wave?->school_id,
                    'owner_id' => $actor->id,
                    'owner_type' => $ownerType,
                    'bucket' => 'private',
                    'object_key' => $path,
                    'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                    'size_bytes' => $uploaded->getSize(),
                    'visibility' => 'private',
                    'checksum' => @hash_file('sha256', $uploaded->getRealPath()) ?: null,
                ]);
            };

            $existingReReg = $applicant->reRegistration;
            $isDppLocked = (bool) ($existingReReg?->dpp_paid_verified ?? false);
            $isUniformLocked = (bool) ($existingReReg?->uniform_paid_verified ?? false);

            if ($isDppLocked && $dppProof) {
                throw new HttpException(422, 'Bukti pembayaran Daftar Ulang sudah diverifikasi lunas dan tidak dapat diubah.');
            }
            if ($isUniformLocked && $uniformProof) {
                throw new HttpException(422, 'Bukti pembayaran seragam sudah diverifikasi lunas dan tidak dapat diubah.');
            }

            if (isset($data['payment_amount']) && ! ($isDppLocked && $isUniformLocked)) {
                $reRegPayload['payment_amount'] = $data['payment_amount'];
            }
            if (isset($data['dpp_amount']) && ! $isDppLocked) {
                $reRegPayload['dpp_amount'] = $data['dpp_amount'];
            }
            if (isset($data['uniform_amount']) && ! $isUniformLocked) {
                $reRegPayload['uniform_amount'] = $data['uniform_amount'];
            }

            if ((isset($data['dpp_amount']) || isset($data['uniform_amount'])) && ! ($isDppLocked && $isUniformLocked)) {
                $dppVal = (float) ($isDppLocked ? ($existingReReg?->dpp_amount ?? 0) : ($data['dpp_amount'] ?? $existingReReg?->dpp_amount ?? 0));
                $uniVal = (float) ($isUniformLocked ? ($existingReReg?->uniform_amount ?? 0) : ($data['uniform_amount'] ?? $existingReReg?->uniform_amount ?? 0));
                if (! isset($data['payment_amount']) && ($dppVal + $uniVal) > 0) {
                    $reRegPayload['payment_amount'] = $dppVal + $uniVal;
                }
            }

            if ($paymentProof) {
                $file = $storeProofFile($paymentProof, 'ppdb/reregistration-payments', 'ppdb_reregistration_payment');
                $reRegPayload['payment_proof_file_id'] = $file->id;
                $reRegPayload['payment_status'] = 'pending';
                $reRegPayload['payment_reject_reason'] = null;
            }

            if ($dppProof) {
                $file = $storeProofFile($dppProof, 'ppdb/reregistration-dpp', 'ppdb_reregistration_dpp');
                $reRegPayload['dpp_proof_file_id'] = $file->id;
                $reRegPayload['dpp_status'] = 'menunggu';
                $reRegPayload['dpp_reject_reason'] = null;
            }

            if ($uniformProof) {
                $file = $storeProofFile($uniformProof, 'ppdb/reregistration-uniforms', 'ppdb_reregistration_uniform');
                $reRegPayload['uniform_proof_file_id'] = $file->id;
                $reRegPayload['uniform_status'] = 'menunggu';
                $reRegPayload['uniform_reject_reason'] = null;
            }

            if (! empty($data['uniform_selections']) && is_array($data['uniform_selections'])) {
                $schoolId = (string) ($applicant->wave?->school_id ?? $actor->school_id ?? '');
                foreach ($data['uniform_selections'] as $sel) {
                    if (empty($sel['uniform_item_id'])) {
                        continue;
                    }
                    $masterItem = PPDBUniformItem::where('school_id', $schoolId)
                        ->where('is_active', true)
                        ->find($sel['uniform_item_id']);
                    if (! $masterItem) {
                        throw new HttpException(422, 'Item seragam tidak valid, tidak aktif, atau bukan milik sekolah Anda.');
                    }
                    $rawSize = isset($sel['size']) ? trim((string) $sel['size']) : null;
                    if ($rawSize !== null && $rawSize !== '') {
                        $rawSize = ltrim($rawSize, "=+\-@\t\r");
                    }
                    PPDBApplicantUniform::updateOrCreate(
                        [
                            'applicant_id' => $applicant->id,
                            'uniform_item_id' => $masterItem->id,
                        ],
                        [
                            'school_id' => $schoolId,
                            'student_id' => $applicant->student_id,
                            'size' => $rawSize ?: null,
                            'quantity' => max(1, min(5, (int) ($sel['quantity'] ?? 1))),
                        ]
                    );
                }
            }

            $isDraft = (bool) ($data['is_draft'] ?? false);
            $oldStatus = $applicant->status;

            if (! $isDraft) {
                $reRegPayload['status'] = 'dikonfirmasi';
                $reRegPayload['confirmed_at'] = Carbon::now();
                $applicantUpdates['status'] = 're_registration_submitted';
            }

            $applicant->update($applicantUpdates);

            $reReg = PPDBReRegistration::updateOrCreate(
                ['applicant_id' => $applicant->id],
                $reRegPayload
            );

            if (! $isDraft) {
                ApplicantStatusHistory::create([
                    'applicant_id' => $applicant->id,
                    'from_status' => $oldStatus,
                    'to_status' => 're_registration_submitted',
                    'note' => 'Data lengkap daftar ulang dan bukti pembayaran dikirim oleh calon siswa.',
                    'actor_id' => $actor->id,
                ]);

                $this->logAudit($actor->id, 'ppdb.reregistration_submitted', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                    'status' => 're_registration_submitted',
                    're_registration_id' => $reReg->id,
                ], $request);
            }

            return [
                'applicant' => $applicant->fresh(['parents', 'documents.file', 'reRegistration']),
                're_registration' => $reReg->fresh(),
            ];
        });
    }

    /**
     * Batasi pendaftaran awal publik hanya pada jam operasional layanan sekolah (WIB).
     */
    private function assertOperationalHours(): void
    {
        $status = app(PPDBScheduleService::class)->evaluateOperationalHours();
        if (! $status['is_open']) {
            throw new HttpException(422, $status['message']);
        }
    }

    /**
     * Enforce a configured operational window without blocking when the school
     * has intentionally left the corresponding timeline field empty.
     */
    private function assertScheduleWindow(string $startKey, string $endKey, string $label): void
    {
        $schedule = app(PPDBScheduleService::class)->get();
        $today = Carbon::today();
        $start = ! empty($schedule[$startKey]) ? Carbon::parse($schedule[$startKey])->startOfDay() : null;
        $end = ! empty($schedule[$endKey]) ? Carbon::parse($schedule[$endKey])->endOfDay() : null;

        if ($start && $today->lt($start)) {
            throw new HttpException(422, "{$label} belum dibuka. Silakan kembali sesuai jadwal panitia.");
        }
        if ($end && $today->gt($end)) {
            throw new HttpException(422, "{$label} sudah ditutup sesuai jadwal panitia.");
        }
    }

    /**
     * Tahap 3 (Admin): Verifikasi kelengkapan data, dokumen, dan pembayaran daftar ulang -> Diterima Resmi.
     */
    public function adminVerifyReRegistration(string $applicantId, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();
        $decision = $data['decision']; // approve | revision

        return DB::transaction(function () use ($applicantId, $data, $actor, $decision, $request) {
            if (! (bool) (app(PPDBScheduleService::class)->get()['uniform_enabled'] ?? true)) {
                unset($data['uniform_paid_verified'], $data['reject_uniform'], $data['uniform_reject_reason']);
            }
            $applicant = Applicant::with(['wave', 'reRegistration', 'documents'])->lockForUpdate()->findOrFail($applicantId);
            $this->assertSchoolScope($actor, $applicant);

            if ($applicant->status === 'enrolled') {
                throw new HttpException(422, 'Murid ini sudah resmi aktif terdaftar pada data induk sekolah.');
            }

            if (in_array($applicant->status, ['draft', 'submitted', 'rejected'], true)) {
                throw new HttpException(422, 'Hanya calon murid yang telah lulus seleksi yang dapat diverifikasi daftar ulangnya.');
            }

            $eligibleStage3 = in_array($applicant->status, ['selected', 're_registration_submitted', 'revision', 'accepted_final'], true)
                || $applicant->selection_status === 'passed'
                || $applicant->reRegistration !== null;
            if (! $eligibleStage3) {
                throw new HttpException(422, 'Hanya calon murid yang telah lulus seleksi yang dapat diverifikasi daftar ulangnya.');
            }

            $reReg = $applicant->reRegistration ?? PPDBReRegistration::create([
                'applicant_id' => $applicant->id,
                'status' => 'menunggu',
            ]);

            $oldStatus = $applicant->status;
            $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';

            if ($decision === 'revision') {
                $reason = trim((string) ($data['notes'] ?? 'Mohon lengkapi data/dokumen atau bukti bayar daftar ulang.'));
                $applicant->update(['status' => 'revision']);
                $reReg->update([
                    'status' => 'revisi',
                    'payment_status' => ($data['reject_payment'] ?? false) ? 'rejected' : $reReg->payment_status,
                    'payment_reject_reason' => ($data['reject_payment'] ?? false) ? $reason : $reReg->payment_reject_reason,
                    'notes' => $reason,
                ]);

                ApplicantStatusHistory::create([
                    'applicant_id' => $applicant->id,
                    'from_status' => $oldStatus,
                    'to_status' => 'revision',
                    'note' => 'Daftar ulang memerlukan revisi: '.$reason,
                    'actor_id' => $actor->id,
                ]);

                if ($applicant->user_id) {
                    Notification::create([
                        'user_id' => $applicant->user_id,
                        'notif_type' => 'ppdb.reregistration_revision',
                        'title' => 'Revisi Data / Berkas Daftar Ulang SPMB',
                        'body' => "Daftar ulang nomor {$applicant->registration_no} memerlukan perbaikan. Catatan panitia: {$reason}",
                        'data' => [
                            'applicant_id' => $applicant->id,
                            'registration_no' => $applicant->registration_no,
                            'status' => 'revision',
                        ],
                    ]);
                }

                $wa = null;
                if (! empty($applicant->whatsapp_number)) {
                    $waMsg = "Halo {$applicant->full_name}, daftar ulang SPMB SMP LAB Malang ({$applicant->registration_no}) "
                        ."memerlukan perbaikan data/berkas.\nCatatan Panitia: {$reason}\n\n"
                        ."Silakan login ke Dashboard Calon Murid: {$loginUrl}";
                    $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMsg);
                }

                $this->logAudit($actor->id, 'ppdb.reregistration_revision', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                    'status' => 'revision',
                    'notes' => $reason,
                ], $request);

                return [
                    'applicant' => $applicant->fresh(['reRegistration', 'documents.file']),
                    're_registration' => $reReg->fresh(),
                    'whatsapp_notification' => $wa,
                ];
            }

            // Cek apakah masih ada dokumen individual yang ditolak
            if ($applicant->documents->contains('status', 'ditolak')) {
                throw new HttpException(
                    422,
                    'Daftar ulang belum dapat disetujui karena masih terdapat berkas yang ditolak. Verifikasi ulang berkas atau pilih status Revisi.'
                );
            }

            foreach ($applicant->documents as $doc) {
                if ($doc->status === 'menunggu') {
                    $doc->update([
                        'status' => 'valid',
                        'verified_by' => $actor->id,
                    ]);
                }
            }

            // Approve -> Diterima Resmi (siap Tahap 4 Aktivasi Akun & Integrasi Data Sekolah)
            $applicant->update([
                'status' => 'accepted_final',
                'decision' => 'diterima',
            ]);

            $reRegPayload = [
                'status' => 'diverifikasi',
                'payment_status' => 'verified',
                'payment_verified_at' => now(),
                'payment_verified_by' => $actor->id,
                'payment_reject_reason' => null,
                'data_verified_at' => now(),
                'data_verified_by' => $actor->id,
                'notes' => $data['notes'] ?? 'Seluruh data, berkas, dan pembayaran daftar ulang telah diverifikasi.',
            ];

            $shouldVerifyDpp = ! array_key_exists('dpp_paid_verified', $data)
                ? true
                : (bool) $data['dpp_paid_verified'];
            if ($shouldVerifyDpp || $reReg->dpp_paid_verified) {
                $reRegPayload['dpp_paid_verified'] = true;
                $reRegPayload['dpp_status'] = 'lunas';
                $reRegPayload['dpp_verified_at'] = $reReg->dpp_verified_at ?? now();
                $reRegPayload['dpp_verified_by'] = $reReg->dpp_verified_by ?? $actor->id;
                $reRegPayload['dpp_receipt_no'] = $reReg->dpp_receipt_no ?: $this->buildReceiptNo('DPP', $applicant->id);
                $reRegPayload['dpp_reject_reason'] = null;
            }
            $shouldVerifyUniform = array_key_exists('uniform_paid_verified', $data)
                ? (bool) $data['uniform_paid_verified']
                : ((bool) $reReg->uniform_paid_verified || (bool) $reReg->uniform_proof_file_id);
            if ($shouldVerifyUniform) {
                $reRegPayload['uniform_paid_verified'] = true;
                $reRegPayload['uniform_status'] = 'lunas';
                $reRegPayload['uniform_verified_at'] = $reReg->uniform_verified_at ?? now();
                $reRegPayload['uniform_verified_by'] = $reReg->uniform_verified_by ?? $actor->id;
                $reRegPayload['uniform_receipt_no'] = $reReg->uniform_receipt_no ?: $this->buildReceiptNo('SRG', $applicant->id);
                $reRegPayload['uniform_reject_reason'] = null;
            }

            $reReg->update($reRegPayload);
            $reReg->refresh();

            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => $oldStatus,
                'to_status' => 'accepted_final',
                'note' => 'Daftar ulang disetujui. Calon murid resmi diterima di SMP LAB Malang.',
                'actor_id' => $actor->id,
            ]);

            if ($applicant->user_id) {
                Notification::create([
                    'user_id' => $applicant->user_id,
                    'notif_type' => 'ppdb.reregistration_approved',
                    'title' => 'Daftar Ulang SPMB Disetujui',
                    'body' => "Selamat! Data, berkas, dan pembayaran daftar ulang nomor {$applicant->registration_no} telah diverifikasi panitia.",
                    'data' => [
                        'applicant_id' => $applicant->id,
                        'registration_no' => $applicant->registration_no,
                        'status' => 'accepted_final',
                    ],
                ]);
            }

            $this->recordPpdbFinanceIncome(
                $applicant,
                'PPDB-REG-'.$applicant->registration_no,
                'PPDB - Daftar Ulang',
                "Pembayaran daftar ulang SPMB {$applicant->full_name} ({$applicant->registration_no})",
                isset($data['payment_amount'])
                    ? (float) $data['payment_amount']
                    : ($reReg->payment_amount !== null ? (float) $reReg->payment_amount : null),
                'daftar_ulang',
                0.0,
                $actor
            );

            $wa = null;
            if (! empty($applicant->whatsapp_number)) {
                $receiptLines = [];
                if (! empty($reReg->dpp_receipt_no)) {
                    $receiptLines[] = "• Kwitansi Daftar Ulang: {$reReg->dpp_receipt_no}";
                }
                if (! empty($reReg->uniform_receipt_no)) {
                    $receiptLines[] = "• Kwitansi Seragam: {$reReg->uniform_receipt_no}";
                }
                $receiptBlock = $receiptLines !== []
                    ? "\nBukti Kwitansi Digital Resmi:\n".implode("\n", $receiptLines)."\n"
                    : "\n";
                $waMsg = "Selamat {$applicant->full_name}! Daftar ulang SPMB SMP LAB Malang ({$applicant->registration_no}) telah DIVERIFIKASI (Daftar Ulang, Seragam, & Berkas Lengkap).\n"
                    .$receiptBlock
                    ."Unduh 2 kwitansi resmi & pantau aktivasi akun portal sekolah di Dashboard Calon Murid: {$loginUrl}";
                $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMsg);
            }

            $this->logAudit($actor->id, 'ppdb.accepted_final', 'Applicant', $applicant->id, ['status' => $oldStatus], [
                'status' => 'accepted_final',
            ], $request);

            return [
                'applicant' => $applicant->fresh(['reRegistration', 'parents', 'documents.file']),
                're_registration' => $reReg->fresh(),
                'whatsapp_notification' => $wa,
            ];
        });
    }

    /**
     * Tahap 3 (Admin): Verifikasi independen Pembayaran DPP & Pembayaran Seragam via checkbox + terbitkan kwitansi digital.
     */
    public function adminVerifyReRegistrationPayments(string $applicantId, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();

        return DB::transaction(function () use ($applicantId, $data, $actor, $request) {
            $applicant = Applicant::with(['wave', 'reRegistration', 'convertedStudent.guardians'])
                ->lockForUpdate()
                ->findOrFail($applicantId);
            $this->assertSchoolScope($actor, $applicant);

            $reReg = $applicant->reRegistration ?? PPDBReRegistration::create([
                'applicant_id' => $applicant->id,
                'status' => 'menunggu',
            ]);

            $updates = [];

            if (array_key_exists('dpp_amount', $data) && $data['dpp_amount'] !== null) {
                $updates['dpp_amount'] = $data['dpp_amount'];
            }
            if (array_key_exists('uniform_amount', $data) && $data['uniform_amount'] !== null) {
                $updates['uniform_amount'] = $data['uniform_amount'];
            }

            if (array_key_exists('dpp_paid_verified', $data)) {
                $dppOk = (bool) $data['dpp_paid_verified'];
                $updates['dpp_paid_verified'] = $dppOk;
                if ($dppOk) {
                    $updates['dpp_status'] = 'lunas';
                    $updates['dpp_verified_at'] = $reReg->dpp_verified_at ?? now();
                    $updates['dpp_verified_by'] = $actor->id;
                    $updates['dpp_receipt_no'] = $reReg->dpp_receipt_no ?: $this->buildReceiptNo('DPP', $applicant->id);
                    $updates['dpp_reject_reason'] = null;
                } elseif (! empty($data['reject_dpp'])) {
                    $updates['dpp_status'] = 'ditolak';
                    $updates['dpp_reject_reason'] = $data['dpp_reject_reason'] ?? 'Bukti pembayaran Daftar Ulang perlu diperbaiki.';
                } else {
                    $updates['dpp_status'] = $reReg->dpp_proof_file_id ? 'menunggu' : 'belum_bayar';
                }
            } elseif (! empty($data['reject_dpp'])) {
                $updates['dpp_paid_verified'] = false;
                $updates['dpp_status'] = 'ditolak';
                $updates['dpp_reject_reason'] = $data['dpp_reject_reason'] ?? 'Bukti pembayaran Daftar Ulang perlu diperbaiki.';
            }

            if (array_key_exists('uniform_paid_verified', $data)) {
                $uniOk = (bool) $data['uniform_paid_verified'];
                $updates['uniform_paid_verified'] = $uniOk;
                if ($uniOk) {
                    $updates['uniform_status'] = 'lunas';
                    $updates['uniform_verified_at'] = $reReg->uniform_verified_at ?? now();
                    $updates['uniform_verified_by'] = $actor->id;
                    $updates['uniform_receipt_no'] = $reReg->uniform_receipt_no ?: $this->buildReceiptNo('SRG', $applicant->id);
                    $updates['uniform_reject_reason'] = null;
                } elseif (! empty($data['reject_uniform'])) {
                    $updates['uniform_status'] = 'ditolak';
                    $updates['uniform_reject_reason'] = $data['uniform_reject_reason'] ?? 'Bukti pembayaran Seragam perlu diperbaiki.';
                } else {
                    $updates['uniform_status'] = $reReg->uniform_proof_file_id ? 'menunggu' : 'belum_bayar';
                }
            } elseif (! empty($data['reject_uniform'])) {
                $updates['uniform_paid_verified'] = false;
                $updates['uniform_status'] = 'ditolak';
                $updates['uniform_reject_reason'] = $data['uniform_reject_reason'] ?? 'Bukti pembayaran Seragam perlu diperbaiki.';
            }

            $reReg->update($updates);
            $reReg->refresh();

            // Sinkronkan total payment_amount bila tersedia
            $totalAmount = (float) ($reReg->dpp_amount ?? 0) + (float) ($reReg->uniform_amount ?? 0);
            if ($totalAmount > 0) {
                $reReg->update(['payment_amount' => $totalAmount]);
            }

            $paidLabels = [];
            if ($reReg->dpp_paid_verified) {
                $paidLabels[] = "Daftar Ulang ({$reReg->dpp_receipt_no})";
            }
            if ($reReg->uniform_paid_verified) {
                $paidLabels[] = "Seragam ({$reReg->uniform_receipt_no})";
            }

            $wa = null;
            if ($paidLabels !== []) {
                $labelText = implode(' & ', $paidLabels);
                if ($applicant->user_id) {
                    Notification::create([
                        'user_id' => $applicant->user_id,
                        'notif_type' => 'ppdb.payment_receipt_issued',
                        'title' => 'Bukti Pembayaran Digital Daftar Ulang Terbit',
                        'body' => "Pembayaran {$labelText} untuk {$applicant->full_name} telah diverifikasi panitia.",
                        'data' => [
                            'applicant_id' => $applicant->id,
                            'dpp_receipt_no' => $reReg->dpp_receipt_no,
                            'uniform_receipt_no' => $reReg->uniform_receipt_no,
                        ],
                    ]);
                }

                $guardianUserIds = $applicant->convertedStudent?->guardians?->pluck('user_id')->filter()->unique() ?? collect();
                foreach ($guardianUserIds as $gUserId) {
                    Notification::create([
                        'user_id' => $gUserId,
                        'notif_type' => 'ppdb.payment_receipt_issued',
                        'title' => 'Bukti Pembayaran Digital Terbit',
                        'body' => "Pembayaran {$labelText} untuk {$applicant->full_name} sudah lunas diverifikasi. Silakan unduh di Portal Orang Tua.",
                        'data' => [
                            'applicant_id' => $applicant->id,
                            'student_id' => $applicant->student_id,
                            'dpp_receipt_no' => $reReg->dpp_receipt_no,
                            'uniform_receipt_no' => $reReg->uniform_receipt_no,
                        ],
                    ]);
                }

                if (! empty($applicant->whatsapp_number)) {
                    $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';
                    $waMsg = "Halo {$applicant->full_name}, pembayaran daftar ulang SPMB SMP LAB Malang ({$applicant->registration_no}) telah DIVERIFIKASI untuk {$labelText}.\n"
                        ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk mengunduh kwitansi digital resmi.";
                    $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMsg);
                }
            }

            $this->logAudit($actor->id, 'ppdb.reregistration_payments_updated', 'PPDBReRegistration', $reReg->id, null, $reReg->toArray(), $request);

            return [
                'applicant_id' => $applicant->id,
                're_registration' => $reReg->fresh(),
                'whatsapp_notification' => $wa,
            ];
        });
    }

    /**
     * Hitung tenggat hari kerja dengan melewati hari Sabtu & Minggu.
     */
    public static function addOperationalWeekdays(Carbon $from, int $weekdays = 3): Carbon
    {
        return $from->copy()->addWeekdays(max(0, $weekdays));
    }

    /**
     * Tahap 1 (Admin): Verifikasi pembayaran formulir awal & terbitkan akun secara massal + kirim WA.
     */
    public function bulkIssueAccounts(array $applicantIds, array $data, Request $request): array
    {
        $issued = [];
        $skipped = [];

        foreach ($applicantIds as $applicantId) {
            try {
                $applicant = Applicant::select(['id', 'registration_no', 'full_name', 'whatsapp_number', 'payment_status', 'user_id'])
                    ->find($applicantId);
                if (! $applicant) {
                    $skipped[] = [
                        'applicant_id' => $applicantId,
                        'reason' => 'Data pendaftar tidak ditemukan.',
                    ];

                    continue;
                }

                $result = $this->adminVerifyPaymentAndIssueAccount($applicantId, $data, $request);
                $issued[] = array_merge($result, [
                    'full_name' => $applicant->full_name,
                    'whatsapp_number' => $applicant->whatsapp_number,
                ]);
            } catch (HttpException $e) {
                $skipped[] = [
                    'applicant_id' => $applicantId,
                    'reason' => $e->getMessage(),
                ];
            }
        }

        return [
            'issued_count' => count($issued),
            'skipped_count' => count($skipped),
            'items' => $issued,
            'skipped' => $skipped,
        ];
    }

    /**
     * Tahap 3 (Admin): Setujui / verifikasi daftar ulang secara massal + terbitkan kwitansi.
     */
    public function bulkVerifyReRegistration(array $applicantIds, array $data, Request $request): array
    {
        $verified = [];
        $skipped = [];
        $decision = $data['decision'] ?? 'approve';

        foreach ($applicantIds as $applicantId) {
            try {
                $res = $this->adminVerifyReRegistration($applicantId, [
                    'decision' => $decision,
                    'notes' => $data['notes'] ?? null,
                ], $request);
                $app = $res['applicant'];
                $verified[] = [
                    'applicant_id' => $app->id,
                    'registration_no' => $app->registration_no,
                    'full_name' => $app->full_name,
                    'status' => $app->status,
                    'whatsapp_url' => $res['whatsapp_notification']['whatsapp_url'] ?? null,
                    'wa_status' => $res['whatsapp_notification']['wa_status'] ?? null,
                ];
            } catch (HttpException $e) {
                $skipped[] = [
                    'applicant_id' => $applicantId,
                    'reason' => $e->getMessage(),
                ];
            }
        }

        return [
            'verified_count' => count($verified),
            'skipped_count' => count($skipped),
            'items' => $verified,
            'skipped' => $skipped,
        ];
    }

    /**
     * WA Blast (Admin): Kirim link / informasi VA Daftar Ulang ke WhatsApp banyak pendaftar sekaligus
     * & sinkronkan ke dashboard pendaftar masing-masing bila diinginkan.
     */
    public function bulkBlastReRegistrationVaLink(array $applicantIds, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();
        $vaLink = trim((string) ($data['va_link'] ?? ''));
        if ($vaLink === '') {
            throw new HttpException(422, 'Link atau nomor VA Daftar Ulang wajib diisi.');
        }

        $notes = isset($data['notes']) ? trim((string) $data['notes']) : '';
        $syncToDashboard = array_key_exists('sync_to_dashboard', $data) ? (bool) $data['sync_to_dashboard'] : true;
        $isHttpUrl = (bool) preg_match('/^https?:\/\//i', $vaLink);
        $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';

        $items = [];
        $skipped = [];
        $gatewaySentCount = 0;
        $manualFallbackCount = 0;

        foreach (array_values(array_unique($applicantIds)) as $applicantId) {
            $applicant = Applicant::with('wave')->find($applicantId);
            if (! $applicant) {
                $skipped[] = [
                    'applicant_id' => $applicantId,
                    'reason' => 'Data pendaftar tidak ditemukan.',
                ];

                continue;
            }

            try {
                $this->assertSchoolScope($actor, $applicant);
            } catch (HttpException $e) {
                $skipped[] = [
                    'applicant_id' => $applicant->id,
                    'registration_no' => $applicant->registration_no,
                    'reason' => $e->getMessage(),
                ];

                continue;
            }

            if (empty(trim((string) $applicant->whatsapp_number))) {
                $skipped[] = [
                    'applicant_id' => $applicant->id,
                    'registration_no' => $applicant->registration_no,
                    'reason' => 'Nomor WhatsApp pendaftar belum tersedia.',
                ];

                continue;
            }

            if ($syncToDashboard) {
                $stepData = is_array($applicant->step_data) ? $applicant->step_data : [];
                if ($isHttpUrl) {
                    $stepData['custom_va_url'] = $vaLink;
                    if ($notes !== '') {
                        $stepData['custom_va_note'] = $notes;
                    }
                } else {
                    $stepData['custom_va_note'] = trim("Info VA Daftar Ulang: {$vaLink}".($notes !== '' ? " — {$notes}" : ''));
                }
                $stepData['va_blast_sent_at'] = now()->toIso8601String();
                $applicant->update(['step_data' => $stepData]);
            }

            $noteBlock = $notes !== '' ? "\nCatatan Panitia:\n{$notes}\n" : "\n";
            $waMessage = "Halo {$applicant->full_name} (No. Pendaftaran: {$applicant->registration_no}),\n"
                ."Berikut informasi link / pembayaran VA Daftar Ulang SPMB SMP LAB Malang:\n"
                ."{$vaLink}\n"
                .$noteBlock
                ."Setelah melakukan pembayaran, silakan unggah bukti pembayaran & lengkapi daftar ulang di Dashboard Calon Murid:\n{$loginUrl}";

            $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMessage);
            if ($wa['wa_dispatched']) {
                $gatewaySentCount++;
            } else {
                $manualFallbackCount++;
            }

            if ($applicant->user_id) {
                Notification::create([
                    'user_id' => $applicant->user_id,
                    'notif_type' => 'ppdb.va_link_blast_sent',
                    'title' => 'Link Pembayaran VA Daftar Ulang SPMB',
                    'body' => "Panitia mengirimkan informasi VA Daftar Ulang ({$vaLink})".($notes !== '' ? " — {$notes}" : ''),
                    'data' => [
                        'applicant_id' => $applicant->id,
                        'va_link' => $vaLink,
                        'notes' => $notes !== '' ? $notes : null,
                    ],
                ]);
            }

            $items[] = array_merge([
                'applicant_id' => $applicant->id,
                'registration_no' => $applicant->registration_no,
                'full_name' => $applicant->full_name,
                'whatsapp_number' => $applicant->whatsapp_number,
                'va_link' => $vaLink,
            ], $wa);
        }

        $this->logAudit($actor->id, 'ppdb.va_link_blast_sent', 'Applicant', null, null, [
            'sent_count' => count($items),
            'gateway_sent_count' => $gatewaySentCount,
            'manual_fallback_count' => $manualFallbackCount,
            'skipped_count' => count($skipped),
            'sync_to_dashboard' => $syncToDashboard,
        ], $request);

        return [
            'sent_count' => count($items),
            'gateway_sent_count' => $gatewaySentCount,
            'manual_fallback_count' => $manualFallbackCount,
            'skipped_count' => count($skipped),
            'va_link' => $vaLink,
            'items' => $items,
            'skipped' => $skipped,
        ];
    }

    protected function buildReceiptNo(string $prefix, string $applicantId): string
    {
        return 'KW-'.$prefix.'-'.now()->format('Y').'-'.strtoupper(substr(str_replace('-', '', $applicantId), 0, 6));
    }

    protected function recordPpdbFinanceIncome(
        Applicant $applicant,
        string $transactionNo,
        string $category,
        string $description,
        ?float $explicitAmount,
        string $feeCategoryFallback,
        float $defaultAmount,
        User $actor
    ): void {
        $schoolId = $applicant->wave?->school_id ?? $actor->school_id;
        $amount = $explicitAmount;

        if ($amount === null) {
            $feeAmount = FeeType::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('code', $feeCategoryFallback)
                ->value('default_amount');
            $amount = $feeAmount !== null ? (float) $feeAmount : $defaultAmount;
        }

        if ($amount <= 0) {
            return;
        }

        FinanceCashTransaction::firstOrCreate(
            ['transaction_no' => $transactionNo],
            [
                'school_id' => $schoolId,
                'transaction_type' => 'masuk',
                'category' => $category,
                'description' => $description,
                'amount' => $amount,
                'transaction_date' => now()->toDateString(),
                'status' => 'tercatat',
                'created_by' => $actor->id,
            ]
        );
    }

    protected function assertSchoolScope(User $actor, Applicant $applicant): void
    {
        if ($actor->hasRole('super_admin')) {
            return;
        }

        $entitySchoolId = $applicant->wave?->school_id;
        if (! empty($entitySchoolId) && (empty($actor->school_id) || (string) $entitySchoolId !== (string) $actor->school_id)) {
            throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
        }
    }

    /**
     * Merge a partial form without allowing null/blank fields to erase data already saved.
     * Boolean false and numeric zero are valid values and are therefore retained.
     */
    protected function mergeNonDestructive(array $existing, array $incoming): array
    {
        foreach ($incoming as $key => $value) {
            if (is_array($value)) {
                $existingValue = is_array($existing[$key] ?? null) ? $existing[$key] : [];
                $existing[$key] = $this->mergeNonDestructive($existingValue, $value);

                continue;
            }

            if ($value !== null && $value !== '') {
                $existing[$key] = $value;
            }
        }

        return $existing;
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
