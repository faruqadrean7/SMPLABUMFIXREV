<?php

namespace App\Services\Cbt;

use App\Models\CbtAccessControl;
use App\Services\AuditLogService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CbtAccessService
{
    public function __construct(
        protected AuditLogService $auditLog
    ) {}

    public function status(?string $schoolId): array
    {
        $control = $schoolId
            ? CbtAccessControl::where('school_id', $schoolId)->first()
            : null;

        return [
            'is_locked' => (bool) ($control?->is_locked ?? false),
            'reason' => $control?->lock_reason,
            'locked_at' => $control?->locked_at?->toISOString(),
            'updated_at' => $control?->updated_at?->toISOString(),
            'updated_by' => $control?->updated_by,
        ];
    }

    public function isLocked(?string $schoolId): bool
    {
        return $schoolId !== null
            && CbtAccessControl::where('school_id', $schoolId)->where('is_locked', true)->exists();
    }

    public function update(bool $isLocked, ?string $reason, Request $request): array
    {
        $user = $request->user();
        $schoolId = $user?->school_id;
        abort_if($schoolId === null, 403, 'Akun admin belum memiliki sekolah penugasan.');

        return DB::transaction(function () use ($isLocked, $reason, $request, $schoolId, $user): array {
            $control = CbtAccessControl::where('school_id', $schoolId)->lockForUpdate()->first();
            $old = $control ? [
                'is_locked' => (bool) $control->is_locked,
                'reason' => $control->lock_reason,
            ] : [
                'is_locked' => false,
                'reason' => null,
            ];

            $control ??= new CbtAccessControl(['school_id' => $schoolId]);
            $control->fill([
                'is_locked' => $isLocked,
                'lock_reason' => $isLocked ? $reason : null,
                'updated_by' => $user?->id,
                'locked_at' => $isLocked ? now() : null,
            ]);
            $control->save();

            $this->auditLog->record(
                $isLocked ? 'cbt.access.locked' : 'cbt.access.unlocked',
                'CbtAccessControl',
                $control->id,
                $old,
                ['is_locked' => $isLocked, 'reason' => $isLocked ? $reason : null],
                $isLocked ? $reason : 'Akses CBT dibuka kembali.',
                $request,
                true,
                $user,
                $schoolId
            );

            return $this->status($schoolId);
        });
    }
}
