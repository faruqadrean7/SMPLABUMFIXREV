<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AttendanceQrSession extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'attendance_qr_sessions';

    protected $fillable = [
        'school_id', 'session_code', 'title', 'target_role',
        'valid_date', 'expires_at', 'is_active', 'created_by',
    ];

    protected function casts(): array
    {
        return ['valid_date' => 'date:Y-m-d', 'expires_at' => 'datetime', 'is_active' => 'boolean'];
    }
}
