<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HumasSocialPost extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'humas_social_posts';

    protected $fillable = [
        'school_id',
        'platform',
        'title',
        'caption',
        'post_url',
        'scheduled_date',
        'status',
        'created_by',
    ];

    protected $casts = [
        'scheduled_date' => 'date:Y-m-d',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
