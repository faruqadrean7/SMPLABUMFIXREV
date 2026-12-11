<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\ApplicantDocument;
use App\Models\ApplicantParent;
use App\Models\ApplicantStatusHistory;
use App\Models\AuditLog;
use App\Models\FeeType;
use App\Models\File;
use App\Models\FinanceCashTransaction;
use App\Models\Notification;
use App\Models\PPDBReRegistration;
use App\Models\PPDBTrack;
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
use Illuminate\Support\Str;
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
        $wave = ! empty($data['wave_id'])
            ? PPDBWave::find($data['wave_id'])
            : PPDBWave::where('status', 'aktif')->first() ?? PPDBWave::first();

        $programChoice = self::normalizeProgramChoice($data['program_choice'] ?? 'reguler');

        $track = null;
        if (! empty($data['track_id'])) {
            $track = PPDBTrack::find($data['track_id']);
        } elseif ($wave) {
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
                ?? PPDBTrack::where('wave_id', $wave->id)->first();
        }
        $track ??= PPDBTrack::first();

        if (! $wave || ! $track) {
            throw new HttpException(422, 'Gelombang atau jalur SPMB belum tersedia.');
        }

        return DB::transaction(function () use ($data, $paymentProof, $wave, $track, $programChoice, $request) {
            $path = $paymentProof->store('ppdb/payment-proofs', 'private');

            $file = File::create([
                'school_id' => $wave->school_id,
                'owner_id' => null,
                'owner_type' => 'ppdb_initial_payment',
                'bucket' => 'private',
                'object_key' => $path,
                'mime_type' => $paymentProof->getClientMimeType() ?: $paymentProof->getMimeType(),
                'size_bytes' => $paymentProof->getSize(),
                'visibility' => 'private',
                'checksum' => @hash_file('sha256', $paymentProof->getRealPath()) ?: null,
            ]);

            $registrationNo = self::generateOfficialRegistrationNo($wave);
            $fullName = mb_strtoupper(trim((string) $data['full_name']), 'UTF-8');
            $nisn = trim((string) ($data['nisn'] ?? $data['nis'] ?? ''));
            $nis = ! empty($data['nis']) ? trim((string) $data['nis']) : null;
            $gender = ! empty($data['gender']) ? self::normalizeGender((string) $data['gender']) : 'L';
            $whatsappNumber = trim((string) $data['whatsapp_number']);
            $originSchool = trim((string) $data['origin_school']);
            $motherName = ! empty($data['mother_name'])
                ? mb_strtoupper(trim((string) $data['mother_name']), 'UTF-8')
                : null;

            $stepData = [
                'personal' => [
                    'full_name' => $fullName,
                    'nisn' => $nisn,
                    'gender' => $gender,
                    'whatsapp_number' => $whatsappNumber,
                ],
                'origin_school' => [
                    'school_name' => $originSchool,
                ],
            ];

            if ($motherName !== null) {
                $stepData['parents'] = [
                    [
                        'parent_type' => 'ibu',
                        'name' => $motherName,
                        'gender' => 'P',
                        'whatsapp_number' => $whatsappNumber,
                        'is_alive' => true,
                        'is_primary_contact' => true,
                    ],
                ];
            }

            $applicant = Applicant::create([
                'wave_id' => $wave->id,
                'track_id' => $track->id,
                'registration_no' => $registrationNo,
                'full_name' => $fullName,
                'gender' => $gender,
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

            if ($motherName !== null) {
                ApplicantParent::create([
                    'applicant_id' => $applicant->id,
                    'parent_type' => 'ibu',
                    'name' => $motherName,
                    'gender' => 'P',
                    'whatsapp_number' => $whatsappNumber,
                    'is_alive' => true,
                    'is_primary_contact' => true,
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
            $plainPassword = Str::upper(Str::random(2)).Str::lower(Str::random(4)).random_int(10, 99);

            $user = $applicant->user_id ? User::find($applicant->user_id) : null;
            if (! $user) {
                $usernameBase = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $applicant->registration_no));
                $username = $usernameBase;
                $suffix = 1;
                while (User::withTrashed()->where('username', $username)->exists()) {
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

            $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/ppdb/masuk';
            $waMessage = "Halo {$applicant->full_name},\n"
                ."Pendaftaran awal SPMB SMP LAB Malang ({$applicant->registration_no}) telah DIVERIFIKASI.\n\n"
                ."Silakan login ke Dashboard Calon Murid:\n"
                ."Link: {$loginUrl}\n"
                ."Username / Email: {$user->email}\n"
                ."Password: {$plainPassword}\n\n"
                .'Pantau jadwal ujian & wawancara Anda di dashboard tersebut.';

            $wa = self::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMessage);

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
            $applicant = Applicant::with('wave')->lockForUpdate()->findOrFail($applicantId);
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

            // Siapkan notifikasi WA tanpa memuat angka nilai sensitif (aturan privasi)
            $wa = null;
            if (in_array($selectionStatus, ['scheduled', 'passed', 'failed'], true) && ! empty($applicant->whatsapp_number)) {
                $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/ppdb/masuk';
                $waMessage = match ($selectionStatus) {
                    'passed' => "Halo {$applicant->full_name}, pembaruan status SPMB SMP LAB Malang ({$applicant->registration_no}): "
                        ."Selamat, Anda LULUS seleksi. Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melanjutkan tahap Daftar Ulang.",
                    'failed' => "Halo {$applicant->full_name}, hasil seleksi SPMB SMP LAB Malang ({$applicant->registration_no}) telah tersedia. "
                        ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melihat informasi selengkapnya.",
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
        $applicant = Applicant::with(['wave', 'track', 'parents', 'documents.file', 'reRegistration', 'convertedStudent.guardians'])
            ->where('user_id', $user->id)
            ->latest('created_at')
            ->first();

        if (! $applicant) {
            throw new HttpException(404, 'Data calon murid tidak ditemukan.');
        }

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
            'mother_name' => $applicant->mother_name,
            'status' => $applicant->status,
            'payment_status' => $applicant->payment_status,
            'payment_reject_reason' => $applicant->payment_reject_reason,
            'selection_status' => $applicant->selection_status ?? 'pending',
            'exam_schedule_at' => $applicant->exam_schedule_at,
            'exam_location' => $applicant->exam_location,
            'interview_schedule_at' => $applicant->interview_schedule_at,
            'interview_location' => $applicant->interview_location,
            'exam_score' => $applicant->exam_score !== null ? (float) $applicant->exam_score : null,
            'interview_score' => $applicant->interview_score !== null ? (float) $applicant->interview_score : null,
            'program_test_score' => $applicant->program_test_score !== null ? (float) $applicant->program_test_score : null,
            'final_selection_score' => $applicant->final_selection_score !== null ? (float) $applicant->final_selection_score : null,
            'scored_at' => $applicant->scored_at,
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
                'notes' => $applicant->reRegistration->notes,
            ] : null,
            'student' => $applicant->convertedStudent ? [
                'id' => $applicant->convertedStudent->id,
                'nis' => $applicant->convertedStudent->nis,
                'nisn' => $applicant->convertedStudent->nisn,
                'program_type' => $applicant->convertedStudent->program_type,
                'status' => $applicant->convertedStudent->status,
            ] : null,
            // Jadwal PPDB global (buka/tutup daftar, ujian, wawancara, pengumuman, daftar ulang)
            'schedule' => app(PPDBScheduleService::class)->get(),
        ];
    }

    /**
     * Tahap 3 (Calon Siswa): Simpan/kirim data lengkap 5 kategori + bukti pembayaran daftar ulang.
     */
    public function submitReRegistrationCompleteData(
        string $applicantId,
        array $data,
        ?UploadedFile $paymentProof,
        Request $request
    ): array {
        /** @var User $actor */
        $actor = $request->user();

        return DB::transaction(function () use ($applicantId, $data, $paymentProof, $actor, $request) {
            $applicant = Applicant::with(['wave', 'reRegistration'])->lockForUpdate()->findOrFail($applicantId);

            if ($applicant->user_id !== $actor->id && ! $actor->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak berwenang mengubah data daftar ulang pendaftar ini.');
            }
            if ($applicant->user_id !== $actor->id) {
                $this->assertSchoolScope($actor, $applicant);
            }

            $eligible = $applicant->selection_status === 'passed'
                || in_array($applicant->status, ['selected', 'revision', 're_registration_submitted'], true);
            if (! $eligible) {
                throw new HttpException(422, 'Hanya calon siswa yang lulus seleksi yang dapat mengisi data daftar ulang.');
            }

            if ($applicant->status === 'enrolled') {
                throw new HttpException(422, 'Pendaftar sudah resmi terdaftar sebagai peserta didik.');
            }

            $stepData = $applicant->step_data ?? [];
            $personal = $data['personal'] ?? ($stepData['personal'] ?? []);
            $originSchool = $data['origin_school'] ?? ($stepData['origin_school'] ?? []);
            $grades = $data['grades'] ?? ($stepData['grades'] ?? []);

            $stepData['personal'] = $personal;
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

            // Simpan data orang tua lengkap (Ayah, Ibu, Wali) ke applicant_parents
            if (! empty($data['parents']) && is_array($data['parents'])) {
                $stepData['parents'] = $data['parents'];
                $applicantUpdates['step_data'] = $stepData;

                ApplicantParent::where('applicant_id', $applicant->id)->delete();
                $hasPrimary = collect($data['parents'])->contains(fn ($p) => ! empty($p['is_primary_contact']));

                foreach ($data['parents'] as $idx => $parentData) {
                    if (empty($parentData['name'])) {
                        continue;
                    }
                    ApplicantParent::create([
                        'applicant_id' => $applicant->id,
                        'parent_type' => in_array($parentData['parent_type'] ?? '', ['ayah', 'ibu', 'wali'], true)
                            ? $parentData['parent_type']
                            : 'wali',
                        'name' => trim((string) $parentData['name']),
                        'nik_enc' => ! empty($parentData['nik']) ? (string) $parentData['nik'] : null,
                        'gender' => $parentData['gender'] ?? (($parentData['parent_type'] ?? '') === 'ibu' ? 'P' : 'L'),
                        'birth_place' => $parentData['birth_place'] ?? null,
                        'birth_date' => $parentData['birth_date'] ?? null,
                        'education' => $parentData['education'] ?? null,
                        'occupation' => $parentData['occupation'] ?? null,
                        'income_range' => $parentData['income_range'] ?? null,
                        'phone' => $parentData['phone'] ?? ($parentData['whatsapp_number'] ?? null),
                        'whatsapp_number' => $parentData['whatsapp_number'] ?? ($parentData['phone'] ?? null),
                        'email' => $parentData['email'] ?? null,
                        'address' => $parentData['address'] ?? ($personal['address'] ?? null),
                        'work_address' => $parentData['work_address'] ?? null,
                        'is_alive' => array_key_exists('is_alive', $parentData) ? (bool) $parentData['is_alive'] : true,
                        'is_primary_contact' => $hasPrimary ? (bool) ($parentData['is_primary_contact'] ?? false) : ($idx === 0),
                    ]);
                }
            }

            $reRegPayload = [
                'notes' => $data['notes'] ?? $applicant->reRegistration?->notes,
            ];

            if (isset($data['payment_amount'])) {
                $reRegPayload['payment_amount'] = $data['payment_amount'];
            }

            if ($paymentProof) {
                $path = $paymentProof->store('ppdb/reregistration-payments', 'private');
                $file = File::create([
                    'school_id' => $applicant->wave?->school_id,
                    'owner_id' => $actor->id,
                    'owner_type' => 'ppdb_reregistration_payment',
                    'bucket' => 'private',
                    'object_key' => $path,
                    'mime_type' => $paymentProof->getClientMimeType() ?: $paymentProof->getMimeType(),
                    'size_bytes' => $paymentProof->getSize(),
                    'visibility' => 'private',
                    'checksum' => @hash_file('sha256', $paymentProof->getRealPath()) ?: null,
                ]);
                $reRegPayload['payment_proof_file_id'] = $file->id;
                $reRegPayload['payment_status'] = 'pending';
                $reRegPayload['payment_reject_reason'] = null;
                $reRegPayload['payment_reject_reason'] = null;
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
     * Tahap 3 (Admin): Verifikasi kelengkapan data, dokumen, dan pembayaran daftar ulang -> Diterima Resmi.
     */
    public function adminVerifyReRegistration(string $applicantId, array $data, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();
        $decision = $data['decision']; // approve | revision

        return DB::transaction(function () use ($applicantId, $data, $actor, $decision, $request) {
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
            $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/ppdb/masuk';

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

            $reReg->update([
                'status' => 'diverifikasi',
                'payment_status' => 'verified',
                'payment_verified_at' => now(),
                'payment_verified_by' => $actor->id,
                'payment_reject_reason' => null,
                'data_verified_at' => now(),
                'data_verified_by' => $actor->id,
                'notes' => $data['notes'] ?? 'Seluruh data, berkas, dan pembayaran daftar ulang telah diverifikasi.',
            ]);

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
                $waMsg = "Selamat {$applicant->full_name}! Daftar ulang SPMB SMP LAB Malang ({$applicant->registration_no}) telah DIVERIFIKASI.\n"
                    ."Akun resmi portal sekolah segera diaktifkan oleh panitia.\n"
                    ."Pantau Dashboard Calon Murid: {$loginUrl}";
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
        if (
            ! $actor->hasRole('super_admin')
            && ! empty($actor->school_id)
            && ! empty($applicant->wave?->school_id)
            && (string) $applicant->wave->school_id !== (string) $actor->school_id
        ) {
            throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
        }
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
