<?php

namespace App\Models;

use App\Traits\Auditable;
use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Student extends Model
{
    use Auditable, HasFactory, HasNikBlindIndex, HasUuids, SoftDeletes;

    protected $fillable = [
        'school_id',
        'user_id',
        'nis',
        'nisn',
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
        'akta_reg_no',
        'full_name',
        'nickname',
        'gender',
        'birth_place',
        'birth_date',
        'religion',
        'special_needs',
        'address',
        'phone',
        'whatsapp_number',
        'email',
        'nationality',
        'child_order',
        'siblings_count',
        'siblings_step_count',
        'siblings_foster_count',
        'blood_type',
        'orphan_status',
        'home_language',
        'living_with',
        'distance_km',
        'travel_time_minutes',
        'transportation_mode',
        'medical_history',
        'physical_disability',
        'height_cm',
        'weight_kg',
        'head_circumference_cm',
        'paud_formal',
        'paud_nonformal',
        'paud_school_name',
        'rt_rw',
        'dusun',
        'village',
        'district',
        'city',
        'province',
        'postal_code',
        'latitude',
        'longitude',
        'domicile_same_as_ktp',
        'ktp_address',
        'ktp_rt_rw',
        'ktp_dusun',
        'ktp_village',
        'ktp_district',
        'ktp_city',
        'ktp_province',
        'ktp_postal_code',
        'ktp_latitude',
        'ktp_longitude',
        'origin_school_name',
        'origin_school_npsn',
        'origin_school_address',
        'sd_district',
        'sd_city',
        'sd_province',
        'sd_study_duration_years',
        'transfer_from_school',
        'transfer_from_npsn',
        'transfer_from_district',
        'transfer_from_city',
        'transfer_from_province',
        'transfer_from_grade',
        'transfer_letter_number',
        'transfer_letter_date',
        'transfer_date',
        'transfer_reason',
        'admission_type',
        'admission_grade_level',
        'acceptance_decree_no',
        'hobby',
        'aspiration',
        'arts_interest',
        'sports_interest',
        'organization_interest',
        'important_notes',
        'graduation_year',
        'ijazah_number',
        'ijazah_date',
        'skhun_number',
        'previous_academic_scores',
        'ppdb_applicant_id',
        'ppdb_registration_no',
        'photo_file_id',
        'status',
        'program_type',
        'entry_date',
        'graduated_at',
        'graduation_destination',
        'mutation_destination',
        'mutation_letter_no',
        'mutation_reason',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'entry_date' => 'date',
            'graduated_at' => 'date',
            'ijazah_date' => 'date',
            'transfer_letter_date' => 'date',
            'transfer_date' => 'date',
            'child_order' => 'integer',
            'siblings_count' => 'integer',
            'siblings_step_count' => 'integer',
            'siblings_foster_count' => 'integer',
            'distance_km' => 'decimal:2',
            'travel_time_minutes' => 'integer',
            'height_cm' => 'integer',
            'weight_kg' => 'integer',
            'head_circumference_cm' => 'integer',
            'paud_formal' => 'boolean',
            'paud_nonformal' => 'boolean',
            'sd_study_duration_years' => 'integer',
            'graduation_year' => 'integer',
            'domicile_same_as_ktp' => 'boolean',
            'previous_academic_scores' => 'array',
            'nik_enc' => 'encrypted', // Enkripsi at-rest otomatis via Laravel crypt
            'kk_number_enc' => 'encrypted',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function photoFile(): BelongsTo
    {
        return $this->belongsTo(File::class, 'photo_file_id');
    }

    public function ppdbApplicant(): BelongsTo
    {
        return $this->belongsTo(Applicant::class, 'ppdb_applicant_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(StudentDocument::class, 'student_id');
    }

    public function sourceSnapshots(): HasMany
    {
        return $this->hasMany(StudentSourceSnapshot::class, 'student_id');
    }

    public function guardians(): BelongsToMany
    {
        return $this->belongsToMany(Guardian::class, 'student_guardians', 'student_id', 'guardian_id')
            ->withPivot(['relationship', 'is_primary'])
            ->withTimestamps();
    }

    public function classes(): BelongsToMany
    {
        return $this->belongsToMany(SchoolClass::class, 'class_students', 'student_id', 'class_id')
            ->withPivot(['joined_at', 'left_at'])
            ->withTimestamps();
    }

    /**
     * Relasi kelas aktif siswa (hanya penempatan dengan left_at IS NULL).
     */
    public function activeClasses(): BelongsToMany
    {
        return $this->belongsToMany(SchoolClass::class, 'class_students', 'student_id', 'class_id')
            ->withPivot(['joined_at', 'left_at'])
            ->wherePivotNull('left_at')
            ->withTimestamps();
    }

    public function programProfile(): HasOne
    {
        return $this->hasOne(StudentProgramProfile::class);
    }

    public function tahfidzRecords(): HasMany
    {
        return $this->hasMany(TahfidzRecord::class, 'student_id');
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(StudentStatusHistory::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class);
    }

    public function characterNotes(): HasMany
    {
        return $this->hasMany(CharacterNote::class);
    }

    public function progressReports(): HasMany
    {
        return $this->hasMany(ProgressReport::class);
    }

    public function reportCards(): HasMany
    {
        return $this->hasMany(ReportCard::class);
    }

    public function studentPoints(): HasMany
    {
        return $this->hasMany(StudentPoint::class);
    }

    public function counselingCases(): HasMany
    {
        return $this->hasMany(CounselingCase::class);
    }

    public function earlyWarnings(): HasMany
    {
        return $this->hasMany(EarlyWarning::class);
    }

    public function alumni(): HasOne
    {
        return $this->hasOne(Alumni::class);
    }

    public function getNameAttribute(): string
    {
        return $this->full_name ?? '';
    }
}
