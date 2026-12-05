<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class AttendanceParentNotification extends Model
{
    use HasUuids;

    protected $table = 'attendance_parent_notifications';

    protected $fillable = [
        'school_id', 'student_id', 'student_name', 'guardian_phone',
        'attendance_status', 'channel', 'message', 'sent_at', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['sent_at' => 'datetime'];
    }
}
