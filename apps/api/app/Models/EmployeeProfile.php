<?php

namespace App\Models;

use App\Traits\Auditable;
use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class EmployeeProfile extends Model
{
    use Auditable, HasFactory, HasNikBlindIndex, HasUuids, SoftDeletes;

    protected $fillable = [
        'school_id',
        'teacher_id',
        'staff_id',
        'employee_category',
        'full_name',
        'ktp_name',
        'gender',
        'birth_place',
        'birth_date',
        'religion',
        'mother_name',
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
        'marital_status',
        'children_count',
        'spouse_name',
        'spouse_nip',
        'spouse_occupation',
        'spouse_nik_enc',
        'spouse_birth_info',
        'spouse_phone',
        'ktp_address',
        'ktp_rt_rw',
        'ktp_dusun',
        'ktp_village',
        'ktp_district',
        'ktp_city',
        'ktp_province',
        'ktp_postal_code',
        'domicile_address',
        'domicile_rt_rw',
        'domicile_dusun',
        'domicile_village',
        'domicile_district',
        'domicile_city',
        'domicile_province',
        'domicile_postal_code',
        'phone',
        'home_phone',
        'email',
        'bank_name',
        'bank_account_holder',
        'bank_account_no_enc',
        'work_location',
        'tax_name',
        'npwp_enc',
        'bpjs_kesehatan_enc',
        'bpjs_ketenagakerjaan_enc',
        'height_cm',
        'weight_kg',
        'nip',
        'niy_nigk',
        'nuptk',
        'nrg',
        'rank_grade',
        'rank_sk_number',
        'rank_sk_date',
        'rank_issuer',
        'rank_signer',
        'status_dapodik',
        'status_upt',
        'latest_education',
        'job_title',
        'tmt_entry',
        'is_certified',
        'has_principal_license',
        'nukks_number',
        'lab_skill',
        'abk_skill',
        'braille_skill',
        'sign_language_skill',
        'additional_duties',
        'document_links',
        'is_active',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
        'spouse_nik_enc',
        'bank_account_no_enc',
        'npwp_enc',
        'bpjs_kesehatan_enc',
        'bpjs_ketenagakerjaan_enc',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'rank_sk_date' => 'date',
            'tmt_entry' => 'date',
            'children_count' => 'integer',
            'height_cm' => 'integer',
            'weight_kg' => 'integer',
            'is_certified' => 'boolean',
            'has_principal_license' => 'boolean',
            'is_active' => 'boolean',
            'additional_duties' => 'array',
            'document_links' => 'array',
            'nik_enc' => 'encrypted',
            'kk_number_enc' => 'encrypted',
            'spouse_nik_enc' => 'encrypted',
            'bank_account_no_enc' => 'encrypted',
            'npwp_enc' => 'encrypted',
            'bpjs_kesehatan_enc' => 'encrypted',
            'bpjs_ketenagakerjaan_enc' => 'encrypted',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class);
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class);
    }

    public function educations(): HasMany
    {
        return $this->hasMany(EmployeeEducation::class)->orderBy('sort_order');
    }

    public function careerHistories(): HasMany
    {
        return $this->hasMany(EmployeeCareerHistory::class)->orderBy('tier_order');
    }

    public function certifications(): HasMany
    {
        return $this->hasMany(EmployeeCertification::class)->orderBy('valid_from', 'desc');
    }

    public function familyMembers(): HasMany
    {
        return $this->hasMany(EmployeeFamilyMember::class)->orderBy('child_order');
    }
}
