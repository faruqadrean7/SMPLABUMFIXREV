<?php

namespace AppModels;

class EmployeeSourceSnapshot extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'school_id',
        'employee_profile_id',
        'source_tab',
        'source_row_number',
        'source_checksum',
        'payload',
        'captured_at',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'encrypted:array',
            'captured_at' => 'datetime',
        ];
    }

    public function employeeProfile(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class);
    }
}
