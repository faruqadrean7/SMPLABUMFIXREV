<?php

namespace App\Http\Requests\Hum;

use App\Models\Alumni;
use Illuminate\Foundation\Http\FormRequest;

class ListAlumniRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'graduation_year' => ['nullable', 'integer'],
            'current_status' => ['nullable', 'string', 'in:'.implode(',', Alumni::SMP_CURRENT_STATUSES)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
