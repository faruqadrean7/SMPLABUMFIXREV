<?php

namespace App\Models;

use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DapodikRecord extends Model
{
    use HasFactory, HasNikBlindIndex, HasUuids;

    protected $fillable = [
        'import_id',
        'school_id',
        'row_number',
        'nipd',
        'nisn',
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
        'full_name',
        'gender',
        'birth_place',
        'birth_date',
        'religion',
        'rombel_name',
        'raw_payload_enc',
        'matched_student_id',
        'reconcile_status',
        'diff_fields',
        'resolved_at',
        'resolved_by',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
        'kk_number_enc',
        'raw_payload_enc',
    ];

    protected function casts(): array
    {
        return [
            'row_number' => 'integer',
            'birth_date' => 'date',
            'diff_fields' => 'array',
            'resolved_at' => 'datetime',
            'nik_enc' => 'encrypted',
            'kk_number_enc' => 'encrypted',
            'raw_payload_enc' => 'encrypted:array',
        ];
    }

    public function importBatch(): BelongsTo
    {
        return $this->belongsTo(DapodikImport::class, 'import_id');
    }

    public function matchedStudent(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'matched_student_id');
    }
}
