<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;

class ChangeStudentStatusRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'status' => ['required', 'in:aktif,lulus,pindah,keluar,mutasi_keluar'],
            'reason' => ['nullable', 'string', 'max:500'],
            'destination_school' => ['nullable', 'string', 'max:200'],
            'letter_number' => ['nullable', 'string', 'max:100'],
            'ijazah_number' => ['nullable', 'string', 'max:100'],
            'ijazah_date' => ['nullable', 'date'],
            'effective_date' => ['required', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Status siswa wajib ditentukan',
            'status.in' => 'Status siswa harus salah satu dari: aktif, lulus, pindah, keluar, mutasi_keluar',
            'effective_date.required' => 'Tanggal efektif perubahan status wajib diisi',
        ];
    }
}
