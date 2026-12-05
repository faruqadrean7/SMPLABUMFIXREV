<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SarprasAssetLoan extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'sarpras_asset_loans';

    protected $fillable = [
        'school_id', 'loan_no', 'asset_name', 'borrower_name',
        'quantity', 'loan_date', 'return_date', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'loan_date' => 'date:Y-m-d', 'return_date' => 'date:Y-m-d'];
    }
}
