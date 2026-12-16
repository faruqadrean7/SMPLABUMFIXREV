<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class StudentStudyNote extends Model
{
    use HasUuids;

    protected $fillable = ['student_id', 'subject_name', 'chapter', 'title', 'content'];
}
