<?php

namespace App\Http\Requests\Program;

use Illuminate\Foundation\Http\FormRequest;

class StoreTahfidzRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'student_id' => ['required', 'uuid', 'exists:students,id'],
            'semester_id' => ['nullable', 'uuid', 'exists:semesters,id'],
            'juz_number' => ['required', 'integer', 'min:1', 'max:30'],
            'surah_number' => ['nullable', 'integer', 'min:1', 'max:114'],
            'surah_name' => ['required', 'string', 'max:120'],
            'ayah_range' => ['nullable', 'string', 'max:50'],
            'assessment_type' => ['required', 'string', 'in:setoran,murajaah,tasmi'],
            'score' => ['required', 'numeric', 'min:0', 'max:100'],
            'progress_note' => ['nullable', 'string', 'max:2000'],
            'assessed_at' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'student_id.required' => 'Siswa wajib dipilih.',
            'student_id.exists' => 'Data siswa tidak ditemukan.',
            'juz_number.required' => 'Nomor Juz wajib diisi (1–30).',
            'surah_name.required' => 'Nama surah wajib diisi.',
            'assessment_type.in' => 'Jenis penilaian harus setoran, murajaah, atau tasmi.',
            'score.required' => 'Nilai surah wajib diisi.',
            'score.min' => 'Nilai minimal adalah 0.',
            'score.max' => 'Nilai maksimal adalah 100.',
        ];
    }
}
