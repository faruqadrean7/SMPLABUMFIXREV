<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class LmsDiscussion extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'lms_discussions';

    protected $fillable = [
        'school_id',
        'class_id',
        'subject_id',
        'topic',
        'subject_name',
        'audience_role',
        'message_body',
        'status',
        'is_pinned',
        'is_locked',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
            'is_locked' => 'boolean',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(LmsDiscussionReply::class, 'discussion_id')->orderBy('created_at');
    }

    public function reports(): HasMany
    {
        return $this->hasMany(LmsDiscussionReport::class, 'discussion_id')->orderByDesc('created_at');
    }
}
