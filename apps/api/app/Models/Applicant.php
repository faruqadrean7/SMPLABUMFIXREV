<?php

namespace App\Models;

use App\Traits\Auditable;
use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Applicant extends Model
{
    use Auditable, HasFactory, HasNikBlindIndex, HasUuids;

    protected $fillable = [
        'wave_id',
        'wave_stage',
        'track_id',
        'user_id',
        'student_id',
        'registration_no',
        'nik_enc',
        'nik_hash',
        'full_name',
        'gender',
        'nis',
        'nisn',
        'origin_school',
        'program_choice',
        'whatsapp_number',
        'mother_name',
        'payment_proof_file_id',
        'payment_status',
        'payment_reject_reason',
        'payment_verified_at',
        'payment_verified_by',
        'account_issued_at',
        'whatsapp_sent_at',
        'login_expires_at',
        'document_deadline_at',
        'document_extension_until',
        'document_extension_count',
        'birth_date',
        'status',
        'score',
        'rank',
        'decision',
        'exam_schedule_at',
        'exam_location',
        'interview_schedule_at',
        'interview_location',
        'selection_status',
        'exam_score',
        'interview_score',
        'program_test_score',
        'final_selection_score',
        'scored_at',
        'scored_by',
        'selection_notes',
        're_registration_deadline_at',
        'step_data',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'payment_verified_at' => 'datetime',
            'account_issued_at' => 'datetime',
            'whatsapp_sent_at' => 'datetime',
            'login_expires_at' => 'datetime',
            'document_deadline_at' => 'datetime',
            'document_extension_until' => 'datetime',
            'document_extension_count' => 'integer',
            'exam_schedule_at' => 'datetime',
            'interview_schedule_at' => 'datetime',
            'scored_at' => 'datetime',
            're_registration_deadline_at' => 'datetime',
            'score' => 'decimal:2',
            'exam_score' => 'decimal:2',
            'interview_score' => 'decimal:2',
            'program_test_score' => 'decimal:2',
            'final_selection_score' => 'decimal:2',
            'step_data' => 'array',
            'nik_enc' => 'encrypted',
        ];
    }

    public function wave(): BelongsTo
    {
        return $this->belongsTo(PPDBWave::class, 'wave_id');
    }

    public function track(): BelongsTo
    {
        return $this->belongsTo(PPDBTrack::class, 'track_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function convertedStudent(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function parents(): HasMany
    {
        return $this->hasMany(ApplicantParent::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ApplicantDocument::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(ApplicantStatusHistory::class);
    }

    public function reRegistration(): HasOne
    {
        return $this->hasOne(PPDBReRegistration::class);
    }

    public function paymentProofFile(): BelongsTo
    {
        return $this->belongsTo(File::class, 'payment_proof_file_id');
    }

    public function uniforms(): HasMany
    {
        return $this->hasMany(PPDBApplicantUniform::class, 'applicant_id');
    }
}
