<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HumasActivityDoc extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'humas_activity_docs';

    protected $fillable = [
        'school_id',
        'activity_name',
        'category',
        'activity_date',
        'location',
        'summary',
        'media_url',
        'status',
        'created_by',
    ];

    protected $casts = [
        'activity_date' => 'date:Y-m-d',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
