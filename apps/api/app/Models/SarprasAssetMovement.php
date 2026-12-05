<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SarprasAssetMovement extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'sarpras_asset_movements';

    protected $fillable = [
        'school_id', 'asset_code', 'asset_name', 'from_location',
        'to_location', 'moved_date', 'pic_name', 'created_by',
    ];

    protected function casts(): array
    {
        return ['moved_date' => 'date:Y-m-d'];
    }
}
