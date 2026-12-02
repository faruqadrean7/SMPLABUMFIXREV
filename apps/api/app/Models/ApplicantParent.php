<?php

namespace App\Models;

use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ApplicantParent extends Model
{
    use HasFactory, HasNikBlindIndex, HasUuids;

    protected $table = 'applicant_parents';

    protected $fillable = [
        'applicant_id',
        'parent_type',
        'name',
        'nik_enc',
        'nik_hash',
        'gender',
        'birth_place',
        'birth_date',
        'education',
        'occupation',
        'income_range',
        'phone',
        'whatsapp_number',
        'email',
        'address',
        'work_address',
        'is_alive',
        'is_primary_contact',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'is_alive' => 'boolean',
            'is_primary_contact' => 'boolean',
            'nik_enc' => 'encrypted',
        ];
    }

    public function applicant(): BelongsTo
    {
        return $this->belongsTo(Applicant::class);
    }
}
