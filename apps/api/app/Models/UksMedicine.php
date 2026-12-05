<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class UksMedicine extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'uks_medicines';

    protected $fillable = [
        'school_id',
        'medicine_code',
        'name',
        'category',
        'stock_qty',
        'unit',
        'expired_date',
        'status',
        'created_by',
    ];

    protected $casts = [
        'expired_date' => 'date:Y-m-d',
    ];
}
