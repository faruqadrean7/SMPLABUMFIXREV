<?php

namespace App\Services\Finance;

use App\Models\AuditLog;
use App\Models\FeeType;
use App\Models\FinanceBudget;
use App\Models\FinanceCashTransaction;
use App\Models\FinanceHonorarium;
use App\Models\FinanceReconciliation;
use App\Models\HrmPayroll;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class KeuanganWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listFeeTypes(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return FeeType::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('name')
            ->get();
    }

    public function listPayrolls(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HrmPayroll::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('period_month')
            ->limit(100)
            ->get();
    }

    public function listPaymentProofs(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Payment::with(['invoice.student:id,nis,full_name'])
            ->whereHas('invoice.student', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();
    }

    public function listCashTransactions(User $user, ?string $type = null)
    {
        $schoolId = $this->schoolScope($user);

        return FinanceCashTransaction::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($type, fn ($q) => $q->where('transaction_type', $type))
            ->orderByDesc('transaction_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createCashTransaction(User $user, array $data, Request $request): FinanceCashTransaction
    {
        $prefix = $data['transaction_type'] === 'masuk' ? 'KAS-IN' : 'KAS-OUT';
        $txNo = $prefix.'-'.date('Y').'-'.strtoupper(Str::random(5));

        $item = FinanceCashTransaction::create([
            'school_id' => $user->school_id,
            'transaction_no' => $txNo,
            'transaction_type' => $data['transaction_type'],
            'category' => $data['category'],
            'description' => $data['description'],
            'amount' => $data['amount'],
            'transaction_date' => $data['transaction_date'],
            'status' => $data['status'] ?? 'tercatat',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'finance.cash_tx.created', 'FinanceCashTransaction', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listBudgets(User $user, ?string $type = null)
    {
        $schoolId = $this->schoolScope($user);

        return FinanceBudget::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($type, fn ($q) => $q->where('budget_type', $type))
            ->orderByDesc('budget_year')
            ->paginate(20);
    }

    public function createBudget(User $user, array $data, Request $request): FinanceBudget
    {
        $item = FinanceBudget::create([
            'school_id' => $user->school_id,
            'budget_year' => $data['budget_year'] ?? date('Y'),
            'budget_type' => $data['budget_type'] ?? 'anggaran',
            'code' => $data['code'],
            'program_name' => $data['program_name'],
            'funding_source' => $data['funding_source'] ?? 'BOS / Komite',
            'planned_amount' => $data['planned_amount'],
            'realized_amount' => $data['realized_amount'] ?? 0,
            'status' => $data['status'] ?? 'disetujui',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'finance.budget.created', 'FinanceBudget', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listHonorariums(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return FinanceHonorarium::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('payment_date')
            ->paginate(20);
    }

    public function createHonorarium(User $user, array $data, Request $request): FinanceHonorarium
    {
        $item = FinanceHonorarium::create([
            'school_id' => $user->school_id,
            'recipient_name' => $data['recipient_name'],
            'activity_name' => $data['activity_name'],
            'payment_date' => $data['payment_date'],
            'amount' => $data['amount'],
            'status' => $data['status'] ?? 'diajukan',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'finance.honorarium.created', 'FinanceHonorarium', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listReconciliations(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return FinanceReconciliation::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('reconciliation_date')
            ->paginate(20);
    }

    public function createReconciliation(User $user, array $data, Request $request): FinanceReconciliation
    {
        $bank = (float) $data['bank_amount'];
        $sys = (float) $data['system_amount'];
        $status = abs($bank - $sys) < 0.01 ? 'cocok' : 'selisih';

        $item = FinanceReconciliation::create([
            'school_id' => $user->school_id,
            'reconciliation_date' => $data['reconciliation_date'],
            'bank_reference' => $data['bank_reference'],
            'bank_amount' => $bank,
            'system_amount' => $sys,
            'status' => $status,
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'finance.reconciliation.created', 'FinanceReconciliation', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    private function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
