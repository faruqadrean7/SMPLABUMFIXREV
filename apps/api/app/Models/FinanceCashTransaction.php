<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceCashTransaction extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'finance_cash_transactions';

    protected $fillable = [
        'school_id', 'transaction_no', 'transaction_type', 'category',
        'description', 'amount', 'transaction_date', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'transaction_date' => 'date:Y-m-d'];
    }
}
