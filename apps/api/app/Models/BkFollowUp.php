<?php

namespace App\Models;

use App\Casts\SafeEncryptedCast;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class BkFollowUp extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'bk_follow_ups';

    protected $fillable = [
        'school_id', 'student_id', 'evaluation_topic', 'progress_summary_enc',
        'recommendation', 'follow_up_date', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'evaluation_topic' => SafeEncryptedCast::class,
            'progress_summary_enc' => 'encrypted',
            'recommendation' => SafeEncryptedCast::class,
            'follow_up_date' => 'date:Y-m-d',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
