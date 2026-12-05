<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class AttendanceScanLog extends Model
{
    use HasUuids;

    protected $table = 'attendance_scan_logs';

    protected $fillable = [
        'school_id', 'qr_session_id', 'source', 'person_name',
        'person_identifier', 'role_label', 'scanned_at', 'late_minutes', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['scanned_at' => 'datetime', 'late_minutes' => 'integer'];
    }
}
