<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PPDBWave extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'ppdb_waves';

    protected $fillable = [
        'school_id',
        'name',
        'open_at',
        'close_at',
        'result_publish_at',
        'status',
        'stage_options',
    ];

    protected function casts(): array
    {
        return [
            'open_at' => 'datetime',
            'close_at' => 'datetime',
            'result_publish_at' => 'datetime',
            'stage_options' => 'array',
        ];
    }

    /**
     * Daftar tahapan di dalam gelombang (default Tahap 1, Tahap 2, Tahap 3).
     *
     * @return list<string>
     */
    public function resolvedStageOptions(): array
    {
        $options = is_array($this->stage_options) ? $this->stage_options : [];
        $cleaned = array_values(array_filter(array_map(
            static fn ($item): string => trim((string) $item),
            $options
        ), static fn (string $item): bool => $item !== ''));

        return $cleaned !== [] ? $cleaned : ['Tahap 1', 'Tahap 2', 'Tahap 3'];
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class, 'school_id');
    }

    public function tracks(): HasMany
    {
        return $this->hasMany(PPDBTrack::class, 'wave_id');
    }

    public function applicants(): HasMany
    {
        return $this->hasMany(Applicant::class, 'wave_id');
    }
}
