<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReportExportLog extends Model
{
    use HasUuids;

    protected $table = 'report_export_logs';

    protected $fillable = [
        'school_id',
        'report_type',
        'format',
        'row_count',
        'exported_by',
    ];

    protected $casts = [
        'row_count' => 'integer',
    ];

    public function exporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'exported_by');
    }
}
