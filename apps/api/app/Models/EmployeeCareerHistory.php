<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeCareerHistory extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'employee_profile_id',
        'tier_order',
        'tier_name',
        'sk_number',
        'sk_date',
        'issuing_institution',
        'approving_official',
        'is_active_tier',
        'document_url',
    ];

    protected function casts(): array
    {
        return [
            'tier_order' => 'integer',
            'sk_date' => 'date',
            'is_active_tier' => 'boolean',
        ];
    }

    public function employeeProfile(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class);
    }
}
