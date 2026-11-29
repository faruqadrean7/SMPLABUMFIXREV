<?php

namespace App\Http\Requests\Program;

use Illuminate\Foundation\Http\FormRequest;

class UpsertTahfidzProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'target_juz' => ['required', 'numeric', 'min:0', 'max:30'],
            'current_juz' => ['nullable', 'numeric', 'min:0', 'max:30'],
            'current_surah' => ['nullable', 'string', 'max:120'],
            'last_tasmi_grade' => ['nullable', 'string', 'max:40'],
            'progress_summary' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
