<?php

namespace App\Models;

use App\Traits\HasNikBlindIndex;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Guardian extends Model
{
    use HasFactory, HasNikBlindIndex, HasUuids, SoftDeletes;

    protected $fillable = [
        'school_id',
        'user_id',
        'full_name',
        'nik_enc',
        'nik_hash',
        'gender',
        'birth_place',
        'birth_date',
        'religion',
        'nationality',
        'education',
        'phone',
        'whatsapp_number',
        'email',
        'occupation',
        'income_range',
        'special_needs',
        'address',
        'rt_rw',
        'dusun',
        'village',
        'district',
        'city',
        'province',
        'postal_code',
        'latitude',
        'longitude',
        'domicile_same_as_ktp',
        'ktp_address',
        'ktp_latitude',
        'ktp_longitude',
        'work_address',
        'is_alive',
    ];

    protected $hidden = [
        'nik_enc',
        'nik_hash',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'domicile_same_as_ktp' => 'boolean',
            'is_alive' => 'boolean',
            'nik_enc' => 'encrypted',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'student_guardians', 'guardian_id', 'student_id')
            ->withPivot(['relationship', 'is_primary'])
            ->withTimestamps();
    }
}
