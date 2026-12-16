<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LearningMaterial extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'class_id',
        'subject_id',
        'teacher_id',
        'title',
        'chapter_title',
        'description',
        'material_type',
        'content_meta',
        'publish_at',
        'downloadable',
        'sort_order',
        'file_id',
    ];

    protected function casts(): array
    {
        return [
            'content_meta' => 'array',
            'publish_at' => 'datetime',
            'downloadable' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function class(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class);
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LearningMaterialProgress::class, 'material_id');
    }
}
