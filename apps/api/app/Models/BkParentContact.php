<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class BkParentContact extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'bk_parent_contacts';

    protected $fillable = [
        'school_id', 'student_id', 'parent_name', 'contact_channel',
        'meeting_date', 'summary_enc', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['summary_enc' => 'encrypted', 'meeting_date' => 'date:Y-m-d'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
