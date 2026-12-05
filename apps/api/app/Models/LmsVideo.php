<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class LmsVideo extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'lms_videos';

    protected $fillable = [
        'school_id',
        'title',
        'subject_name',
        'grade_level',
        'video_url',
        'duration_minutes',
        'description',
        'status',
        'created_by',
    ];

    protected $casts = [
        'duration_minutes' => 'integer',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
