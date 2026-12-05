<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AcademicCurriculum extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'academic_curriculums';

    protected $fillable = ['school_id', 'code', 'name', 'effective_year', 'is_active', 'description', 'created_by'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
