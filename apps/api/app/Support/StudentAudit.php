<?php

namespace App\Support;

final class StudentAudit
{
    /** Preserve the names of changed fields without copying personal data into audit jobs. */
    public static function redact(?array $values): ?array
    {
        if ($values === null) {
            return null;
        }

        $safe = [
            'id', 'school_id', 'student_id', 'guardian_id', 'user_id', 'class_id',
            'status', 'is_primary', 'created_at', 'updated_at', 'deleted_at',
            'inserted', 'updated', 'total', 'mode', 'accounts_created', 'classes_assigned',
            'guardians_linked', 'created_students', 'created_guardians', 'skipped_existing',
        ];
        foreach (array_keys($values) as $key) {
            if (! in_array($key, $safe, true)) {
                $values[$key] = '[REDACTED]';
            }
        }

        return $values;
    }
}
