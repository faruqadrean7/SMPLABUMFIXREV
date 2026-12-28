<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class HelpdeskTicket extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'helpdesk_tickets';

    protected $fillable = [
        'school_id',
        'unit_code',
        'ticket_no',
        'source_type',
        'source_id',
        'requester_id',
        'assignee_id',
        'subject',
        'description',
        'priority',
        'status',
        'is_sensitive',
        'due_at',
        'resolved_at',
        'resolution_note',
    ];

    protected function casts(): array
    {
        return [
            'is_sensitive' => 'boolean',
            'due_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(HelpdeskTicketEvent::class, 'ticket_id')->orderBy('created_at');
    }
}
