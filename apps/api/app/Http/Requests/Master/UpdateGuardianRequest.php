<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;
use Illuminate\Validation\Rule;

class UpdateGuardianRequest extends BaseApiRequest
{
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'full_name' => ['nullable', 'string', 'max:200'],
            'nik' => ['nullable', 'string', 'max:30'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'education' => ['nullable', 'string', 'max:50'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'income_range' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string'],
            'work_address' => ['nullable', 'string'],
            'is_alive' => ['nullable', 'boolean'],
            'user_id' => ['nullable', 'string', 'exists:users,id', Rule::unique('guardians', 'user_id')->whereNull('deleted_at')->ignore($id)],
        ];
    }

    public function messages(): array
    {
        return [
            'user_id.unique' => 'Akun user sudah terhubung dengan data orang tua/wali lain',
        ];
    }
}
