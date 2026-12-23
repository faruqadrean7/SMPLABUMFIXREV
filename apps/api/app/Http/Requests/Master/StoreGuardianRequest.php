<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;
use Illuminate\Validation\Rule;

class StoreGuardianRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'full_name' => ['required', 'string', 'max:200'],
            'nik' => ['nullable', 'string', 'max:30'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'education' => ['nullable', 'string', 'max:50'],
            'phone' => ['required', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'income_range' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string'],
            'work_address' => ['nullable', 'string'],
            'is_alive' => ['nullable', 'boolean'],
            'user_id' => ['nullable', 'string', 'exists:users,id', Rule::unique('guardians', 'user_id')->whereNull('deleted_at')],
            'create_user_account' => ['nullable', 'boolean'],
            'username' => ['nullable', 'string', 'max:50', Rule::unique('users', 'username')->whereNull('deleted_at')],
            'email' => ['nullable', 'email', 'max:100', Rule::unique('users', 'email')->whereNull('deleted_at')],
            'password' => [
                Rule::requiredIf(fn () => ! $this->filled('user_id') && $this->boolean('create_user_account', $this->filled('username'))),
                'nullable', 'string', 'min:8', 'max:128',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'full_name.required' => 'Nama lengkap orang tua/wali wajib diisi',
            'phone.required' => 'Nomor telepon/HP wajib diisi',
            'user_id.unique' => 'Akun user sudah terhubung dengan data orang tua/wali lain',
            'username.unique' => 'Username ini sudah digunakan akun lain',
            'email.unique' => 'Email ini sudah digunakan akun lain',
            'password.required' => 'Kata sandi wajib diisi untuk membuat akun.',
            'password.min' => 'Kata sandi minimal 8 karakter',
        ];
    }
}
