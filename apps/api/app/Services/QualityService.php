<?php

namespace App\Services;

use App\Models\PlanningProgram;
use App\Models\QualityEvidence;
use App\Models\QualityFinding;
use App\Models\QualityIndicator;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class QualityService
{
    public const MANAGE_PERMISSIONS = [
        'quality.manage',
        'executive.approval.manage',
    ];

    public const FORBIDDEN_SOURCE_TYPES = [
        'bk_case',
        'counseling',
        'complaint_sensitive',
        'uks_medical',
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
        throw new HttpException(403, 'Akses ditolak: Memerlukan kewenangan tim mutu atau pimpinan.');
    }

    public function listIndicators(User $user, array $filters = [])
    {
        $this->assertAccess($user);

        return QualityIndicator::with(['evidences', 'findings.program:id,code,name'])
            ->when(
                ! $user->hasRole('super_admin') && $user->school_id !== null,
                fn ($q) => $q->where('school_id', $user->school_id)
            )
            ->when(! empty($filters['instrument_version']), fn ($q) => $q->where('instrument_version', $filters['instrument_version']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->orderBy('code')
            ->paginate((int) ($filters['per_page'] ?? 20));
    }

    public function createIndicator(User $user, array $data, Request $request): QualityIndicator
    {
        $this->assertAccess($user);
        $schoolId = $user->hasRole('super_admin') ? ($data['school_id'] ?? $user->school_id) : $user->school_id;

        $indicator = QualityIndicator::create([
            'school_id' => $schoolId,
            'instrument_version' => (string) $data['instrument_version'],
            'code' => (string) $data['code'],
            'title' => (string) $data['title'],
            'standard_group' => $data['standard_group'] ?? null,
            'owner_name' => $data['owner_name'] ?? null,
            'status' => 'active',
        ]);

        $this->audit($user, 'quality.indicator.created', 'QualityIndicator', $indicator->id, null, $indicator->toArray(), $request);

        return $indicator->fresh(['evidences', 'findings']);
    }

    public function submitEvidence(User $user, string $indicatorId, array $data, Request $request): QualityEvidence
    {
        $indicator = $this->findIndicatorScoped($user, $indicatorId);

        if (! empty($data['is_sensitive']) || in_array(mb_strtolower((string) $data['source_type']), self::FORBIDDEN_SOURCE_TYPES, true)) {
            throw new HttpException(422, 'Isi kasus pribadi/sensitif tidak boleh disalin sebagai bukti mutu.');
        }

        $evidence = QualityEvidence::create([
            'indicator_id' => $indicator->id,
            'title' => (string) $data['title'],
            'source_type' => (string) $data['source_type'],
            'source_id' => $data['source_id'] ?? null,
            'source_revision' => $data['source_revision'] ?? null,
            'expires_at' => $data['expires_at'] ?? null,
            'status' => 'pending',
            'submitted_by' => $user->id,
        ]);

        $this->audit($user, 'quality.evidence.submitted', 'QualityEvidence', $evidence->id, null, $evidence->toArray(), $request);

        return $evidence;
    }

    public function verifyEvidence(User $user, string $evidenceId, string $decision, ?string $note, Request $request): QualityEvidence
    {
        $this->assertAccess($user);
        $evidence = QualityEvidence::with('indicator')->findOrFail($evidenceId);
        $this->assertSchoolAccess($user, $evidence->indicator->school_id);

        if ($decision === 'rejected' && trim((string) $note) === '') {
            throw new HttpException(422, 'Alasan penolakan bukti wajib diisi.');
        }

        if ($decision === 'verified' && $evidence->expires_at !== null && $evidence->expires_at->isBefore(now()->startOfDay())) {
            throw new HttpException(422, 'Bukti yang sudah kedaluwarsa tidak dapat diverifikasi.');
        }

        $old = $evidence->toArray();
        $evidence->update([
            'status' => $decision,
            'review_note' => $note,
            'verified_by' => $user->id,
            'verified_at' => now(),
        ]);

        $this->audit($user, "quality.evidence.{$decision}", 'QualityEvidence', $evidence->id, $old, $evidence->toArray(), $request);

        return $evidence->fresh();
    }

    public function createFinding(User $user, string $indicatorId, array $data, Request $request): QualityFinding
    {
        $indicator = $this->findIndicatorScoped($user, $indicatorId);

        if (! empty($data['program_id'])) {
            $program = PlanningProgram::findOrFail($data['program_id']);
            $this->assertSchoolAccess($user, $program->school_id);
        }

        $finding = QualityFinding::create([
            'indicator_id' => $indicator->id,
            'program_id' => $data['program_id'] ?? null,
            'title' => (string) $data['title'],
            'description' => (string) $data['description'],
            'severity' => (string) ($data['severity'] ?? 'sedang'),
            'status' => 'open',
            'action_plan' => $data['action_plan'] ?? null,
            'due_date' => $data['due_date'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->audit($user, 'quality.finding.created', 'QualityFinding', $finding->id, null, $finding->toArray(), $request);

        return $finding->load('program:id,code,name');
    }

    public function updateFindingStatus(User $user, string $findingId, string $status, ?string $actionPlan, Request $request): QualityFinding
    {
        $this->assertAccess($user);
        $finding = QualityFinding::with('indicator')->findOrFail($findingId);
        $this->assertSchoolAccess($user, $finding->indicator->school_id);

        return DB::transaction(function () use ($user, $finding, $status, $actionPlan, $request) {
            $old = $finding->toArray();
            $finding->update([
                'status' => $status,
                'action_plan' => $actionPlan ?? $finding->action_plan,
                'closed_at' => $status === 'closed' ? now() : null,
            ]);

            $this->audit($user, 'quality.finding.updated', 'QualityFinding', $finding->id, $old, $finding->toArray(), $request);

            return $finding->fresh('program:id,code,name');
        });
    }

    protected function findIndicatorScoped(User $user, string $id): QualityIndicator
    {
        $this->assertAccess($user);
        $indicator = QualityIndicator::findOrFail($id);
        $this->assertSchoolAccess($user, $indicator->school_id);

        return $indicator;
    }

    protected function assertSchoolAccess(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin')
            && $user->school_id !== null
            && $resourceSchoolId !== null
            && (string) $user->school_id !== (string) $resourceSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Data mutu berada di luar sekolah penugasan Anda.');
        }
    }

    protected function audit(User $user, string $action, string $entity, string $entityId, ?array $old, ?array $new, Request $request): void
    {
        app(AuditLogService::class)->record($action, $entity, $entityId, $old, $new, null, $request, true, $user, $user->school_id);
    }
}
