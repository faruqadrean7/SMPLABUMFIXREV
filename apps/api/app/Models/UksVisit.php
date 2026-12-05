<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class UksVisit extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'uks_visits';

    protected $fillable = [
        'school_id',
        'student_id',
        'visit_date',
        'visit_type',
        'complaint_enc',
        'treatment_enc',
        'medicine_given',
        'officer_name',
        'status',
        'created_by',
    ];

    protected $casts = [
        'visit_date' => 'date:Y-m-d',
        'complaint_enc' => 'encrypted',
        'treatment_enc' => 'encrypted',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
