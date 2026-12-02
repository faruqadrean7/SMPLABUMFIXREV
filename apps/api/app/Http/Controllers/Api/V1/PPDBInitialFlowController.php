<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PPDBInitialFlowController extends Controller
{
    /**
     * Tahap 1: Pendaftaran awal calon siswa (tanpa login) + upload bukti bayar formulir.
     */
    public function publicRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:200'],
            'nis' => ['required', 'string', 'max:50'],
            'origin_school' => ['required', 'string', 'max:200'],
            'program_choice' => ['required', 'string', 'max:100'],
            'whatsapp_number' => ['required', 'string', 'max:30'],
            'payment_proof' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'wave_id' => ['nullable', 'uuid'],
            'track_id' => ['nullable', 'uuid'],
        ]);

        $waveId = $validated['wave_id'] ?? DB::table('ppdb_waves')->value('id');
        $trackId = $validated['track_id'] ?? DB::table('ppdb_tracks')->value('id');

        if (! $waveId || ! $trackId) {
            return response()->json([
                'message' => 'Gelombang atau jalur PPDB belum tersedia.',
            ], 422);
        }

        $file = $request->file('payment_proof');
        $path = $file->store('ppdb/payment-proofs', 'public');
        $fileId = (string) Str::uuid();

        DB::table('files')->insert([
            'id' => $fileId,
            'disk' => 'public',
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getClientMimeType(),
            'size_bytes' => $file->getSize(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $applicantId = (string) Str::uuid();
        $registrationNo = 'PPDB-' . date('Y') . '-' . strtoupper(Str::random(6));

        DB::table('applicants')->insert([
            'id' => $applicantId,
            'wave_id' => $waveId,
            'track_id' => $trackId,
            'registration_no' => $registrationNo,
            'full_name' => $validated['full_name'],
            'nis' => $validated['nis'],
            'origin_school' => $validated['origin_school'],
            'program_choice' => $validated['program_choice'],
            'whatsapp_number' => $validated['whatsapp_number'],
            'payment_proof_file_id' => $fileId,
            'status' => 'submitted',
            'selection_status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'message' => 'Pendaftaran awal berhasil dikirim. Admin akan memverifikasi pembayaran dan mengirimkan akun melalui WhatsApp.',
            'data' => [
                'id' => $applicantId,
                'registration_no' => $registrationNo,
                'status' => 'submitted',
            ],
        ], 201);
    }

    /**
     * Tahap 1 (Admin): Verifikasi pembayaran awal, buat akun siswa, dan siapkan pesan WhatsApp.
     */
    public function adminIssueAccount(Request $request, string $id): JsonResponse
    {
        $applicant = DB::table('applicants')->where('id', $id)->first();
        if (! $applicant) {
            return response()->json(['message' => 'Data pendaftar tidak ditemukan.'], 404);
        }

        if ($applicant->user_id) {
            return response()->json(['message' => 'Akun untuk pendaftar ini sudah dibuat sebelumnya.'], 409);
        }

        $plainPassword = Str::random(8);
        $username = strtolower(str_replace('-', '', $applicant->registration_no));
        $email = $username . '@ppdb.smplab.local';

        $userId = (string) Str::uuid();
        DB::table('users')->insert([
            'id' => $userId,
            'name' => $applicant->full_name,
            'email' => $email,
            'password' => Hash::make($plainPassword),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('applicants')->where('id', $id)->update([
            'user_id' => $userId,
            'status' => 'verified',
            'payment_verified_at' => now(),
            'payment_verified_by' => $request->user()?->id,
            'updated_at' => now(),
        ]);

        $waNumber = preg_replace('/[^0-9]/', '', (string) $applicant->whatsapp_number);
        if (str_starts_with($waNumber, '0')) {
            $waNumber = '62' . substr($waNumber, 1);
        }

        $waMessage = "Halo {$applicant->full_name}, pendaftaran awal PPDB SMP LAB Malang telah diverifikasi. "
            . "Silakan login ke Dashboard Calon Siswa menggunakan:\n"
            . "Email/Username: {$email}\n"
            . "Password: {$plainPassword}";

        Log::info('PPDB WhatsApp Account Issued', [
            'applicant_id' => $id,
            'whatsapp_number' => $waNumber,
            'email' => $email,
        ]);

        return response()->json([
            'message' => 'Akun calon siswa berhasil dibuat dan siap dikirim via WhatsApp.',
            'data' => [
                'applicant_id' => $id,
                'email' => $email,
                'password' => $plainPassword,
                'whatsapp_number' => $waNumber,
                'whatsapp_url' => 'https://wa.me/' . $waNumber . '?text=' . urlencode($waMessage),
            ],
        ]);
    }

    /**
     * Tahap 2 (Admin): Atur jadwal ujian & wawancara serta tetapkan hasil seleksi.
     */
    public function adminUpdateSelection(Request $request, string $id): JsonResponse
    {
        $applicant = DB::table('applicants')->where('id', $id)->first();
        if (! $applicant) {
            return response()->json(['message' => 'Data pendaftar tidak ditemukan.'], 404);
        }

        $validated = $request->validate([
            'exam_schedule_at' => ['nullable', 'date'],
            'exam_location' => ['nullable', 'string', 'max:200'],
            'interview_schedule_at' => ['nullable', 'date'],
            'interview_location' => ['nullable', 'string', 'max:200'],
            'selection_status' => ['required', 'in:pending,scheduled,passed,failed'],
            'selection_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $updates = [
            'exam_schedule_at' => $validated['exam_schedule_at'] ?? $applicant->exam_schedule_at,
            'exam_location' => $validated['exam_location'] ?? $applicant->exam_location,
            'interview_schedule_at' => $validated['interview_schedule_at'] ?? $applicant->interview_schedule_at,
            'interview_location' => $validated['interview_location'] ?? $applicant->interview_location,
            'selection_status' => $validated['selection_status'],
            'selection_notes' => $validated['selection_notes'] ?? $applicant->selection_notes,
            'updated_at' => now(),
        ];

        if ($validated['selection_status'] === 'passed') {
            $updates['status'] = 'selected';
            $updates['decision'] = 'diterima';
        } elseif ($validated['selection_status'] === 'failed') {
            $updates['status'] = 'rejected';
            $updates['decision'] = 'ditolak';
        }

        DB::table('applicants')->where('id', $id)->update($updates);

        return response()->json([
            'message' => 'Jadwal dan status seleksi berhasil diperbarui.',
            'data' => DB::table('applicants')->where('id', $id)->first(),
        ]);
    }

    /**
     * Tahap 2 (Siswa): Dashboard calon siswa sebelum daftar ulang (jadwal ujian, wawancara, & status seleksi).
     */
    public function studentSelectionDashboard(Request $request): JsonResponse
    {
        $userId = $request->user()?->id;
        $applicant = DB::table('applicants')->where('user_id', $userId)->first();

        if (! $applicant) {
            return response()->json(['message' => 'Data calon siswa tidak ditemukan.'], 404);
        }

        $canReRegister = $applicant->selection_status === 'passed' || $applicant->status === 'selected';

        return response()->json([
            'data' => [
                'id' => $applicant->id,
                'registration_no' => $applicant->registration_no,
                'full_name' => $applicant->full_name,
                'nis' => $applicant->nis,
                'origin_school' => $applicant->origin_school,
                'program_choice' => $applicant->program_choice,
                'status' => $applicant->status,
                'selection_status' => $applicant->selection_status ?? 'pending',
                'exam_schedule_at' => $applicant->exam_schedule_at,
                'exam_location' => $applicant->exam_location,
                'interview_schedule_at' => $applicant->interview_schedule_at,
                'interview_location' => $applicant->interview_location,
                'selection_notes' => $applicant->selection_notes,
                'can_re_register' => $canReRegister,
            ],
        ]);
    }
}
