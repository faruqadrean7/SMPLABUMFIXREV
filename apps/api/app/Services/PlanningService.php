<?php

namespace App\Services;

use App\Models\PlanningActivity;
use App\Models\PlanningProgram;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PlanningService
{
    public const MANAGE_PERMISSIONS = [
        'planning.manage',
        'keuangan.manage',
        'executive.approval.manage',
    ];

    public function assertAccess(User $user): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }
        foreach (self::MANAGE_PERMISSIONS as $perm) {
            if ($user->hasPermission($perm)) {
                return;
            }
        }
        throw new HttpException(403, 'Akses ditolak: Memerlukan kewenangan perencanaan program.');
    }

    public function list(User $user, array $filters = [])
    {
        $this->assertAccess($user);

        return PlanningProgram::with('activities')
            ->when(
                ! $user->hasRole('super_admin') && $user->school_id !== null,
                fn ($q) => $q->where('school_id', $user->school_id)
            )
            ->when(! empty($filters['plan_type']), fn ($q) => $q->where('plan_type', $filters['plan_type']))
            ->when(! empty($filters['period_label']), fn ($q) => $q->where('period_label', $filters['period_label']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->orderByDesc('created_at')
            ->paginate((int) ($filters['per_page'] ?? 20));
    }

    public function show(User $user, string $id): PlanningProgram
    {
        $this->assertAccess($user);
        $program = PlanningProgram::with('activities')->findOrFail($id);
        $this->assertSchoolAccess($user, $program->school_id);

        return $program;
    }

    public function createProgram(User $user, array $data, Request $request): PlanningProgram
    {
        $this->assertAccess($user);
        $schoolId = $user->hasRole('super_admin') ? ($data['school_id'] ?? $user->school_id) : $user->school_id;

        return DB::transaction(function () use ($user, $schoolId, $data, $request) {
            $exists = PlanningProgram::where('school_id', $schoolId)
                ->where('plan_type', $data['plan_type'])
                ->where('period_label', $data['period_label'])
                ->where('code', $data['code'])
                ->exists();
            if ($exists) {
                throw new HttpException(422, 'Kode program sudah digunakan pada jenis dan periode perencanaan yang sama.');
            }

            $program = PlanningProgram::create([
                'school_id' => $schoolId,
                'plan_type' => $data['plan_type'],
                'period_label' => $data['period_label'],
                'strategic_goal' => $data['strategic_goal'],
                'code' => $data['code'],
                'name' => $data['name'],
                'pic_name' => $data['pic_name'] ?? null,
                'indicator' => $data['indicator'] ?? null,
                'target_value' => $data['target_value'] ?? null,
                'achieved_value' => $data['achieved_value'] ?? null,
                'status' => $data['status'] ?? 'draft',
                'evaluation_note' => $data['evaluation_note'] ?? null,
                'revision_no' => 1,
                'created_by' => $user->id,
            ]);

            $this->audit($user, 'planning.program.created', 'PlanningProgram', $program->id, null, $program->toArray(), $request);

            return $program->fresh('activities');
        });
    }

    public function updateProgram(User $user, string $id, array $data, Request $request): PlanningProgram
    {
        $program = $this->show($user, $id);

        return DB::transaction(function () use ($user, $program, $data, $request) {
            $old = $program->toArray();
            $updates = collect($data)->only([
                'strategic_goal', 'name', 'pic_name', 'indicator',
                'target_value', 'achieved_value', 'status', 'evaluation_note',
            ])->all();
            // Revisi program hanya mengubah metadata perencanaan dan tidak menyentuh jurnal keuangan.
            $updates['revision_no'] = ((int) $program->revision_no) + 1;

            $program->update($updates);
            $fresh = $program->fresh('activities');

            $this->audit($user, 'planning.program.revised', 'PlanningProgram', $program->id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function addActivity(User $user, string $programId, array $data, Request $request): PlanningActivity
    {
        $program = $this->show($user, $programId);

        return DB::transaction(function () use ($user, $program, $data, $request) {
            $activity = PlanningActivity::create([
                'program_id' => $program->id,
                'name' => $data['name'],
                'pic_name' => $data['pic_name'] ?? null,
                'rkas_code' => ! empty($data['rkas_code']) ? trim((string) $data['rkas_code']) : null,
                'rkas_amount' => $data['rkas_amount'] ?? 0,
                'realized_amount' => $data['realized_amount'] ?? 0,
                'status' => $data['status'] ?? 'planned',
                'start_date' => $data['start_date'] ?? null,
                'end_date' => $data['end_date'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->audit($user, 'planning.activity.created', 'PlanningActivity', $activity->id, null, $activity->toArray(), $request);

            return $activity;
        });
    }

    /**
     * INT-17: Total pos RKAS yang dipakai beberapa kegiatan dihitung TEPAT SATU KALI (deduplikasi per rkas_code).
     */
    public function budgetSummary(User $user, ?string $periodLabel = null): array
    {
        $this->assertAccess($user);

        $activities = PlanningActivity::query()
            ->whereHas('program', function ($q) use ($user, $periodLabel) {
                $q->when(
                    ! $user->hasRole('super_admin') && $user->school_id !== null,
                    fn ($s) => $s->where('school_id', $user->school_id)
                )->when($periodLabel, fn ($s) => $s->where('period_label', $periodLabel));
            })
            ->where('status', '!=', 'cancelled')
            ->get();

        $rkasTotals = [];
        $unlinkedAllocated = 0.0;
        $unlinkedRealized = 0.0;

        foreach ($activities as $activity) {
            $code = $activity->rkas_code ? strtoupper(trim($activity->rkas_code)) : null;
            if ($code !== null && $code !== '') {
                if (! isset($rkasTotals[$code])) {
                    $rkasTotals[$code] = [
                        'rkas_code' => $code,
                        'allocated' => (float) $activity->rkas_amount,
                        'realized' => (float) $activity->realized_amount,
                        'activities_count' => 1,
                    ];
                } else {
                    // Jangan jumlahkan ulang pagu pos RKAS yang sama; gunakan nilai pagu maksimum & realisasi unik.
                    $rkasTotals[$code]['allocated'] = max($rkasTotals[$code]['allocated'], (float) $activity->rkas_amount);
                    $rkasTotals[$code]['realized'] = max($rkasTotals[$code]['realized'], (float) $activity->realized_amount);
                    $rkasTotals[$code]['activities_count']++;
                }
            } else {
                $unlinkedAllocated += (float) $activity->rkas_amount;
                $unlinkedRealized += (float) $activity->realized_amount;
            }
        }

        $uniqueAllocated = array_sum(array_column($rkasTotals, 'allocated')) + $unlinkedAllocated;
        $uniqueRealized = array_sum(array_column($rkasTotals, 'realized')) + $unlinkedRealized;

        return [
            'period_label' => $periodLabel,
            'total_allocated_deduplicated' => round($uniqueAllocated, 2),
            'total_realized_deduplicated' => round($uniqueRealized, 2),
            'rkas_lines' => array_values($rkasTotals),
            'activities_count' => $activities->count(),
        ];
    }

    protected function assertSchoolAccess(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin')
            && $user->school_id !== null
            && $resourceSchoolId !== null
            && (string) $user->school_id !== (string) $resourceSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Program berada di luar sekolah penugasan Anda.');
        }
    }

    protected function audit(User $user, string $action, string $entity, string $entityId, ?array $old, ?array $new, Request $request): void
    {
        app(AuditLogService::class)->record($action, $entity, $entityId, $old, $new, null, $request, true, $user, $user->school_id);
    }
}
