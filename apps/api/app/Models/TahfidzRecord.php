<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class TahfidzRecord extends Model
{
    use HasFactory, HasUuids, SoftDeletes;

    protected $table = 'tahfidz_records';

    protected $fillable = [
        'school_id',
        'student_id',
        'semester_id',
        'graded_by',
        'juz_number',
        'surah_number',
        'surah_name',
        'ayah_range',
        'assessment_type',
        'score',
        'predicate',
        'progress_note',
        'assessed_at',
    ];

    protected function casts(): array
    {
        return [
            'juz_number' => 'integer',
            'surah_number' => 'integer',
            'score' => 'float',
            'assessed_at' => 'date:Y-m-d',
        ];
    }

    /**
     * Klasifikasi predikat resmi Tahfidz Al-Qur'an berdasarkan skor 0–100.
     */
    public static function resolvePredicate(float $score): string
    {
        return match (true) {
            $score >= 90.0 => 'Mumtaz',
            $score >= 80.0 => 'Jayyid Jiddan',
            $score >= 75.0 => 'Jayyid',
            default => 'Perlu Pendampingan',
        };
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function semester(): BelongsTo
    {
        return $this->belongsTo(Semester::class, 'semester_id');
    }

    public function grader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'graded_by');
    }
}
