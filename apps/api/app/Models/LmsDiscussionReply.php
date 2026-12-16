<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class LmsDiscussionReply extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'discussion_id',
        'user_id',
        'body',
        'is_official',
        'attachment_file_id',
    ];

    protected function casts(): array
    {
        return ['is_official' => 'boolean'];
    }

    public function discussion(): BelongsTo
    {
        return $this->belongsTo(LmsDiscussion::class, 'discussion_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
