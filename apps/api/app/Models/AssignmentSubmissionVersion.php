<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssignmentSubmissionVersion extends Model
{
    use HasUuids;

    protected $fillable = [
        'submission_id',
        'assignment_id',
        'student_id',
        'version',
        'receipt_code',
        'method',
        'summary',
        'file_id',
        'text_answer',
        'drive_link',
        'payload',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'payload' => 'array',
            'submitted_at' => 'datetime',
        ];
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(AssignmentSubmission::class, 'submission_id');
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }
}
