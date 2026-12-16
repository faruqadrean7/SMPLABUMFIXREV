<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class StudentPlannerItem extends Model
{
    use HasUuids;

    protected $fillable = ['student_id', 'subject_name', 'title', 'due_label', 'is_done'];

    protected function casts(): array
    {
        return ['is_done' => 'boolean'];
    }
}
