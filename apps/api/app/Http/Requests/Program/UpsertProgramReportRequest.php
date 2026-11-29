<?php

namespace App\Http\Requests\Program;

use Illuminate\Foundation\Http\FormRequest;

class UpsertProgramReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'program_type' => ['required', 'string', 'in:tahfidz,inklusi'],
            'report_kind' => ['required', 'string', 'in:monthly,semester,special'],
            'period' => ['required', 'string', 'max:100'],
            'title' => ['nullable', 'string', 'max:200'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'evaluator' => ['nullable', 'string', 'max:150'],
            'grade' => ['nullable', 'string', 'max:20'],
            'score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'juz_achieved' => ['nullable', 'numeric', 'min:0', 'max:30'],
            'surah_range' => ['nullable', 'string', 'max:200'],
            'tajwid_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'fluency_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'domains' => ['nullable', 'array'],
            'domains.*.domain' => ['required_with:domains', 'string', 'max:100'],
            'domains.*.level' => ['nullable', 'string', 'max:100'],
            'domains.*.notes' => ['nullable', 'string', 'max:500'],
            'recommendation' => ['nullable', 'string', 'max:1000'],
            'issued_at' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'program_type.required' => 'Jenis program wajib dipilih.',
            'program_type.in' => 'Rapor program khusus hanya tersedia untuk program tahfidz atau inklusi.',
            'report_kind.required' => 'Jenis rapor wajib dipilih.',
            'report_kind.in' => 'Jenis rapor harus salah satu dari: monthly, semester, special.',
            'period.required' => 'Periode rapor wajib diisi.',
            'domains.*.domain.required_with' => 'Nama domain perkembangan wajib diisi.',
        ];
    }
}
