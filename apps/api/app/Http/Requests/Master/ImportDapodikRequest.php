<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;

class ImportDapodikRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx', 'max:10240'],
            'academic_year_id' => ['nullable', 'uuid', 'exists:academic_years,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required' => 'Berkas ekspor Dapodik wajib diunggah',
            'file.mimes' => 'Format berkas harus CSV atau XLSX',
            'file.max' => 'Ukuran berkas maksimal 10 MB',
        ];
    }
}
