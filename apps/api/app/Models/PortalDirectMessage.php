<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PortalDirectMessage extends Model
{
    use HasUuids;

    protected $fillable = ['thread_id', 'sender_user_id', 'sender_role', 'body'];

    public function thread(): BelongsTo
    {
        return $this->belongsTo(PortalDirectThread::class, 'thread_id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_user_id');
    }
}
