<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class UksHealthProfile extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'uks_health_profiles';

    protected $fillable = [
        'school_id',
        'student_id',
        'blood_type',
        'height_cm',
        'weight_kg',
        'allergies_enc',
        'medical_history_enc',
        'emergency_contact',
        'created_by',
    ];

    protected $casts = [
        'allergies_enc' => 'encrypted',
        'medical_history_enc' => 'encrypted',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
