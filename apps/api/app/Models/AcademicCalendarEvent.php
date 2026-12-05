<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AcademicCalendarEvent extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'academic_calendar_events';

    protected $fillable = ['school_id', 'title', 'category', 'start_date', 'end_date', 'semester_label', 'description', 'created_by'];

    protected function casts(): array
    {
        return ['start_date' => 'date:Y-m-d', 'end_date' => 'date:Y-m-d'];
    }
}
