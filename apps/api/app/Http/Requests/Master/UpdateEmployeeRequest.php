<?php

namespace App\Http\Requests\Master;

class UpdateEmployeeRequest extends StoreEmployeeRequest
{
    public function rules(): array
    {
        return array_merge($this->baseEmployeeRules(), [
            'full_name' => ['sometimes', 'required', 'string', 'max:200'],
            'employee_category' => ['sometimes', 'required', 'in:guru_kepsek,ktu,tendik'],
        ]);
    }
}
