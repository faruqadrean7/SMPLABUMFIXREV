<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class LmsDiscussion extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'lms_discussions';

    protected $fillable = [
        'school_id',
        'topic',
        'subject_name',
        'audience_role',
        'message_body',
        'status',
        'created_by',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
