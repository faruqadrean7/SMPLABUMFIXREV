<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssignmentSubmission extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'assignment_id',
        'student_id',
        'version',
        'is_draft',
        'submission_method',
        'file_id',
        'notes',
        'text_answer',
        'draft_payload',
        'receipt_code',
        'score',
        'feedback',
        'submitted_at',
    ];

    protected $appends = ['is_late', 'status', 'submission_timing'];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'is_draft' => 'boolean',
            'draft_payload' => 'array',
            'score' => 'decimal:2',
            'submitted_at' => 'datetime',
        ];
    }

    public function getIsLateAttribute(): bool
    {
        if (! $this->submitted_at || $this->is_draft) {
            return false;
        }

        $dueAt = $this->relationLoaded('assignment') ? $this->assignment?->due_at : null;
        if (! $dueAt) {
            $dueAt = Assignment::where('id', $this->assignment_id)->value('due_at');
        }

        return $dueAt ? $this->submitted_at->isAfter($dueAt) : false;
    }

    public function getStatusAttribute(): string
    {
        if ($this->is_draft) {
            return 'draf';
        }

        return $this->score !== null ? 'dinilai' : 'menunggu_penilaian';
    }

    public function getSubmissionTimingAttribute(): string
    {
        return $this->getIsLateAttribute() ? 'terlambat' : 'tepat_waktu';
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(AssignmentSubmissionVersion::class, 'submission_id')->orderBy('version');
    }
}
