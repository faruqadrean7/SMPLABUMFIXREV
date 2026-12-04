<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DapodikImport extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'school_id',
        'academic_year_id',
        'uploaded_by',
        'source_filename',
        'downloaded_at',
        'total_rows',
        'matched_rows',
        'discrepancy_rows',
        'unmatched_rows',
        'summary',
    ];

    protected function casts(): array
    {
        return [
            'downloaded_at' => 'datetime',
            'total_rows' => 'integer',
            'matched_rows' => 'integer',
            'discrepancy_rows' => 'integer',
            'unmatched_rows' => 'integer',
            'summary' => 'array',
        ];
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function records(): HasMany
    {
        return $this->hasMany(DapodikRecord::class, 'import_id');
    }
}
