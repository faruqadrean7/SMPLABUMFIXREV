<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AttendanceEventLog extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'attendance_event_logs';

    protected $fillable = [
        'school_id', 'event_name', 'event_date', 'total_participants',
        'present_count', 'absent_count', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'date:Y-m-d',
            'total_participants' => 'integer',
            'present_count' => 'integer',
            'absent_count' => 'integer',
        ];
    }
}
