<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;
use Illuminate\Validation\Rule;

class UpdateStudentRequest extends BaseApiRequest
{
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'nis' => ['nullable', 'string', 'max:30', Rule::unique('students', 'nis')->whereNull('deleted_at')->ignore($id)],
            'nisn' => ['nullable', 'string', 'max:30', Rule::unique('students', 'nisn')->whereNull('deleted_at')->ignore($id)],
            'nik' => ['nullable', 'string', 'regex:/^[0-9]{16}$/'],
            'kk_number' => ['nullable', 'string', 'max:30'],
            'full_name' => ['nullable', 'string', 'max:200'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'religion' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'nationality' => ['nullable', 'string', 'max:50'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'siblings_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'living_with' => ['nullable', 'string', 'max:50'],
            'rt_rw' => ['nullable', 'string', 'max:20'],
            'village' => ['nullable', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:15'],
            'origin_school_name' => ['nullable', 'string', 'max:200'],
            'origin_school_npsn' => ['nullable', 'string', 'max:30'],
            'origin_school_address' => ['nullable', 'string'],
            'graduation_year' => ['nullable', 'integer', 'min:2010', 'max:2100'],
            'ijazah_number' => ['nullable', 'string', 'max:100'],
            'skhun_number' => ['nullable', 'string', 'max:100'],
            'previous_academic_scores' => ['nullable', 'array'],
            'photo_file_id' => ['nullable', 'string', 'exists:files,id'],
            'entry_date' => ['nullable', 'date'],
            'status' => ['nullable', 'in:aktif,lulus,pindah,keluar'],
            'status_reason' => ['nullable', 'string'],
            'status_effective_date' => ['nullable', 'date'],
            'program_type' => ['nullable', 'in:reguler,tahfidz,icp,inklusi'],
        ];
    }

    public function messages(): array
    {
        return [
            'nis.unique' => 'NIS sudah terdaftar di sistem',
            'nisn.unique' => 'NISN sudah terdaftar di sistem',
            'nik.regex' => 'NIK harus berupa 16 digit angka',
            'gender.in' => 'Pilihan jenis kelamin harus L (Laki-laki) atau P (Perempuan)',
            'birth_date.before' => 'Tanggal lahir harus sebelum hari ini',
            'status.in' => 'Status siswa harus salah satu dari: aktif, lulus, pindah, keluar',
        ];
    }
}
