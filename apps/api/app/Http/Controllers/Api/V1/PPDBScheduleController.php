<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PPDBScheduleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PPDBScheduleController extends Controller
{
    public function __construct(
        protected PPDBScheduleService $service
    ) {}

    /**
     * GET /api/v1/public/ppdb/schedule
     * Jadwal PPDB untuk landing page publik & dashboard calon siswa.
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
            'registration_start' => ['nullable', 'date'],
            'registration_end' => ['nullable', 'date', 'after_or_equal:registration_start'],
            'exam_date' => ['nullable', 'date'],
            'exam_time' => ['nullable', 'date_format:H:i'],
            'exam_location' => ['nullable', 'string', 'max:200'],
            'interview_date' => ['nullable', 'date', 'after_or_equal:exam_date'],
            'interview_time' => ['nullable', 'date_format:H:i'],
            'interview_location' => ['nullable', 'string', 'max:200'],
            'announcement_date' => ['nullable', 'date'],
            're_registration_start' => ['nullable', 'date', 'after_or_equal:announcement_date'],
            're_registration_end' => ['nullable', 'date', 'after_or_equal:re_registration_start'],
            'registration_fee_note' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'is_published' => ['nullable', 'boolean'],
        ], [
            'registration_end.after_or_equal' => 'Tanggal tutup pendaftaran tidak boleh sebelum tanggal buka.',
            'interview_date.after_or_equal' => 'Tanggal wawancara tidak boleh sebelum tanggal ujian.',
            're_registration_start.after_or_equal' => 'Daftar ulang tidak boleh dibuka sebelum tanggal pengumuman.',
            're_registration_end.after_or_equal' => 'Daftar ulang tidak boleh ditutup sebelum tanggal dibuka.',
            'exam_time.date_format' => 'Format jam ujian harus HH:MM (contoh 08:00).',
            'interview_time.date_format' => 'Format jam wawancara harus HH:MM (contoh 09:00).',
        ]);

        $data = $this->service->update($validated, $request->user(), $request);

        return response()->json([
            'message' => 'Jadwal PPDB berhasil disimpan. Perubahan langsung tampil di halaman publik PPDB.',
            'data' => $data,
        ]);
    }
}
