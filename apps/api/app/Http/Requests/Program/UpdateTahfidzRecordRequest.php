<?php

namespace App\Http\Requests\Program;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTahfidzRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'semester_id' => ['sometimes', 'nullable', 'uuid', 'exists:semesters,id'],
            'juz_number' => ['sometimes', 'required', 'integer', 'min:1', 'max:30'],
            'surah_number' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:114'],
            'surah_name' => ['sometimes', 'required', 'string', 'max:120'],
            'ayah_range' => ['sometimes', 'nullable', 'string', 'max:50'],
            'assessment_type' => ['sometimes', 'required', 'string', 'in:setoran,murajaah,tasmi'],
            'score' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100'],
            'progress_note' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'assessed_at' => ['sometimes', 'nullable', 'date'],
        ];
    }
}
