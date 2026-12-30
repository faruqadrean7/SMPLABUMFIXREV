<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PPDBScheduleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PPDBScheduleController extends Controller
{
    public function __construct(
        protected PPDBScheduleService $service
    ) {}

    /**
     * GET /api/v1/public/ppdb/schedule
     * Jadwal & kuota SPMB untuk landing page publik & dashboard calon siswa.
     */
    public function publicShow(): JsonResponse
    {
        return response()->json(['data' => $this->service->get()]);
    }

    /**
     * GET /api/v1/ppdb/schedule
     */
    public function show(): JsonResponse
    {
        return response()->json(['data' => $this->service->get()]);
    }

    /**
     * PUT /api/v1/ppdb/schedule
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'academic_year' => ['nullable', 'string', 'max:20'],
            'wave_name' => ['nullable', 'string', 'max:150'],
            'registration_start' => ['nullable', 'date'],
            'registration_end' => [
                'nullable',
                'date',
                Rule::when($request->filled('registration_start'), ['after_or_equal:registration_start']),
            ],
            'verification_start' => ['nullable', 'date'],
            'verification_end' => [
                'nullable',
                'date',
                Rule::when($request->filled('verification_start'), ['after_or_equal:verification_start']),
            ],
            'exam_date' => ['nullable', 'date'],
            'exam_time' => ['nullable', 'date_format:H:i'],
            'exam_location' => ['nullable', 'string', 'max:200'],
            'interview_date' => [
                'nullable',
                'date',
                Rule::when($request->filled('exam_date'), ['after_or_equal:exam_date']),
            ],
            'interview_time' => ['nullable', 'date_format:H:i'],
            'interview_location' => ['nullable', 'string', 'max:200'],
            'announcement_date' => ['nullable', 'date'],
            're_registration_start' => [
                'nullable',
                'date',
                Rule::when($request->filled('announcement_date'), ['after_or_equal:announcement_date']),
            ],
            're_registration_end' => [
                'nullable',
                'date',
                Rule::when($request->filled('re_registration_start'), ['after_or_equal:re_registration_start']),
            ],
            'total_quota' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'offline_filled_quota' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'payment_bank_name' => ['nullable', 'string', 'max:120'],
            'payment_va_number' => ['nullable', 'string', 'max:60'],
            'payment_account_name' => ['nullable', 'string', 'max:120'],
            'registration_fee_note' => ['nullable', 'string', 'max:255'],
            'dpp_va_portal_url' => ['nullable', 'url', 'max:500'],
            'dpp_fee_note' => ['nullable', 'string', 'max:255'],
            'uniform_bank_name' => ['nullable', 'string', 'max:120'],
            'uniform_account_number' => ['nullable', 'string', 'max:60'],
            'uniform_account_name' => ['nullable', 'string', 'max:120'],
            'uniform_fee_note' => ['nullable', 'string', 'max:255'],
            'uniform_enabled' => ['nullable', 'boolean'],
            'operational_hours_enabled' => ['nullable', 'boolean'],
            'operational_weekday_start' => ['nullable', 'date_format:H:i'],
            'operational_weekday_end' => [
                'nullable',
                'date_format:H:i',
                Rule::when($request->filled('operational_weekday_start'), ['after:operational_weekday_start']),
            ],
            'operational_saturday_enabled' => ['nullable', 'boolean'],
            'operational_saturday_start' => ['nullable', 'date_format:H:i'],
            'operational_saturday_end' => [
                'nullable',
                'date_format:H:i',
                Rule::when($request->filled('operational_saturday_start'), ['after:operational_saturday_start']),
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
            'is_published' => ['nullable', 'boolean'],
            'flow_title' => ['nullable', 'string', 'max:150'],
            'flow_subtitle' => ['nullable', 'string', 'max:400'],
            'flow_steps' => ['nullable', 'array', 'max:12'],
            'flow_steps.*.step' => ['nullable', 'string', 'max:10'],
            'flow_steps.*.icon' => ['nullable', 'string', 'max:40'],
            'flow_steps.*.title' => ['required', 'string', 'max:100'],
            'flow_steps.*.desc' => ['nullable', 'string', 'max:400'],
            'track_cards' => ['nullable', 'array', 'max:12'],
            'track_cards.*.code' => ['nullable', 'string', 'max:40'],
            'track_cards.*.title' => ['required', 'string', 'max:120'],
            'track_cards.*.quota_label' => ['nullable', 'string', 'max:80'],
            'track_cards.*.description' => ['nullable', 'string', 'max:500'],
            'track_cards.*.highlights' => ['nullable', 'array', 'max:10'],
            'track_cards.*.highlights.*' => ['nullable', 'string', 'max:200'],
            'track_cards.*.image_url' => ['nullable', 'string', 'max:500', 'regex:/^(\/|https?:\/\/)/i'],
            'track_cards.*.accent' => ['nullable', 'string', 'in:navy,gold,green,purple,teal'],
            'track_cards.*.cta_label' => ['nullable', 'string', 'max:60'],
            'program_quotas' => ['nullable', 'array', 'max:10'],
            'program_quotas.*.code' => ['required', 'string', 'in:reguler,tahfidz,icp,inklusi'],
            'program_quotas.*.rombel_count' => ['nullable', 'integer', 'min:0', 'max:100'],
            'program_quotas.*.student_quota' => ['nullable', 'integer', 'min:0', 'max:5000'],
            'program_quotas.*.offline_filled_quota' => ['nullable', 'integer', 'min:0', 'max:5000'],
        ], [
            'registration_end.after_or_equal' => 'Tanggal tutup pendaftaran tidak boleh sebelum tanggal buka.',
            'verification_end.after_or_equal' => 'Tanggal selesai verifikasi berkas tidak boleh sebelum tanggal mulai.',
            'interview_date.after_or_equal' => 'Tanggal wawancara tidak boleh sebelum tanggal ujian.',
            're_registration_start.after_or_equal' => 'Daftar ulang tidak boleh dibuka sebelum tanggal pengumuman.',
            're_registration_end.after_or_equal' => 'Daftar ulang tidak boleh ditutup sebelum tanggal dibuka.',
            'exam_time.date_format' => 'Format jam ujian harus HH:MM (contoh 08:00).',
            'interview_time.date_format' => 'Format jam wawancara harus HH:MM (contoh 09:00).',
            'operational_weekday_start.date_format' => 'Format jam buka Senin–Jumat harus HH:MM (contoh 07:00).',
            'operational_weekday_end.date_format' => 'Format jam tutup Senin–Jumat harus HH:MM (contoh 15:30).',
            'operational_weekday_end.after' => 'Jam tutup Senin–Jumat harus setelah jam buka.',
            'operational_saturday_start.date_format' => 'Format jam buka Sabtu harus HH:MM (contoh 07:30).',
            'operational_saturday_end.date_format' => 'Format jam tutup Sabtu harus HH:MM (contoh 12:00).',
            'operational_saturday_end.after' => 'Jam tutup Sabtu harus setelah jam buka.',
            'total_quota.integer' => 'Total kuota harus berupa angka bulat.',
            'total_quota.min' => 'Total kuota tidak boleh bernilai negatif.',
            'offline_filled_quota.integer' => 'Penyesuaian kuota terisi harus berupa angka bulat.',
            'offline_filled_quota.min' => 'Penyesuaian kuota terisi tidak boleh bernilai negatif.',
            'flow_steps.*.title.required' => 'Judul setiap langkah alur pendaftaran wajib diisi.',
            'track_cards.*.title.required' => 'Nama setiap jalur pendaftaran wajib diisi.',
            'track_cards.*.image_url.regex' => 'URL gambar jalur harus diawali "/" atau http(s)://.',
            'program_quotas.*.rombel_count.integer' => 'Jumlah kelas rombel harus berupa angka bulat.',
            'program_quotas.*.student_quota.integer' => 'Jumlah kuota murid per program harus berupa angka bulat.',
        ]);

        $data = $this->service->update($validated, $request->user(), $request);

        return response()->json([
            'message' => 'Timeline & kuota SPMB berhasil disimpan. Perubahan langsung tampil di halaman publik SPMB.',
            'data' => $data,
        ]);
    }
}
