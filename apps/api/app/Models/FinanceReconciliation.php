<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceReconciliation extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'finance_reconciliations';

    protected $fillable = [
        'school_id', 'reconciliation_date', 'bank_reference',
        'bank_amount', 'system_amount', 'status', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'reconciliation_date' => 'date:Y-m-d',
            'bank_amount' => 'decimal:2',
            'system_amount' => 'decimal:2',
        ];
    }
}
