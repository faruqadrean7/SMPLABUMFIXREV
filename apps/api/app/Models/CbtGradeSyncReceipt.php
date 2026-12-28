<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class CbtGradeSyncReceipt extends Model
{
    use HasUuids;

    protected $fillable = [
        'job_id', 'exam_id', 'school_id', 'result_version', 'idempotency_key',
        'payload_hash', 'status', 'accepted_count', 'skipped_locked_count', 'skipped_result_ids', 'receipt_code',
    ];

    protected function casts(): array
    {
        return [
            'result_version' => 'integer',
            'accepted_count' => 'integer',
            'skipped_locked_count' => 'integer',
            'skipped_result_ids' => 'array',
        ];
    }
}
