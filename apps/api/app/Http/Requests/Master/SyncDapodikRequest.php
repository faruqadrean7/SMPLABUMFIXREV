<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;
use App\Services\Master\DapodikReconciliationService;
use Illuminate\Validation\Rule;

class SyncDapodikRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'import_id' => ['nullable', 'uuid', 'exists:dapodik_imports,id'],
            'fields' => ['required', 'array', 'min:1'],
            'fields.*' => ['required', 'string', Rule::in(DapodikReconciliationService::SYNCABLE_FIELDS)],
            'reason' => ['required', 'string', 'min:3', 'max:300'],
        ];
    }

    public function messages(): array
    {
        return [
            'fields.required' => 'Pilih minimal satu kolom untuk disinkronkan dari Dapodik',
            'fields.*.in' => 'Kolom sinkronisasi tidak valid',
            'reason.required' => 'Alasan sinkronisasi wajib diisi untuk audit',
        ];
    }
}
