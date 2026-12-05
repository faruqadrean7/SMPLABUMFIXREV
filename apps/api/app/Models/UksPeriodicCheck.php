<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class UksPeriodicCheck extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'uks_periodic_checks';

    protected $fillable = [
        'school_id',
        'student_id',
        'check_date',
        'height_cm',
        'weight_kg',
        'vision_status',
        'dental_status',
        'notes_enc',
        'examiner_name',
        'created_by',
    ];

    protected $casts = [
        'check_date' => 'date:Y-m-d',
        'notes_enc' => 'encrypted',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
