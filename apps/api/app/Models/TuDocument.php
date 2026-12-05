<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class TuDocument extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'tu_documents';

    protected $fillable = [
        'school_id',
        'code',
        'title',
        'category',
        'rack_location',
        'document_year',
        'valid_until',
        'status',
        'description',
        'file_id',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'document_year' => 'integer',
            'valid_until' => 'date:Y-m-d',
        ];
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class, 'file_id');
    }
}
