<?php

namespace App\Http\Requests\Master;

use App\Http\Requests\BaseApiRequest;

class StoreEmployeeRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return array_merge($this->baseEmployeeRules(), [
            'full_name' => ['required', 'string', 'max:200'],
            'employee_category' => ['required', 'in:guru_kepsek,ktu,tendik'],
        ]);
    }

    protected function baseEmployeeRules(): array
    {
        return [
            'ktp_name' => ['nullable', 'string', 'max:200'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'religion' => ['nullable', 'string', 'max:50'],
            'mother_name' => ['nullable', 'string', 'max:200'],
            'nik' => ['nullable', 'string', 'regex:/^[0-9]{16}$/'],
            'kk_number' => ['nullable', 'string', 'max:30'],
            'marital_status' => ['nullable', 'string', 'max:50'],
            'children_count' => ['nullable', 'integer', 'min:0', 'max:20'],
            'spouse_name' => ['nullable', 'string', 'max:200'],
            'spouse_nip' => ['nullable', 'string', 'max:50'],
            'spouse_occupation' => ['nullable', 'string', 'max:100'],
            'spouse_nik' => ['nullable', 'string', 'max:30'],
            'spouse_birth_info' => ['nullable', 'string', 'max:150'],
            'spouse_phone' => ['nullable', 'string', 'max:30'],

            // Alamat KTP
            'ktp_address' => ['nullable', 'string', 'max:500'],
            'ktp_rt_rw' => ['nullable', 'string', 'max:20'],
            'ktp_dusun' => ['nullable', 'string', 'max:100'],
            'ktp_village' => ['nullable', 'string', 'max:100'],
            'ktp_district' => ['nullable', 'string', 'max:100'],
            'ktp_city' => ['nullable', 'string', 'max:100'],
            'ktp_province' => ['nullable', 'string', 'max:100'],
            'ktp_postal_code' => ['nullable', 'string', 'max:15'],

            // Alamat Domisili
            'domicile_address' => ['nullable', 'string', 'max:500'],
            'domicile_rt_rw' => ['nullable', 'string', 'max:20'],
            'domicile_dusun' => ['nullable', 'string', 'max:100'],
            'domicile_village' => ['nullable', 'string', 'max:100'],
            'domicile_district' => ['nullable', 'string', 'max:100'],
            'domicile_city' => ['nullable', 'string', 'max:100'],
            'domicile_province' => ['nullable', 'string', 'max:100'],
            'domicile_postal_code' => ['nullable', 'string', 'max:15'],

            // Kontak, Finansial & Fisik
            'phone' => ['nullable', 'string', 'max:30'],
            'home_phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'bank_name' => ['nullable', 'string', 'max:80'],
            'bank_account_holder' => ['nullable', 'string', 'max:200'],
            'bank_account_no' => ['nullable', 'string', 'max:60'],
            'work_location' => ['nullable', 'string', 'max:150'],
            'tax_name' => ['nullable', 'string', 'max:200'],
            'npwp' => ['nullable', 'string', 'max:50'],
            'bpjs_kesehatan' => ['nullable', 'string', 'max:50'],
            'bpjs_ketenagakerjaan' => ['nullable', 'string', 'max:50'],
            'height_cm' => ['nullable', 'integer', 'min:80', 'max:250'],
            'weight_kg' => ['nullable', 'integer', 'min:20', 'max:250'],

            // Kepegawaian, Pangkat/SK & Keahlian
            'nip' => ['nullable', 'string', 'max:50'],
            'niy_nigk' => ['nullable', 'string', 'max:50'],
            'nuptk' => ['nullable', 'string', 'max:50'],
            'nrg' => ['nullable', 'string', 'max:50'],
            'rank_grade' => ['nullable', 'string', 'max:100'],
            'rank_sk_number' => ['nullable', 'string', 'max:100'],
            'rank_sk_date' => ['nullable', 'date'],
            'rank_issuer' => ['nullable', 'string', 'max:150'],
            'rank_signer' => ['nullable', 'string', 'max:150'],
            'status_dapodik' => ['nullable', 'string', 'max:80'],
            'status_upt' => ['nullable', 'string', 'max:50'],
            'latest_education' => ['nullable', 'string', 'max:50'],
            'job_title' => ['nullable', 'string', 'max:150'],
            'tmt_entry' => ['nullable', 'date'],
            'is_certified' => ['nullable', 'boolean'],
            'has_principal_license' => ['nullable', 'boolean'],
            'nukks_number' => ['nullable', 'string', 'max:100'],
            'lab_skill' => ['nullable', 'string', 'max:150'],
            'abk_skill' => ['nullable', 'string', 'max:100'],
            'braille_skill' => ['nullable', 'string', 'max:50'],
            'sign_language_skill' => ['nullable', 'string', 'max:50'],
            'additional_duties' => ['nullable', 'array'],
            'additional_duties.*' => ['string', 'max:150'],
            'document_links' => ['nullable', 'array'],
            'is_active' => ['nullable', 'boolean'],

            // Form 1: Riwayat Pendidikan
            'educations' => ['nullable', 'array'],
            'educations.*.level' => ['required_with:educations', 'string', 'max:40'],
            'educations.*.institution_name' => ['required_with:educations', 'string', 'max:200'],
            'educations.*.entry_year' => ['nullable', 'string', 'max:20'],
            'educations.*.graduation_year' => ['nullable', 'string', 'max:20'],
            'educations.*.front_title' => ['nullable', 'string', 'max:50'],
            'educations.*.back_title' => ['nullable', 'string', 'max:50'],
            'educations.*.document_url' => ['nullable', 'string', 'max:500'],
            'educations.*.sort_order' => ['nullable', 'integer', 'min:0', 'max:50'],

            // Form 3: Riwayat Kepegawaian SK 5 Tingkatan
            'career_histories' => ['nullable', 'array'],
            'career_histories.*.tier_order' => ['required_with:career_histories', 'integer', 'min:1', 'max:5'],
            'career_histories.*.tier_name' => ['nullable', 'string', 'max:80'],
            'career_histories.*.sk_number' => ['nullable', 'string', 'max:120'],
            'career_histories.*.sk_date' => ['nullable', 'date'],
            'career_histories.*.issuing_institution' => ['nullable', 'string', 'max:150'],
            'career_histories.*.approving_official' => ['nullable', 'string', 'max:150'],
            'career_histories.*.is_active_tier' => ['nullable', 'boolean'],
            'career_histories.*.document_url' => ['nullable', 'string', 'max:500'],

            // Form 4: Sertifikasi
            'certifications' => ['nullable', 'array'],
            'certifications.*.certification_type' => ['required_with:certifications', 'string', 'max:100'],
            'certifications.*.study_field' => ['nullable', 'string', 'max:150'],
            'certifications.*.certificate_number' => ['nullable', 'string', 'max:100'],
            'certifications.*.nrg' => ['nullable', 'string', 'max:80'],
            'certifications.*.participant_number' => ['nullable', 'string', 'max:80'],
            'certifications.*.issuing_institution' => ['nullable', 'string', 'max:150'],
            'certifications.*.valid_from' => ['nullable', 'date'],
            'certifications.*.valid_until' => ['nullable', 'date'],
            'certifications.*.qualification' => ['nullable', 'string', 'max:150'],
            'certifications.*.document_url' => ['nullable', 'string', 'max:500'],

            // Form 2 & Sheet 3: Keluarga / Anak
            'family_members' => ['nullable', 'array'],
            'family_members.*.child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'family_members.*.full_name' => ['required_with:family_members', 'string', 'max:200'],
            'family_members.*.relationship' => ['nullable', 'string', 'max:50'],
            'family_members.*.education_level' => ['nullable', 'string', 'max:80'],
            'family_members.*.nik' => ['nullable', 'string', 'max:30'],
            'family_members.*.nisn' => ['nullable', 'string', 'max:30'],
            'family_members.*.gender' => ['nullable', 'in:L,P'],
            'family_members.*.birth_place' => ['nullable', 'string', 'max:100'],
            'family_members.*.birth_date' => ['nullable', 'date'],
            'family_members.*.occupation' => ['nullable', 'string', 'max:100'],
            'family_members.*.parent_name' => ['nullable', 'string', 'max:200'],
            'family_members.*.document_url' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'full_name.required' => 'Nama lengkap pegawai wajib diisi.',
            'employee_category.required' => 'Kategori pegawai wajib dipilih.',
            'employee_category.in' => 'Kategori pegawai harus salah satu dari: guru_kepsek, ktu, atau tendik.',
            'nik.regex' => 'NIK harus berupa 16 digit angka.',
            'birth_date.before' => 'Tanggal lahir harus sebelum hari ini.',
            'email.email' => 'Format alamat email tidak valid.',
        ];
    }
}
