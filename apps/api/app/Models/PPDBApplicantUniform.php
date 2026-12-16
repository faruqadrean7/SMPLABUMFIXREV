<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PPDBApplicantUniform extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'ppdb_applicant_uniforms';

    protected $fillable = [
        'school_id',
        'applicant_id',
        'student_id',
        'uniform_item_id',
        'size',
        'quantity',
        'is_delivered',
        'delivered_at',
        'delivered_by',
        'received_by_name',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'is_delivered' => 'boolean',
            'delivered_at' => 'datetime',
        ];
    }

    public function applicant(): BelongsTo
    {
        return $this->belongsTo(Applicant::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function uniformItem(): BelongsTo
    {
        return $this->belongsTo(PPDBUniformItem::class, 'uniform_item_id');
    }

    public function deliveredByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'delivered_by');
    }
}
