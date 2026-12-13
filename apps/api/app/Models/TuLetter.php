<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class TuLetter extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'tu_letters';

    protected $fillable = [
        'school_id',
        'direction',
        'letter_number',
        'agenda_no',
        'classification_code',
        'subject',
        'sender_or_recipient',
        'letter_date',
        'priority',
        'status',
        'disposition_to',
        'disposition_note',
        'disposition_at',
        'due_date',
        'disposition_by',
        'file_id',
        'verify_token',
        'summary',
        'attachments_count',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'letter_date' => 'date:Y-m-d',
            'due_date' => 'date:Y-m-d',
            'disposition_at' => 'datetime',
            'attachments_count' => 'integer',
        ];
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class, 'file_id');
    }

    public function dispositionByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'disposition_by');
    }
}
