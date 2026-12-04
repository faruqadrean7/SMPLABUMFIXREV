<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeCertification extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'employee_profile_id',
        'certification_type',
        'study_field',
        'certificate_number',
        'nrg',
        'participant_number',
        'issuing_institution',
        'valid_from',
        'valid_until',
        'qualification',
        'document_url',
    ];

    protected function casts(): array
    {
        return [
            'valid_from' => 'date',
            'valid_until' => 'date',
        ];
    }

    public function employeeProfile(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class);
    }
}
