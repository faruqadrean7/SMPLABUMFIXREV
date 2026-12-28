<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DocumentTemplateVersion extends Model
{
    use HasUuids;

    protected $table = 'document_template_versions';

    protected $fillable = [
        'template_id',
        'version_number',
        'status',
        'paper_size',
        'orientation',
        'layout_json',
        'body_template',
        'effective_from',
        'effective_until',
        'review_note',
        'created_by',
        'reviewed_by',
        'activated_by',
        'submitted_at',
        'reviewed_at',
        'activated_at',
    ];

    protected function casts(): array
    {
        return [
            'version_number' => 'integer',
            'layout_json' => 'array',
            'effective_from' => 'date',
            'effective_until' => 'date',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'activated_at' => 'datetime',
        ];
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(DocumentTemplate::class, 'template_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(DocumentTemplateApproval::class, 'template_version_id')
            ->orderByDesc('created_at');
    }
}
