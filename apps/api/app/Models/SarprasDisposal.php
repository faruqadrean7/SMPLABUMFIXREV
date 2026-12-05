<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SarprasDisposal extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'sarpras_disposals';

    protected $fillable = [
        'school_id', 'asset_code', 'asset_name', 'action_type',
        'acquisition_value', 'book_value', 'effective_date', 'reason', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'acquisition_value' => 'decimal:2',
            'book_value' => 'decimal:2',
            'effective_date' => 'date:Y-m-d',
        ];
    }
}
