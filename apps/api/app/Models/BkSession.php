<?php

namespace App\Models;

use App\Casts\SafeEncryptedCast;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class BkSession extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'bk_sessions';

    protected $fillable = [
        'school_id', 'student_id', 'session_type', 'topic',
        'session_notes_enc', 'session_date', 'counselor_name', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'topic' => SafeEncryptedCast::class,
            'session_notes_enc' => 'encrypted',
            'session_date' => 'date:Y-m-d',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
