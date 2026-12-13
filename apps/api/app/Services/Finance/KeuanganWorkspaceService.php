<?php

namespace App\Services\Finance;

use App\Models\AuditLog;
use App\Models\FeeType;
use App\Models\FinanceBudget;
use App\Models\FinanceCashTransaction;
use App\Models\FinanceHonorarium;
use App\Models\FinanceReconciliation;
use App\Models\HrmPayroll;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class KeuanganWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $cashIn = (float) FinanceCashTransaction::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('transaction_type', 'masuk')
            ->where('status', '!=', 'dibatalkan')
            ->sum('amount');

        $cashOut = (float) FinanceCashTransaction::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('transaction_type', 'keluar')
            ->where('status', '!=', 'dibatalkan')
            ->sum('amount');

        $budgetPlanned = (float) FinanceBudget::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->sum('planned_amount');

        $budgetRealized = (float) FinanceBudget::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->sum('realized_amount');

        $pendingHonQuery = FinanceHonorarium::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'diajukan');

        $mismatchedRecons = FinanceReconciliation::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'selisih')
            ->count();

        $verifiedPaymentsTotal = (float) Payment::query()
            ->whereHas('invoice.student', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->where('status', 'terverifikasi')
            ->sum('amount');

        return [
            'cash_in_total' => $cashIn,
            'cash_out_total' => $cashOut,
            'cash_balance' => $cashIn - $cashOut,
            'budget_planned_total' => $budgetPlanned,
            'budget_realized_total' => $budgetRealized,
            'budget_remaining_total' => $budgetPlanned - $budgetRealized,
            'pending_honorariums_count' => (clone $pendingHonQuery)->count(),
            'pending_honorariums_total' => (float) (clone $pendingHonQuery)->sum('amount'),
            'mismatched_reconciliations_count' => $mismatchedRecons,
            'verified_payments_total' => $verifiedPaymentsTotal,
        ];
    }

    public function listFeeTypes(User $user, ?string $category = null, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        $feeTypes = FeeType::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($category, fn ($q) => $q->whereRaw('LOWER(COALESCE(category, \'\')) = ?', [mb_strtolower($category)]))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(code) LIKE ?', ["%{$s}%"]);
                });
            })
            ->orderBy('name')
            ->get();

        $collectedByFeeType = InvoiceItem::query()
            ->whereIn('fee_type_id', $feeTypes->pluck('id'))
            ->whereHas('invoice', fn ($q) => $q->where('status', 'lunas'))
            ->selectRaw('fee_type_id, COUNT(*) as paid_items, COALESCE(SUM(amount - discount), 0) as collected_amount')
            ->groupBy('fee_type_id')
            ->get()
            ->keyBy('fee_type_id');

        return $feeTypes->map(function (FeeType $ft) use ($collectedByFeeType) {
            $stat = $collectedByFeeType->get($ft->id);
            $ft->setAttribute('paid_items_count', (int) ($stat?->paid_items ?? 0));
            $ft->setAttribute('collected_amount', (int) ($stat?->collected_amount ?? 0));

            return $ft;
        });
    }

    public function listPayrolls(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        return HrmPayroll::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(period_month) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderByDesc('period_month')
            ->limit(150)
            ->get();
    }

    public function updatePayrollStatus(User $user, string $id, string $status, bool $recordCashOut, Request $request): HrmPayroll
    {
        /** @var HrmPayroll $payroll */
        $payroll = $this->findScoped(HrmPayroll::class, $id, $user);

        return DB::transaction(function () use ($payroll, $id, $status, $recordCashOut, $user, $request) {
            $old = $payroll->toArray();
            $payroll->loadMissing('employee:id,full_name');
            $payroll->update(['status' => $status]);

            if ($status === 'dibayar' && $recordCashOut && $old['status'] !== 'dibayar' && (float) $payroll->net_salary > 0) {
                $empName = $payroll->employee?->full_name ?? 'Pegawai';
                FinanceCashTransaction::create([
                    'school_id' => $payroll->school_id ?? $user->school_id,
                    'transaction_no' => 'KAS-OUT-'.date('Y').'-'.strtoupper(Str::random(5)),
                    'transaction_type' => 'keluar',
                    'category' => 'Penggajian Pegawai',
                    'description' => "Pembayaran gaji {$empName} periode {$payroll->period_month}",
                    'amount' => (float) $payroll->net_salary,
                    'transaction_date' => now()->toDateString(),
                    'status' => 'terverifikasi',
                    'created_by' => $user->id,
                ]);
            }

            $fresh = $payroll->fresh()->load('employee:id,full_name,nip,job_title');
            $this->logAudit($user->id, 'finance.payroll_status.updated', 'HrmPayroll', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function listPaymentProofs(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        return Payment::with(['invoice.student:id,nis,full_name', 'invoice:id,student_id,invoice_no,total_amount,status'])
            ->whereHas('invoice.student', fn ($q) => $q->when($schoolId, fn ($sq) => $sq->where('school_id', $schoolId)))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(COALESCE(receipt_number, \'\')) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(COALESCE(external_reference, \'\')) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('invoice', fn ($iq) => $iq->whereRaw('LOWER(invoice_no) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('invoice.student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderByDesc('created_at')
            ->limit(150)
            ->get();
    }

    // -------------------------------------------------------------------------
    // BUKU KAS MASUK & KAS KELUAR
    // -------------------------------------------------------------------------

    public function listCashTransactions(User $user, ?string $type = null, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        return FinanceCashTransaction::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($type, fn ($q) => $q->where('transaction_type', $type))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(transaction_no) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(category) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(description) LIKE ?', ["%{$s}%"]);
                });
            })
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

    public function updateCashTransaction(User $user, string $id, array $data, Request $request): FinanceCashTransaction
    {
        /** @var FinanceCashTransaction $item */
        $item = $this->findScoped(FinanceCashTransaction::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only(['category', 'description', 'amount', 'transaction_date', 'status'])->all());

        $fresh = $item->fresh();
        $this->logAudit($user->id, 'finance.cash_tx.updated', 'FinanceCashTransaction', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteCashTransaction(User $user, string $id, Request $request): void
    {
        /** @var FinanceCashTransaction $item */
        $item = $this->findScoped(FinanceCashTransaction::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'finance.cash_tx.deleted', 'FinanceCashTransaction', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // ANGGARAN SEKOLAH & RAPBS / RKAS
    // -------------------------------------------------------------------------

    public function listBudgets(User $user, ?string $type = null, ?string $search = null, ?string $budgetYear = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        $paginator = FinanceBudget::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($type, fn ($q) => $q->where('budget_type', $type))
            ->when($budgetYear, fn ($q) => $q->where('budget_year', $budgetYear))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(code) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(program_name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(funding_source) LIKE ?', ["%{$s}%"]);
                });
            })
            ->orderByDesc('budget_year')
            ->orderBy('code')
            ->paginate(20);

        $paginator->getCollection()->transform(function (FinanceBudget $budget) {
            $budget->setAttribute('remaining_amount', max(0, (float) $budget->planned_amount - (float) $budget->realized_amount));

            return $budget;
        });

        return $paginator;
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

        $item->setAttribute('remaining_amount', max(0, (float) $item->planned_amount - (float) $item->realized_amount));
        $this->logAudit($user->id, 'finance.budget.created', 'FinanceBudget', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateBudget(User $user, string $id, array $data, Request $request): FinanceBudget
    {
        /** @var FinanceBudget $item */
        $item = $this->findScoped(FinanceBudget::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'budget_year', 'budget_type', 'code', 'program_name', 'funding_source',
            'planned_amount', 'realized_amount', 'status',
        ])->all());

        $fresh = $item->fresh();
        $fresh->setAttribute('remaining_amount', max(0, (float) $fresh->planned_amount - (float) $fresh->realized_amount));
        $this->logAudit($user->id, 'finance.budget.updated', 'FinanceBudget', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteBudget(User $user, string $id, Request $request): void
    {
        /** @var FinanceBudget $item */
        $item = $this->findScoped(FinanceBudget::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'finance.budget.deleted', 'FinanceBudget', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // HONORARIUM KEGIATAN & EKSTRA
    // -------------------------------------------------------------------------

    public function listHonorariums(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        return FinanceHonorarium::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(recipient_name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(activity_name) LIKE ?', ["%{$s}%"]);
                });
            })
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

    public function updateHonorarium(User $user, string $id, array $data, Request $request): FinanceHonorarium
    {
        /** @var FinanceHonorarium $item */
        $item = $this->findScoped(FinanceHonorarium::class, $id, $user);

        return DB::transaction(function () use ($item, $id, $data, $user, $request) {
            $old = $item->toArray();

            $item->update(collect($data)->only([
                'recipient_name', 'activity_name', 'payment_date', 'amount', 'status', 'notes',
            ])->all());

            $recordCashOut = (bool) ($data['record_cash_out'] ?? false);
            if ($recordCashOut && $item->status === 'dibayar' && $old['status'] !== 'dibayar') {
                FinanceCashTransaction::create([
                    'school_id' => $item->school_id ?? $user->school_id,
                    'transaction_no' => 'KAS-OUT-'.date('Y').'-'.strtoupper(Str::random(5)),
                    'transaction_type' => 'keluar',
                    'category' => 'Honorarium Kegiatan',
                    'description' => "Honorarium {$item->recipient_name} - {$item->activity_name}",
                    'amount' => (float) $item->amount,
                    'transaction_date' => $item->payment_date?->format('Y-m-d') ?? now()->toDateString(),
                    'status' => 'terverifikasi',
                    'created_by' => $user->id,
                ]);
            }

            $fresh = $item->fresh();
            $this->logAudit($user->id, 'finance.honorarium.updated', 'FinanceHonorarium', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteHonorarium(User $user, string $id, Request $request): void
    {
        /** @var FinanceHonorarium $item */
        $item = $this->findScoped(FinanceHonorarium::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'finance.honorarium.deleted', 'FinanceHonorarium', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // REKONSILIASI TRANSAKSI BANK / VA
    // -------------------------------------------------------------------------

    public function listReconciliations(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        $paginator = FinanceReconciliation::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(bank_reference) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(COALESCE(notes, \'\')) LIKE ?', ["%{$s}%"]);
                });
            })
            ->orderByDesc('reconciliation_date')
            ->paginate(20);

        $paginator->getCollection()->transform(function (FinanceReconciliation $recon) {
            $recon->setAttribute('variance_amount', (float) $recon->bank_amount - (float) $recon->system_amount);

            return $recon;
        });

        return $paginator;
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

        $item->setAttribute('variance_amount', $bank - $sys);
        $this->logAudit($user->id, 'finance.reconciliation.created', 'FinanceReconciliation', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateReconciliation(User $user, string $id, array $data, Request $request): FinanceReconciliation
    {
        /** @var FinanceReconciliation $item */
        $item = $this->findScoped(FinanceReconciliation::class, $id, $user);
        $old = $item->toArray();

        $bank = array_key_exists('bank_amount', $data) ? (float) $data['bank_amount'] : (float) $item->bank_amount;
        $sys = array_key_exists('system_amount', $data) ? (float) $data['system_amount'] : (float) $item->system_amount;
        $status = abs($bank - $sys) < 0.01 ? 'cocok' : 'selisih';

        $item->update([
            'reconciliation_date' => $data['reconciliation_date'] ?? $item->reconciliation_date,
            'bank_reference' => $data['bank_reference'] ?? $item->bank_reference,
            'bank_amount' => $bank,
            'system_amount' => $sys,
            'status' => $status,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $item->notes,
        ]);

        $fresh = $item->fresh();
        $fresh->setAttribute('variance_amount', $bank - $sys);
        $this->logAudit($user->id, 'finance.reconciliation.updated', 'FinanceReconciliation', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteReconciliation(User $user, string $id, Request $request): void
    {
        /** @var FinanceReconciliation $item */
        $item = $this->findScoped(FinanceReconciliation::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'finance.reconciliation.deleted', 'FinanceReconciliation', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // SCOPING & AUDIT HELPERS
    // -------------------------------------------------------------------------

    private function findScoped(string $modelClass, string $id, User $user): Model
    {
        $record = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($record->getAttribute('school_id')) && (string) $record->getAttribute('school_id') !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data keuangan berada di luar sekolah penugasan Anda.');
        }

        return $record;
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
