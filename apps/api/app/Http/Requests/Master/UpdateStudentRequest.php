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
            'akta_reg_no' => ['nullable', 'string', 'max:100'],
            'full_name' => ['nullable', 'string', 'max:200'],
            'nickname' => ['nullable', 'string', 'max:100'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'religion' => ['nullable', 'string', 'max:50'],
            'special_needs' => ['nullable', 'string', 'max:150'],
            'address' => ['nullable', 'string'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'nationality' => ['nullable', 'string', 'max:50'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'siblings_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'siblings_step_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'siblings_foster_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'blood_type' => ['nullable', 'string', 'max:5'],
            'orphan_status' => ['nullable', 'string', 'max:50'],
            'home_language' => ['nullable', 'string', 'max:100'],
            'living_with' => ['nullable', 'string', 'max:50'],
            'distance_km' => ['nullable', 'numeric', 'min:0', 'max:9999'],
            'travel_time_minutes' => ['nullable', 'integer', 'min:0', 'max:1440'],
            'transportation_mode' => ['nullable', 'string', 'max:80'],
            'medical_history' => ['nullable', 'string'],
            'physical_disability' => ['nullable', 'string'],
            'height_cm' => ['nullable', 'integer', 'min:30', 'max:250'],
            'weight_kg' => ['nullable', 'integer', 'min:10', 'max:250'],
            'head_circumference_cm' => ['nullable', 'integer', 'min:20', 'max:100'],
            'paud_formal' => ['nullable', 'boolean'],
            'paud_nonformal' => ['nullable', 'boolean'],
            'rt_rw' => ['nullable', 'string', 'max:20'],
            'dusun' => ['nullable', 'string', 'max:100'],
            'village' => ['nullable', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:15'],
            'ktp_address' => ['nullable', 'string'],
            'ktp_rt_rw' => ['nullable', 'string', 'max:20'],
            'ktp_dusun' => ['nullable', 'string', 'max:100'],
            'ktp_village' => ['nullable', 'string', 'max:100'],
            'ktp_district' => ['nullable', 'string', 'max:100'],
            'ktp_city' => ['nullable', 'string', 'max:100'],
            'ktp_province' => ['nullable', 'string', 'max:100'],
            'ktp_postal_code' => ['nullable', 'string', 'max:15'],
            'origin_school_name' => ['nullable', 'string', 'max:200'],
            'origin_school_npsn' => ['nullable', 'string', 'max:30'],
            'origin_school_address' => ['nullable', 'string'],
            'sd_district' => ['nullable', 'string', 'max:100'],
            'sd_city' => ['nullable', 'string', 'max:100'],
            'sd_province' => ['nullable', 'string', 'max:100'],
            'sd_study_duration_years' => ['nullable', 'integer', 'min:1', 'max:12'],
            'transfer_from_school' => ['nullable', 'string', 'max:200'],
            'transfer_from_npsn' => ['nullable', 'string', 'max:30'],
            'transfer_from_district' => ['nullable', 'string', 'max:100'],
            'transfer_from_city' => ['nullable', 'string', 'max:100'],
            'transfer_from_province' => ['nullable', 'string', 'max:100'],
            'transfer_reason' => ['nullable', 'string'],
            'admission_type' => ['nullable', 'string', 'max:30'],
            'admission_grade_level' => ['nullable', 'string', 'max:20'],
            'hobby' => ['nullable', 'string', 'max:150'],
            'aspiration' => ['nullable', 'string', 'max:150'],
            'arts_interest' => ['nullable', 'string', 'max:150'],
            'sports_interest' => ['nullable', 'string', 'max:150'],
            'organization_interest' => ['nullable', 'string', 'max:150'],
            'important_notes' => ['nullable', 'string'],
            'graduation_year' => ['nullable', 'integer', 'min:2010', 'max:2100'],
            'ijazah_number' => ['nullable', 'string', 'max:100'],
            'ijazah_date' => ['nullable', 'date'],
            'skhun_number' => ['nullable', 'string', 'max:100'],
            'graduation_destination' => ['nullable', 'string', 'max:200'],
            'mutation_destination' => ['nullable', 'string', 'max:200'],
            'mutation_letter_no' => ['nullable', 'string', 'max:100'],
            'mutation_reason' => ['nullable', 'string'],
            'previous_academic_scores' => ['nullable', 'array'],
            'photo_file_id' => ['nullable', 'string', 'exists:files,id'],
            'entry_date' => ['nullable', 'date'],
            'status' => ['nullable', 'in:aktif,lulus,pindah,keluar,mutasi_keluar'],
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
