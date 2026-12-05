<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class TuNumberingConfig extends Model
{
    use HasUuids;

    protected $table = 'tu_numbering_configs';

    protected $fillable = [
        'school_id',
        'pattern',
        'institution_code',
        'seq_padding',
        'reset_yearly',
    ];

    protected function casts(): array
    {
        return [
            'seq_padding' => 'integer',
            'reset_yearly' => 'boolean',
        ];
    }
}
