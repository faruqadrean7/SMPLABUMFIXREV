<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class LibraryCategory extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'library_categories';

    protected $fillable = ['school_id', 'ddc_code', 'name', 'description', 'created_by'];
}
