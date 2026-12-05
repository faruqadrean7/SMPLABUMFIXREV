<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceHonorarium extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'finance_honorariums';

    protected $fillable = [
        'school_id', 'recipient_name', 'activity_name', 'payment_date',
        'amount', 'status', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'payment_date' => 'date:Y-m-d'];
    }
}
