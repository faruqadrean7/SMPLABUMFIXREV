<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HumasParentBroadcast extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'humas_parent_broadcasts';

    protected $fillable = [
        'school_id',
        'title',
        'channel',
        'target_audience',
        'message_body',
        'sent_date',
        'status',
        'created_by',
    ];

    protected $casts = [
        'sent_date' => 'date:Y-m-d',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
