<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class LibraryMember extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'library_members';

    protected $fillable = ['school_id', 'member_no', 'student_id', 'full_name', 'member_type', 'status', 'created_by'];
}
