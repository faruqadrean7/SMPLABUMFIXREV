<?php

namespace App\Services\Facilities;

use App\Models\Asset;
use App\Models\AuditLog;
use App\Models\SarprasAssetLoan;
use App\Models\SarprasAssetMovement;
use App\Models\SarprasDisposal;
use App\Models\SarprasProcurement;
use App\Models\SarprasRoom;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class SarprasWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listAssetsByCategory(User $user, ?string $category = null)
    {
        $schoolId = $this->schoolScope($user);

        return Asset::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($category, fn ($q) => $q->where('category', 'ilike', "%{$category}%"))
            ->orderBy('name')
            ->limit(100)
            ->get();
    }

    public function listRooms(User $user, ?string $roomType = null)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasRoom::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($roomType, fn ($q) => $q->where('room_type', $roomType))
            ->orderBy('code')
            ->get();
    }

    public function createRoom(User $user, array $data, Request $request): SarprasRoom
    {
        $item = SarprasRoom::create([
            'school_id' => $user->school_id,
            'code' => $data['code'],
            'name' => $data['name'],
            'room_type' => $data['room_type'] ?? 'ruangan',
            'building_name' => $data['building_name'] ?? null,
            'capacity' => $data['capacity'] ?? 32,
            'condition' => $data['condition'] ?? 'baik',
            'pic_name' => $data['pic_name'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.room.created', 'SarprasRoom', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listLoans(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasAssetLoan::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('loan_date')
            ->paginate(20);
    }

    public function createLoan(User $user, array $data, Request $request): SarprasAssetLoan
    {
        $item = SarprasAssetLoan::create([
            'school_id' => $user->school_id,
            'loan_no' => 'SRP-PJM-'.date('Y').'-'.strtoupper(Str::random(5)),
            'asset_name' => $data['asset_name'],
            'borrower_name' => $data['borrower_name'],
            'quantity' => $data['quantity'] ?? 1,
            'loan_date' => $data['loan_date'],
            'status' => 'dipinjam',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.loan.created', 'SarprasAssetLoan', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function returnLoan(User $user, string $id, Request $request): SarprasAssetLoan
    {
        $loan = SarprasAssetLoan::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($loan->school_id) && (string) $loan->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak.');
        }
        $old = $loan->toArray();
        $loan->update(['status' => 'dikembalikan', 'return_date' => now()->toDateString()]);
        $this->logAudit($user->id, 'sarpras.loan.returned', 'SarprasAssetLoan', $loan->id, $old, $loan->toArray(), $request);

        return $loan->fresh();
    }

    public function listMovements(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasAssetMovement::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('moved_date')
            ->paginate(20);
    }

    public function createMovement(User $user, array $data, Request $request): SarprasAssetMovement
    {
        $item = SarprasAssetMovement::create([
            'school_id' => $user->school_id,
            'asset_code' => $data['asset_code'] ?? null,
            'asset_name' => $data['asset_name'],
            'from_location' => $data['from_location'],
            'to_location' => $data['to_location'],
            'moved_date' => $data['moved_date'],
            'pic_name' => $data['pic_name'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.movement.created', 'SarprasAssetMovement', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listProcurements(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasProcurement::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createProcurement(User $user, array $data, Request $request): SarprasProcurement
    {
        $item = SarprasProcurement::create([
            'school_id' => $user->school_id,
            'request_no' => 'SRP-PGD-'.date('Y').'-'.strtoupper(Str::random(5)),
            'item_name' => $data['item_name'],
            'category' => $data['category'] ?? 'Umum',
            'quantity' => $data['quantity'] ?? 1,
            'estimated_cost' => $data['estimated_cost'] ?? 0,
            'status' => $data['status'] ?? 'diajukan',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.procurement.created', 'SarprasProcurement', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listDisposals(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasDisposal::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('effective_date')
            ->paginate(20);
    }

    public function createDisposal(User $user, array $data, Request $request): SarprasDisposal
    {
        $item = SarprasDisposal::create([
            'school_id' => $user->school_id,
            'asset_code' => $data['asset_code'] ?? null,
            'asset_name' => $data['asset_name'],
            'action_type' => $data['action_type'] ?? 'penyusutan',
            'acquisition_value' => $data['acquisition_value'] ?? 0,
            'book_value' => $data['book_value'] ?? 0,
            'effective_date' => $data['effective_date'],
            'reason' => $data['reason'] ?? null,
            'status' => 'selesai',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.disposal.created', 'SarprasDisposal', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function getConditionReport(User $user): array
    {
        $schoolId = $this->schoolScope($user);
        $assetBase = Asset::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $roomBase = SarprasRoom::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        return [
            'assets_total' => (clone $assetBase)->count(),
            'assets_good' => (clone $assetBase)->where('asset_condition', 'baik')->count(),
            'assets_damaged' => (clone $assetBase)->whereIn('asset_condition', ['rusak_ringan', 'rusak_berat'])->count(),
            'rooms_total' => (clone $roomBase)->count(),
            'active_loans' => SarprasAssetLoan::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('status', 'dipinjam')->count(),
            'procurements_pending' => SarprasProcurement::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('status', 'diajukan')->count(),
        ];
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
