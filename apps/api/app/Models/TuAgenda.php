<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class TuAgenda extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'tu_agendas';

    protected $fillable = [
        'school_id',
        'title',
        'category',
        'event_date',
        'start_time',
        'end_time',
        'location',
        'pic_name',
        'status',
        'description',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'date:Y-m-d',
        ];
    }
}
