<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PortalDirectThread extends Model
{
    use HasUuids;

    protected $fillable = [
        'school_id',
        'student_id',
        'staff_user_id',
        'subject',
        'unread_by_student',
        'unread_by_staff',
    ];

    protected function casts(): array
    {
        return [
            'unread_by_student' => 'boolean',
            'unread_by_staff' => 'boolean',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function staffUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_user_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(PortalDirectMessage::class, 'thread_id')->orderBy('created_at');
    }
}
