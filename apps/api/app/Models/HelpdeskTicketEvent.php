<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HelpdeskTicketEvent extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $table = 'helpdesk_ticket_events';

    protected $fillable = [
        'ticket_id',
        'action',
        'actor_id',
        'from_unit',
        'to_unit',
        'note',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(HelpdeskTicket::class, 'ticket_id');
    }
}
