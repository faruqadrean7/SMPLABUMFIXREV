<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceBudget extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'finance_budgets';

    protected $fillable = [
        'school_id', 'budget_year', 'budget_type', 'code', 'program_name',
        'funding_source', 'planned_amount', 'realized_amount', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['planned_amount' => 'decimal:2', 'realized_amount' => 'decimal:2'];
    }
}
