<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class UksReferral extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'uks_referrals';

    protected $fillable = [
        'school_id',
        'student_id',
        'referral_date',
        'destination_facility',
        'reason_enc',
        'accompanied_by',
        'status',
        'created_by',
    ];

    protected $casts = [
        'referral_date' => 'date:Y-m-d',
        'reason_enc' => 'encrypted',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
