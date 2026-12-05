<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SarprasProcurement extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'sarpras_procurements';

    protected $fillable = [
        'school_id', 'request_no', 'item_name', 'category',
        'quantity', 'estimated_cost', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'estimated_cost' => 'decimal:2'];
    }
}
