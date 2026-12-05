<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SarprasRoom extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'sarpras_rooms';

    protected $fillable = [
        'school_id', 'code', 'name', 'room_type', 'building_name',
        'capacity', 'condition', 'pic_name', 'created_by',
    ];

    protected function casts(): array
    {
        return ['capacity' => 'integer'];
    }
}
