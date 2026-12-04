<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeFamilyMember extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'employee_profile_id',
        'child_order',
        'full_name',
        'relationship',
        'education_level',
        'nik_enc',
        'nisn',
        'gender',
        'birth_place',
        'birth_date',
        'occupation',
        'parent_name',
        'document_url',
    ];

    protected $hidden = [
        'nik_enc',
    ];

    protected function casts(): array
    {
        return [
            'child_order' => 'integer',
            'birth_date' => 'date',
            'nik_enc' => 'encrypted',
        ];
    }

    public function employeeProfile(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class);
    }
}
