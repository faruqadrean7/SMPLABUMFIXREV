<?php

namespace App\Traits;

use App\Jobs\RecordAuditLogJob;
use App\Models\AuditLog;
use App\Models\Student;
use App\Support\StudentAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

trait Auditable
{
    public static function bootAuditable(): void
    {
        static::created(function (Model $model) {
            static::recordAuditLog($model, 'created', null, static::auditSafe($model, $model->getAttributes()));
        });

        static::updated(function (Model $model) {
            $old = array_intersect_key($model->getOriginal(), $model->getDirty());
            $new = $model->getDirty();
            static::recordAuditLog($model, 'updated', static::auditSafe($model, $old), static::auditSafe($model, $new));
        });

        static::deleted(function (Model $model) {
            static::recordAuditLog($model, 'deleted', static::auditSafe($model, $model->getAttributes()), null);
        });
    }

    /**
     * Buang atribut tersembunyi (mis. password_hash, token) dan nilai terenkripsi
     * dari payload audit agar rahasia tidak pernah tercatat di audit_logs.
     */
    protected static function auditSafe(Model $model, array $values): array
    {
        if ($model instanceof Student) {
            return StudentAudit::redact($values);
        }

        $hidden = array_flip($model->getHidden());
        $redactKeys = ['password_hash', 'password', 'remember_token', 'token_hash', 'nik_enc', 'nik_hash', 'fcm_token'];

        foreach (array_keys($values) as $key) {
            if (isset($hidden[$key]) || in_array($key, $redactKeys, true)) {
                $values[$key] = '[REDACTED]';
            }
        }

        return $values;
    }

    protected static function recordAuditLog(Model $model, string $action, ?array $oldValue, ?array $newValue): void
    {
        if ($model instanceof AuditLog) {
            return;
        }

        try {
            $data = [
                'school_id' => $model->school_id ?? null,
                'actor_id' => Auth::id(),
                'action' => $action,
                'entity' => class_basename($model),
                'entity_id' => $model->getKey(),
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => request()?->ip(),
                'user_agent' => request()?->userAgent(),
            ];

            // Di environment testing default sinkron untuk menjaga isolasi hitungan queue_jobs
            // pada tes queue spesifik, kecuali jika config('audit.async') diset aktif.
            if (app()->environment('testing') && ! config('audit.async', false)) {
                AuditLog::create($data);
            } else {
                RecordAuditLogJob::dispatch($data);
            }
        } catch (\Throwable $e) {
            // Jangan menghentikan transaksi bisnis jika audit log gagal sementara.
            report($e);
        }
    }
}
