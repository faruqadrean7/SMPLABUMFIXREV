<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Applicant;
use App\Models\AuditLog;
use App\Models\File;
use App\Models\PPDBWave;
use App\Services\PPDBInitialFlowService;
use App\Services\PPDBScheduleService;
use App\Services\PPDBSelectionImportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PPDBInitialFlowController extends Controller
{
    public function __construct(
        protected PPDBInitialFlowService $service,
        protected PPDBSelectionImportService $selectionImportService
    ) {}

    /**
     * Daftar program tetap SMP LAB Malang untuk dropdown publik & admin beserta info kuota & rombel.
     */
    public function fixedPrograms(): JsonResponse
    {
        $schedule = app(PPDBScheduleService::class)->get();
        $programSummaries = collect($schedule['program_quotas_summary'] ?? [])->keyBy('code');

        $items = collect(PPDBInitialFlowService::FIXED_PROGRAMS)
            ->map(function (string $label, string $code) use ($programSummaries) {
                $summary = $programSummaries->get($code, []);

                return [
                    'code' => $code,
                    'label' => $label,
                    'rombel_count' => (int) ($summary['rombel_count'] ?? 0),
                    'student_quota' => (int) ($summary['student_quota'] ?? 0),
                    'filled_quota' => (int) ($summary['filled_quota'] ?? 0),
                    'remaining_quota' => $summary['remaining_quota'] ?? null,
                ];
            })
            ->values();

        return response()->json(['data' => $items]);
    }

    /**
     * Tahap 1: Pendaftaran awal calon siswa (tanpa login) + upload bukti bayar formulir.
     */
    public function publicRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:200'],
            'gender' => ['nullable', 'string', 'in:L,P,l,p,Laki-laki,Perempuan,laki-laki,perempuan'],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'nisn' => ['required_without:nis', 'nullable', 'string', 'max:30'],
            'nis' => ['required_without:nisn', 'nullable', 'string', 'max:50'],
            'origin_school' => ['required', 'string', 'max:200'],
            'program_choice' => ['required', 'string', 'in:reguler,tahfidz,tahfiz,icp,inklusi,Reguler,Tahfidz,Tahfiz,ICP,Inklusi'],
            'whatsapp_number' => ['required', 'string', 'max:30'],
            'father_name' => ['nullable', 'string', 'max:200'],
            'mother_name' => ['nullable', 'string', 'max:200'],
            'guardian_name' => ['nullable', 'string', 'max:200'],
            'payment_proof' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'wave_id' => ['nullable', 'uuid'],
            'track_id' => ['nullable', 'uuid'],
        ]);

        $data = $this->service->publicRegister($validated, $request->file('payment_proof'), $request);

        return response()->json([
            'message' => 'Pendaftaran awal berhasil dikirim. Admin akan memverifikasi pembayaran dan mengirimkan akun melalui WhatsApp.',
            'data' => $data,
        ], 201);
    }

    /**
     * Tahap 1 (Admin): Verifikasi bukti pembayaran awal, buat/kirim ulang akun calon siswa via WA.
     */
    public function adminIssueAccount(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['nullable', 'in:approve,reject'],
            'reject_reason' => ['required_if:action,reject', 'nullable', 'string', 'max:500'],
            'payment_amount' => ['nullable', 'numeric', 'min:0'],
        ], [
            'reject_reason.required_if' => 'Alasan penolakan bukti pembayaran wajib diisi.',
        ]);

        $data = $this->service->adminVerifyPaymentAndIssueAccount($id, $validated, $request);

        $message = ($validated['action'] ?? 'approve') === 'reject'
            ? 'Bukti pembayaran formulir ditolak dan catatan perbaikan telah disiapkan.'
            : 'Pembayaran formulir diverifikasi, akun calon murid diterbitkan dan siap dikirim via WhatsApp.';

        return response()->json([
            'message' => $message,
            'data' => $data,
        ]);
    }

    /**
     * Tahap 1 (Admin): Perpanjang batas pengumpulan berkas satu kali selama 3 x 24 jam.
     */
    public function extendDocumentDeadline(Request $request, string $id): JsonResponse
    {
        $data = $this->service->extendApplicantDocumentDeadline($id, $request);

        return response()->json([
            'message' => 'Batas pengumpulan berkas diperpanjang selama 3 x 24 jam.',
            'data' => $data,
        ]);
    }

    /**
     * Tahap 2 (Admin): Atur jadwal ujian & wawancara, input nilai seleksi, serta tetapkan hasil seleksi.
     */
    public function adminUpdateSelection(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'exam_schedule_at' => ['nullable', 'date'],
            'exam_location' => ['nullable', 'string', 'max:200'],
            'interview_schedule_at' => ['nullable', 'date'],
            'interview_location' => ['nullable', 'string', 'max:200'],
            'selection_status' => ['required', 'in:pending,scheduled,passed,failed'],
            'program_choice' => ['nullable', 'in:reguler,tahfidz,icp,inklusi'],
            'exam_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'interview_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'program_test_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'final_selection_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'selection_notes' => ['nullable', 'string', 'max:1000'],
        ], [
            'exam_score.min' => 'Nilai ujian minimal 0.',
            'exam_score.max' => 'Nilai ujian maksimal 100.',
            'interview_score.min' => 'Nilai wawancara minimal 0.',
            'interview_score.max' => 'Nilai wawancara maksimal 100.',
            'program_test_score.min' => 'Nilai tes program minimal 0.',
            'program_test_score.max' => 'Nilai tes program maksimal 100.',
            'final_selection_score.min' => 'Nilai akhir seleksi minimal 0.',
            'final_selection_score.max' => 'Nilai akhir seleksi maksimal 100.',
        ]);

        $data = $this->service->adminUpdateSelection($id, $validated, $request);

        return response()->json([
            'message' => 'Jadwal dan status seleksi berhasil diperbarui.',
            'data' => $data,
        ]);
    }

    /**
     * Tahap 2 (Admin): Unduh template CSV/Excel untuk rekap kelulusan massal.
     */
    public function exportSelectionTemplate(Request $request): Response
    {
        $exported = $this->selectionImportService->exportTemplateCsv($request);

        return response($exported['content'], 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$exported['filename'].'"',
        ]);
    }

    /**
     * Klasifikasikan pendaftar (satuan atau massal) ke Gelombang & Tahap tertentu (mis. Gelombang 1 - Tahap 1/2/3).
     */
    public function classifyWaveStage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'applicant_ids' => ['required', 'array', 'min:1', 'max:500'],
            'applicant_ids.*' => ['required', 'uuid'],
            'wave_id' => ['nullable', 'uuid', 'exists:ppdb_waves,id'],
            'wave_stage' => ['nullable', 'string', 'max:50'],
        ], [
            'applicant_ids.required' => 'Pilih minimal satu pendaftar untuk diklasifikasikan.',
            'applicant_ids.min' => 'Pilih minimal satu pendaftar untuk diklasifikasikan.',
        ]);

        $actor = $request->user();
        $isSuperAdmin = $actor->hasRole('super_admin');
        if (! $isSuperAdmin && empty($actor->school_id)) {
            throw new HttpException(403, 'Akun belum terhubung dengan sekolah sehingga tidak dapat mengklasifikasikan pendaftar.');
        }

        $targetWave = null;
        if (! empty($validated['wave_id'])) {
            $targetWave = PPDBWave::findOrFail($validated['wave_id']);
            if (! $isSuperAdmin && $targetWave->school_id && (string) $targetWave->school_id !== (string) $actor->school_id) {
                throw new HttpException(403, 'Akses ditolak: Gelombang berada di luar sekolah penugasan Anda.');
            }
        }

        $waveStage = isset($validated['wave_stage']) ? trim((string) $validated['wave_stage']) : null;
        $waveStage = ($waveStage === '' || $waveStage === null) ? null : $waveStage;

        $applicants = Applicant::with('wave')
            ->whereIn('id', $validated['applicant_ids'])
            ->get();

        if ($applicants->count() !== count(array_unique($validated['applicant_ids']))) {
            throw new HttpException(404, 'Sebagian pendaftar tidak ditemukan.');
        }

        if (! $isSuperAdmin) {
            foreach ($applicants as $applicant) {
                if ($applicant->wave?->school_id && (string) $applicant->wave->school_id !== (string) $actor->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Terdapat pendaftar dari sekolah lain.');
                }
            }
        }

        $updatedCount = DB::transaction(function () use ($applicants, $targetWave, $waveStage, $actor, $request): int {
            $count = 0;
            foreach ($applicants as $applicant) {
                $old = [
                    'wave_id' => $applicant->wave_id,
                    'wave_stage' => $applicant->wave_stage,
                ];

                $updates = ['wave_stage' => $waveStage];
                if ($targetWave) {
                    $updates['wave_id'] = $targetWave->id;
                }

                $applicant->update($updates);
                $count++;

                AuditLog::create([
                    'actor_id' => $actor->id,
                    'action' => 'ppdb.wave_stage_classified',
                    'entity' => 'Applicant',
                    'entity_id' => $applicant->id,
                    'old_value' => $old,
                    'new_value' => [
                        'wave_id' => $applicant->wave_id,
                        'wave_stage' => $applicant->wave_stage,
                    ],
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);
            }

            return $count;
        });

        return response()->json([
            'message' => "Berhasil mengklasifikasikan {$updatedCount} pendaftar.",
            'data' => [
                'updated_count' => $updatedCount,
                'wave_id' => $targetWave?->id,
                'wave_stage' => $waveStage,
            ],
        ]);
    }

    /**
     * BE-PPDB-FLOW-02: Ekspor rekap daftar ulang yang kompatibel dengan Excel.
     */
    public function exportReRegistration(Request $request): Response
    {
        $format = $request->validate(['format' => ['nullable', 'in:csv,xlsx']])['format'] ?? 'csv';
        $waveStage = $request->validate(['wave_stage' => ['nullable', 'string', 'max:50']])['wave_stage'] ?? null;
        $actor = $request->user();
        $isSuperAdmin = $actor->hasRole('super_admin');
        if (! $isSuperAdmin && empty($actor->school_id)) {
            throw new HttpException(403, 'Akun belum terhubung dengan sekolah sehingga tidak dapat mengekspor data SPMB.');
        }
        $query = Applicant::with(['wave', 'reRegistration'])
            ->whereNotNull('user_id')
            ->whereIn('status', ['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled']);
        $waveId = $request->query('wave_id');
        if ($waveId) {
            $query->where('wave_id', $waveId);
        }
        if ($waveStage !== null && trim($waveStage) !== '') {
            $normalizedStage = trim($waveStage);
            if (in_array(strtolower($normalizedStage), ['unassigned', '__unassigned__'], true)) {
                $query->whereNull('wave_stage');
            } else {
                $query->where('wave_stage', $normalizedStage);
            }
        }

        if (! $isSuperAdmin) {
            $query->whereHas('wave', fn ($q) => $q->where('school_id', $actor->school_id));
        }

        $headers = ['No. Pendaftaran', 'Nama', 'Gelombang', 'Tahap', 'Asal Sekolah', 'Program', 'Status', 'Status DPP', 'Nominal DPP', 'Status Seragam', 'Nominal Seragam', 'Dikirim Pada'];
        $stream = fopen('php://temp', 'r+');
        $rows = [];
        fputcsv($stream, $headers);
        $query->latest('created_at')->chunk(500, function ($applicants) use ($stream, $format, &$rows): void {
            foreach ($applicants as $applicant) {
                $reRegistration = $applicant->reRegistration;
                $row = [
                    $applicant->registration_no,
                    $applicant->full_name,
                    $applicant->wave?->name ?? '-',
                    $applicant->wave_stage ?? 'Belum Diklasifikasi',
                    $applicant->origin_school,
                    $applicant->program_choice,
                    $applicant->status,
                    $reRegistration?->dpp_status ?? 'belum_bayar',
                    $reRegistration?->dpp_amount,
                    $reRegistration?->uniform_status ?? 'belum_bayar',
                    $reRegistration?->uniform_amount,
                    $reRegistration?->confirmed_at?->toIso8601String(),
                ];
                fputcsv($stream, $row);
                if ($format === 'xlsx') {
                    $rows[] = $row;
                }
            }
        });
        rewind($stream);
        $content = stream_get_contents($stream) ?: '';
        fclose($stream);

        if ($format === 'xlsx') {
            return $this->xlsxDownload($headers, $rows, 'rekap-daftar-ulang-'.now()->format('Ymd-His').'.xlsx');
        }

        return response("\xEF\xBB\xBF".$content, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="rekap-daftar-ulang-'.now()->format('Ymd-His').'.csv"',
        ]);
    }

    /**
     * Ekspor rekap pendaftar berdasarkan tahap pipeline / gelombang / tahap gelombang untuk panitia.
     */
    public function exportStage(Request $request): Response
    {
        $stage = $request->validate(['stage' => ['required', 'in:all,payment,selection,re_registration,activation']])['stage'];
        $waveId = $request->validate(['wave_id' => ['nullable', 'uuid']])['wave_id'] ?? null;
        $waveStage = $request->validate(['wave_stage' => ['nullable', 'string', 'max:50']])['wave_stage'] ?? null;
        $format = $request->validate(['format' => ['nullable', 'in:csv,xlsx']])['format'] ?? 'csv';
        $actor = $request->user();
        $isSuperAdmin = $actor->hasRole('super_admin');
        if (! $isSuperAdmin && empty($actor->school_id)) {
            throw new HttpException(403, 'Akun belum terhubung dengan sekolah sehingga tidak dapat mengekspor data SPMB.');
        }
        $query = Applicant::with(['wave', 'reRegistration'])->when(
            ! $isSuperAdmin,
            fn ($q) => $q->whereHas('wave', fn ($wave) => $wave->where('school_id', $actor->school_id))
        );
        if ($waveId) {
            $query->where('wave_id', $waveId);
        }
        if ($waveStage !== null && trim($waveStage) !== '') {
            $normalizedStage = trim($waveStage);
            if (in_array(strtolower($normalizedStage), ['unassigned', '__unassigned__'], true)) {
                $query->whereNull('wave_stage');
            } else {
                $query->where('wave_stage', $normalizedStage);
            }
        }

        match ($stage) {
            'all' => $query,
            'payment' => $query->where(function ($q) {
                $q->where('payment_status', '!=', 'verified')->orWhereNull('payment_status');
            }),
            'selection' => $query->whereNotNull('user_id')->whereNotIn('status', ['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled', 'rejected']),
            're_registration' => $query->whereNotNull('user_id')->whereIn('status', ['selected', 're_registration_submitted', 'revision']),
            'activation' => $query->whereIn('status', ['accepted_final', 'enrolled']),
        };

        $headers = ['No. Pendaftaran', 'Nama', 'Gelombang', 'Tahap', 'Asal Sekolah', 'Program', 'Status', 'Status Pembayaran', 'Status DPP', 'Status Seragam', 'Jadwal Ujian', 'Jadwal Wawancara', 'Lokasi Wawancara'];
        $stream = fopen('php://temp', 'r+');
        $rows = [];
        fputcsv($stream, $headers);
        $query->latest('created_at')->chunk(500, function ($applicants) use ($stream, $format, &$rows): void {
            foreach ($applicants as $applicant) {
                $row = [
                    $applicant->registration_no,
                    $applicant->full_name,
                    $applicant->wave?->name ?? '-',
                    $applicant->wave_stage ?? 'Belum Diklasifikasi',
                    $applicant->origin_school,
                    $applicant->program_choice,
                    $applicant->status,
                    $applicant->payment_status,
                    $applicant->reRegistration?->dpp_status ?? 'belum_bayar',
                    $applicant->reRegistration?->uniform_status ?? 'belum_bayar',
                    $applicant->exam_schedule_at?->toIso8601String(),
                    $applicant->interview_schedule_at?->toIso8601String(),
                    $applicant->interview_location,
                ];
                fputcsv($stream, $row);
                if ($format === 'xlsx') {
                    $rows[] = $row;
                }
            }
        });
        rewind($stream);
        $content = stream_get_contents($stream) ?: '';
        fclose($stream);

        if ($format === 'xlsx') {
            return $this->xlsxDownload($headers, $rows, 'rekap-spmb-'.$stage.'-'.now()->format('Ymd-His').'.xlsx');
        }

        return response("\xEF\xBB\xBF".$content, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="rekap-spmb-'.$stage.'-'.now()->format('Ymd-His').'.csv"',
        ]);
    }

    /**
     * Tahap 2 (Admin): Preview impor hasil seleksi dari berkas (.xlsx/.csv/.docx) atau link Google Sheet.
     */
    public function previewSelectionImport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['nullable', 'file', 'extensions:xlsx,csv,txt,docx', 'mimes:xlsx,csv,txt,docx,zip', 'max:5120'],
            'sheet_url' => ['nullable', 'string', 'max:1000'],
        ], [
            'file.extensions' => 'Berkas harus berformat Excel (.xlsx), CSV (.csv), atau Word (.docx).',
            'file.mimes' => 'Berkas harus berformat Excel (.xlsx), CSV (.csv), atau Word (.docx).',
            'file.max' => 'Ukuran berkas maksimal 5 MB.',
        ]);

        $data = $this->selectionImportService->previewImport(
            $request->file('file'),
            $validated['sheet_url'] ?? null,
            $request
        );

        return response()->json([
            'message' => 'Pratinjau berkas/sheet hasil seleksi berhasil diproses.',
            'data' => $data,
        ]);
    }

    /**
     * Tahap 2 (Admin): Terapkan status kelulusan & program secara massal (1 klik).
     */
    public function bulkUpdateSelection(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:500'],
            'items.*.applicant_id' => ['required', 'uuid'],
            'items.*.selection_status' => ['required', 'in:pending,scheduled,passed,failed'],
            'items.*.program_choice' => ['nullable', 'in:reguler,tahfidz,icp,inklusi'],
            'items.*.selection_notes' => ['nullable', 'string', 'max:1000'],
            'items.*.interview_schedule_at' => ['nullable', 'date'],
            'items.*.interview_location' => ['nullable', 'string', 'max:200'],
        ], [
            'items.required' => 'Pilih minimal satu pendaftar untuk diperbarui.',
            'items.min' => 'Pilih minimal satu pendaftar untuk diperbarui.',
        ]);

        $data = $this->selectionImportService->bulkUpdateSelection($validated['items'], $request);

        return response()->json([
            'message' => "Berhasil memperbarui status seleksi {$data['updated_count']} pendaftar.",
            'data' => $data,
        ]);
    }

    /**
     * Tahap 2 & 3 (Calon Siswa): Dashboard calon siswa (jadwal, status seleksi, daftar ulang).
     */
    public function studentSelectionDashboard(Request $request): JsonResponse
    {
        $data = $this->service->studentSelectionDashboard($request);

        return response()->json(['data' => $data]);
    }

    /**
     * Tahap 3 (Calon Siswa): Simpan draf / kirim data lengkap 5 kategori + bukti pembayaran daftar ulang.
     */
    public function submitReRegistrationData(Request $request, string $id): JsonResponse
    {
        // Mendukung payload JSON langsung maupun multipart/form-data (payload string JSON + payment_proof file)
        $payload = $request->all();
        foreach (['personal', 'parents', 'origin_school', 'grades', 'uniform_selections'] as $jsonField) {
            if (isset($payload[$jsonField]) && is_string($payload[$jsonField])) {
                $decoded = json_decode($payload[$jsonField], true);
                if (json_last_error() === JSON_ERROR_NONE) {
                    $payload[$jsonField] = $decoded;
                }
            }
        }
        $request->merge($payload);

        $validated = $request->validate([
            'is_draft' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'payment_amount' => ['nullable', 'numeric', 'min:0'],
            'payment_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'dpp_amount' => ['nullable', 'numeric', 'min:0'],
            'dpp_payment_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'uniform_amount' => ['nullable', 'numeric', 'min:0'],
            'uniform_payment_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'uniform_selections' => ['nullable', 'array', 'max:30'],
            'uniform_selections.*.uniform_item_id' => ['required_with:uniform_selections', 'uuid', 'exists:ppdb_uniform_items,id'],
            'uniform_selections.*.size' => ['nullable', 'string', 'max:30'],
            'uniform_selections.*.quantity' => ['nullable', 'integer', 'min:1', 'max:20'],
            'personal' => ['nullable', 'array'],
            'personal.full_name' => ['nullable', 'string', 'max:200'],
            'personal.nickname' => ['nullable', 'string', 'max:100'],
            'personal.nik' => ['nullable', 'string', 'max:30'],
            'personal.kk_number' => ['nullable', 'string', 'max:30'],
            'personal.akta_reg_no' => ['nullable', 'string', 'max:100'],
            'personal.nisn' => ['nullable', 'string', 'max:30'],
            'personal.gender' => ['nullable', 'in:L,P'],
            'personal.birth_place' => ['nullable', 'string', 'max:100'],
            'personal.birth_date' => ['nullable', 'date'],
            'personal.religion' => ['nullable', 'string', 'max:50'],
            'personal.special_needs' => ['nullable', 'string', 'max:150'],
            'personal.phone' => ['nullable', 'string', 'max:30'],
            'personal.whatsapp_number' => ['nullable', 'string', 'max:30'],
            'personal.email' => ['nullable', 'email', 'max:150'],
            'personal.nationality' => ['nullable', 'string', 'max:50'],
            'personal.child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'personal.siblings_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'personal.siblings_step_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'personal.siblings_foster_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'personal.blood_type' => ['nullable', 'string', 'max:5'],
            'personal.orphan_status' => ['nullable', 'string', 'max:50'],
            'personal.home_language' => ['nullable', 'string', 'max:100'],
            'personal.living_with' => ['nullable', 'string', 'max:50'],
            'personal.distance_km' => ['nullable', 'numeric', 'min:0', 'max:9999'],
            'personal.travel_time_minutes' => ['nullable', 'integer', 'min:0', 'max:1440'],
            'personal.transportation_mode' => ['nullable', 'string', 'max:80'],
            'personal.medical_history' => ['nullable', 'string', 'max:1000'],
            'personal.physical_disability' => ['nullable', 'string', 'max:500'],
            'personal.height_cm' => ['nullable', 'integer', 'min:30', 'max:250'],
            'personal.weight_kg' => ['nullable', 'integer', 'min:10', 'max:250'],
            'personal.head_circumference_cm' => ['nullable', 'integer', 'min:20', 'max:100'],
            'personal.hobby' => ['nullable', 'string', 'max:150'],
            'personal.aspiration' => ['nullable', 'string', 'max:150'],
            'personal.arts_interest' => ['nullable', 'string', 'max:150'],
            'personal.sports_interest' => ['nullable', 'string', 'max:150'],
            'personal.organization_interest' => ['nullable', 'string', 'max:150'],
            'personal.address' => ['nullable', 'string', 'max:500'],
            'personal.rt_rw' => ['nullable', 'string', 'max:20'],
            'personal.dusun' => ['nullable', 'string', 'max:100'],
            'personal.village' => ['nullable', 'string', 'max:100'],
            'personal.district' => ['nullable', 'string', 'max:100'],
            'personal.city' => ['nullable', 'string', 'max:100'],
            'personal.province' => ['nullable', 'string', 'max:100'],
            'personal.postal_code' => ['nullable', 'string', 'max:15'],
            'personal.latitude' => ['nullable', 'string', 'max:30'],
            'personal.longitude' => ['nullable', 'string', 'max:30'],
            'personal.domicile_same_as_ktp' => ['nullable', 'boolean'],
            'personal.ktp_address' => ['nullable', 'string', 'max:500'],
            'personal.ktp_rt_rw' => ['nullable', 'string', 'max:20'],
            'personal.ktp_dusun' => ['nullable', 'string', 'max:100'],
            'personal.ktp_village' => ['nullable', 'string', 'max:100'],
            'personal.ktp_district' => ['nullable', 'string', 'max:100'],
            'personal.ktp_city' => ['nullable', 'string', 'max:100'],
            'personal.ktp_province' => ['nullable', 'string', 'max:100'],
            'personal.ktp_postal_code' => ['nullable', 'string', 'max:15'],
            'personal.ktp_latitude' => ['nullable', 'string', 'max:30'],
            'personal.ktp_longitude' => ['nullable', 'string', 'max:30'],
            'parents' => ['nullable', 'array'],
            'parents.*.parent_type' => ['required_with:parents', 'in:ayah,ibu,wali'],
            'parents.*.name' => ['required_with:parents', 'string', 'max:200'],
            'parents.*.nik' => ['nullable', 'string', 'max:30'],
            'parents.*.gender' => ['nullable', 'in:L,P'],
            'parents.*.birth_place' => ['nullable', 'string', 'max:100'],
            'parents.*.birth_date' => ['nullable', 'date'],
            'parents.*.religion' => ['nullable', 'string', 'max:50'],
            'parents.*.nationality' => ['nullable', 'string', 'max:50'],
            'parents.*.education' => ['nullable', 'string', 'max:50'],
            'parents.*.occupation' => ['nullable', 'string', 'max:100'],
            'parents.*.income_range' => ['nullable', 'string', 'max:100'],
            'parents.*.special_needs' => ['nullable', 'string', 'max:150'],
            'parents.*.phone' => ['nullable', 'string', 'max:30'],
            'parents.*.whatsapp_number' => ['nullable', 'string', 'max:30'],
            'parents.*.email' => ['nullable', 'email', 'max:150'],
            'parents.*.address' => ['nullable', 'string', 'max:500'],
            'parents.*.rt_rw' => ['nullable', 'string', 'max:20'],
            'parents.*.dusun' => ['nullable', 'string', 'max:100'],
            'parents.*.village' => ['nullable', 'string', 'max:100'],
            'parents.*.district' => ['nullable', 'string', 'max:100'],
            'parents.*.city' => ['nullable', 'string', 'max:100'],
            'parents.*.province' => ['nullable', 'string', 'max:100'],
            'parents.*.postal_code' => ['nullable', 'string', 'max:15'],
            'parents.*.latitude' => ['nullable', 'string', 'max:30'],
            'parents.*.longitude' => ['nullable', 'string', 'max:30'],
            'parents.*.domicile_same_as_ktp' => ['nullable', 'boolean'],
            'parents.*.domicile_same_as_father' => ['nullable', 'boolean'],
            'parents.*.ktp_address' => ['nullable', 'string', 'max:500'],
            'parents.*.ktp_latitude' => ['nullable', 'string', 'max:30'],
            'parents.*.ktp_longitude' => ['nullable', 'string', 'max:30'],
            'parents.*.work_address' => ['nullable', 'string', 'max:500'],
            'parents.*.is_alive' => ['nullable', 'boolean'],
            'parents.*.is_primary_contact' => ['nullable', 'boolean'],
            'origin_school' => ['nullable', 'array'],
            'origin_school.paud_formal' => ['nullable', 'boolean'],
            'origin_school.paud_nonformal' => ['nullable', 'boolean'],
            'origin_school.paud_school_name' => ['nullable', 'string', 'max:200'],
            'origin_school.school_name' => ['nullable', 'string', 'max:200'],
            'origin_school.npsn' => ['nullable', 'string', 'max:30'],
            'origin_school.school_address' => ['nullable', 'string', 'max:500'],
            'origin_school.sd_district' => ['nullable', 'string', 'max:100'],
            'origin_school.sd_city' => ['nullable', 'string', 'max:100'],
            'origin_school.sd_province' => ['nullable', 'string', 'max:100'],
            'origin_school.graduation_year' => ['nullable', 'integer', 'min:2010', 'max:2100'],
            'origin_school.ijazah_number' => ['nullable', 'string', 'max:100'],
            'origin_school.ijazah_date' => ['nullable', 'date'],
            'origin_school.skhun_number' => ['nullable', 'string', 'max:100'],
            'origin_school.sd_study_duration_years' => ['nullable', 'integer', 'min:1', 'max:12'],
            'origin_school.admission_type' => ['nullable', 'string', 'max:30'],
            'origin_school.admission_grade_level' => ['nullable', 'string', 'max:30'],
            'origin_school.acceptance_decree_no' => ['nullable', 'string', 'max:100'],
            'origin_school.transfer_from_school' => ['nullable', 'string', 'max:200'],
            'origin_school.transfer_from_npsn' => ['nullable', 'string', 'max:30'],
            'origin_school.transfer_from_district' => ['nullable', 'string', 'max:100'],
            'origin_school.transfer_from_city' => ['nullable', 'string', 'max:100'],
            'origin_school.transfer_from_province' => ['nullable', 'string', 'max:100'],
            'origin_school.transfer_from_grade' => ['nullable', 'string', 'max:30'],
            'origin_school.transfer_letter_number' => ['nullable', 'string', 'max:100'],
            'origin_school.transfer_letter_date' => ['nullable', 'date'],
            'origin_school.transfer_date' => ['nullable', 'date'],
            'origin_school.transfer_reason' => ['nullable', 'string', 'max:500'],
            'grades' => ['nullable', 'array'],
            'grades.*' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $result = $this->service->submitReRegistrationCompleteData(
            $id,
            $validated,
            $request->file('payment_proof'),
            $request,
            $request->file('dpp_payment_proof'),
            $request->file('uniform_payment_proof')
        );

        return response()->json([
            'message' => ($validated['is_draft'] ?? false)
                ? 'Draf data daftar ulang berhasil disimpan.'
                : 'Data lengkap daftar ulang berhasil dikirim untuk diverifikasi admin.',
            'data' => $result,
        ]);
    }

    /**
     * Tahap 3 (Admin): Verifikasi daftar ulang (data lengkap, berkas, & bayar daftar ulang).
     */
    public function adminVerifyReRegistration(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'in:approve,revision'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'reject_payment' => ['nullable', 'boolean'],
            'payment_amount' => ['nullable', 'numeric', 'min:0'],
            'dpp_paid_verified' => ['nullable', 'boolean'],
            'uniform_paid_verified' => ['nullable', 'boolean'],
        ]);

        $result = $this->service->adminVerifyReRegistration($id, $validated, $request);

        return response()->json([
            'message' => $validated['decision'] === 'approve'
                ? 'Daftar ulang diverifikasi. Calon murid dinyatakan resmi diterima dan siap aktivasi akun.'
                : 'Permintaan revisi daftar ulang berhasil dikirim ke calon murid.',
            'data' => $result,
        ]);
    }

    /**
     * Tahap 3 (Admin): Verifikasi independen Pembayaran DPP & Pembayaran Seragam.
     * PATCH /api/v1/ppdb/applications/{id}/re-registration-payments
     */
    public function adminVerifyPayments(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'dpp_paid_verified' => ['nullable', 'boolean'],
            'dpp_amount' => ['nullable', 'numeric', 'min:0'],
            'reject_dpp' => ['nullable', 'boolean'],
            'dpp_reject_reason' => ['nullable', 'string', 'max:500'],
            'uniform_paid_verified' => ['nullable', 'boolean'],
            'uniform_amount' => ['nullable', 'numeric', 'min:0'],
            'reject_uniform' => ['nullable', 'boolean'],
            'uniform_reject_reason' => ['nullable', 'string', 'max:500'],
        ]);

        $result = $this->service->adminVerifyReRegistrationPayments($id, $validated, $request);

        return response()->json([
            'message' => 'Status verifikasi pembayaran DPP & Seragam berhasil diperbarui.',
            'data' => $result,
        ]);
    }

    /**
     * Download/preview bukti pembayaran (initial, re-registration, dpp, atau uniform) secara terproteksi.
     */
    public function downloadPaymentProof(Request $request, string $id, string $type): StreamedResponse
    {
        $actor = $request->user();
        $applicant = Applicant::with([
            'wave',
            'paymentProofFile',
            'reRegistration.paymentProofFile',
            'reRegistration.dppProofFile',
            'reRegistration.uniformProofFile',
            'convertedStudent.guardians',
        ])->findOrFail($id);

        $isOwner = (string) $applicant->user_id === (string) $actor->id;
        $isLinkedGuardian = $applicant->convertedStudent?->guardians?->contains(fn ($g) => (string) $g->user_id === (string) $actor->id) ?? false;

        if (! $isOwner && ! $isLinkedGuardian) {
            if (! $actor->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak memiliki izin mengakses bukti pembayaran ini.');
            }
            if (
                ! $actor->hasRole('super_admin')
                && ! empty($applicant->wave?->school_id)
                && (empty($actor->school_id) || (string) $applicant->wave->school_id !== (string) $actor->school_id)
            ) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }
        }

        /** @var File|null $file */
        $file = match ($type) {
            're-registration' => $applicant->reRegistration?->paymentProofFile,
            'dpp' => $applicant->reRegistration?->dppProofFile,
            'uniform' => $applicant->reRegistration?->uniformProofFile,
            default => $applicant->paymentProofFile,
        };

        if (! $file) {
            throw new HttpException(404, 'Bukti pembayaran tidak ditemukan.');
        }

        $disk = in_array($file->bucket, ['private', 'public', 'local'], true) ? $file->bucket : 'private';
        $objectKey = (string) $file->object_key;
        if ($objectKey === '' || ! Storage::disk($disk)->exists($objectKey)) {
            throw new HttpException(404, 'Berkas bukti pembayaran tidak tersedia di penyimpanan.');
        }

        $safeMime = in_array($file->mime_type, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], true)
            ? $file->mime_type
            : 'application/octet-stream';

        $headers = [
            'Content-Type' => $safeMime,
            'X-Content-Type-Options' => 'nosniff',
        ];
        if ($safeMime === 'application/octet-stream') {
            $headers['Content-Disposition'] = 'attachment; filename="'.basename($objectKey).'"';
        }

        return Storage::disk($disk)->response($objectKey, basename($objectKey), $headers);
    }

    /**
     * Unduh Bukti Pembayaran Digital (Kwitansi PDF terverifikasi) untuk DPP atau Seragam.
     * GET /api/v1/ppdb/applications/{id}/digital-receipt/{kind}
     */
    public function downloadDigitalReceipt(Request $request, string $id, string $kind): Response
    {
        $actor = $request->user();
        $applicant = Applicant::with(['wave.school', 'reRegistration', 'convertedStudent.guardians'])->findOrFail($id);

        $isOwner = (string) $applicant->user_id === (string) $actor->id;
        $isLinkedGuardian = $applicant->convertedStudent?->guardians?->contains(fn ($g) => (string) $g->user_id === (string) $actor->id) ?? false;

        if (! $isOwner && ! $isLinkedGuardian) {
            if (! $actor->hasPermission('ppdb.applicant.read')) {
                throw new HttpException(403, 'Anda tidak memiliki izin mengakses kwitansi digital ini.');
            }
            if (
                ! $actor->hasRole('super_admin')
                && ! empty($applicant->wave?->school_id)
                && (empty($actor->school_id) || (string) $applicant->wave->school_id !== (string) $actor->school_id)
            ) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }
        }

        $reReg = $applicant->reRegistration;
        $isPaid = $kind === 'dpp'
            ? (bool) ($reReg?->dpp_paid_verified)
            : (bool) ($reReg?->uniform_paid_verified);

        if (! $isPaid) {
            throw new HttpException(422, 'Kwitansi digital hanya tersedia setelah pembayaran diverifikasi lunas oleh panitia.');
        }

        $receiptNo = $kind === 'dpp' ? $reReg->dpp_receipt_no : $reReg->uniform_receipt_no;
        $amount = $kind === 'dpp' ? $reReg->dpp_amount : $reReg->uniform_amount;
        $verifiedAt = $kind === 'dpp' ? $reReg->dpp_verified_at : $reReg->uniform_verified_at;
        $paymentTitle = $kind === 'dpp'
            ? 'Pembayaran Dana Pengembangan Pendidikan (DPP)'
            : 'Pembayaran Seragam & Perlengkapan Murid';
        $schoolName = $applicant->wave?->school?->name ?? 'SMP Laboratorium Universitas Negeri Malang';

        $pdf = Pdf::loadView('ppdb.digital-payment-receipt', [
            'schoolName' => $schoolName,
            'applicant' => $applicant,
            'receiptNo' => $receiptNo ?: ('KW-'.strtoupper($kind)),
            'paymentTitle' => $paymentTitle,
            'kind' => $kind,
            'amount' => $amount,
            'verifiedAt' => $verifiedAt?->translatedFormat('d F Y H:i') ?? now()->translatedFormat('d F Y H:i'),
        ]);

        return $pdf->stream("kwitansi-{$kind}-{$applicant->registration_no}.pdf");
    }

    /**
     * Build a dependency-free XLSX workbook for operational exports.
     * CSV remains the default streamed format; XLSX is opt-in for Excel users.
     */
    private function xlsxDownload(array $headers, array $rows, string $filename): Response
    {
        $tempPath = tempnam(sys_get_temp_dir(), 'spmb-xlsx-');
        if ($tempPath === false) {
            throw new HttpException(500, 'Gagal menyiapkan file Excel.');
        }

        $zip = new \ZipArchive;
        if ($zip->open($tempPath, \ZipArchive::OVERWRITE) !== true) {
            @unlink($tempPath);
            throw new HttpException(500, 'Gagal membuat file Excel.');
        }

        $escape = static fn (mixed $value): string => htmlspecialchars((string) ($value ?? ''), ENT_XML1 | ENT_COMPAT, 'UTF-8');
        $sheetRows = [$headers, ...$rows];
        $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        foreach ($sheetRows as $rowIndex => $row) {
            $sheetXml .= '<row r="'.($rowIndex + 1).'">';
            foreach ($row as $columnIndex => $value) {
                $column = '';
                $number = $columnIndex + 1;
                while ($number > 0) {
                    $remainder = ($number - 1) % 26;
                    $column = chr(65 + $remainder).$column;
                    $number = intdiv($number - 1, 26);
                }
                $sheetXml .= '<c r="'.$column.($rowIndex + 1).'" t="inlineStr"><is><t>'.$escape($value).'</t></is></c>';
            }
            $sheetXml .= '</row>';
        }
        $sheetXml .= '</sheetData></worksheet>';

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SPMB" sheetId="1" r:id="rId1"/></sheets></workbook>');
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
        $zip->close();

        return response()->download($tempPath, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ])->deleteFileAfterSend(true);
    }
}
