<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JournalArchive extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'journal_id',
        'primary_journal_id',
        'teacher_id',
        'schedule_id',
        'class_id',
        'session_date',
        'topic',
        'method',
        'notes',
        'valid_attendance_count',
        'journal_snapshot',
        'archived_at',
        'archive_reason',
    ];

    protected function casts(): array
    {
        return [
            'session_date' => 'date',
            'archived_at' => 'datetime',
            'journal_snapshot' => 'array',
            'valid_attendance_count' => 'integer',
        ];
    }

    public function primaryJournal(): BelongsTo
    {
        return $this->belongsTo(Journal::class, 'primary_journal_id');
    }
}
