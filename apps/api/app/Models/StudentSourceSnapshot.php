<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentSourceSnapshot extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'school_id',
        'student_id',
        'source_type',
        'source_sheet',
        'source_row_number',
        'column_count',
        'header_hash',
        'row_hash',
        'payload_enc',
        'mapping_status',
        'warnings',
        'is_current',
    ];

    protected $hidden = ['payload_enc'];

    protected function casts(): array
    {
        return [
            'source_row_number' => 'integer',
            'column_count' => 'integer',
            'payload_enc' => 'encrypted:array',
            'warnings' => 'array',
            'is_current' => 'boolean',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }
}
