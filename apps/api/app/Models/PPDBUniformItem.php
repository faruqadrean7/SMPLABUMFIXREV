<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PPDBUniformItem extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'ppdb_uniform_items';

    protected $fillable = [
        'school_id',
        'name',
        'code',
        'category',
        'available_sizes',
        'target_gender',
        'stock_qty',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'available_sizes' => 'array',
            'stock_qty' => 'integer',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function distributions(): HasMany
    {
        return $this->hasMany(PPDBApplicantUniform::class, 'uniform_item_id');
    }
}
