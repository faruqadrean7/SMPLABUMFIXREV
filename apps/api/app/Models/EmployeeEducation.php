<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeEducation extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'employee_educations';

    protected $fillable = [
        'employee_profile_id',
        'level',
        'institution_name',
        'entry_year',
        'graduation_year',
        'front_title',
        'back_title',
        'document_url',
        'sort_order',
    ];

    public function employeeProfile(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class);
    }
}
