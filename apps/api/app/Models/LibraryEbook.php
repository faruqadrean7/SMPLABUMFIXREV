<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class LibraryEbook extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'library_ebooks';

    protected $fillable = ['school_id', 'title', 'author', 'category', 'file_url', 'read_count', 'status', 'created_by'];

    protected function casts(): array
    {
        return ['read_count' => 'integer'];
    }
}
