<?php

namespace App\Services\Facilities;

use App\Models\Asset;
use App\Models\AuditLog;
use App\Models\Room;
use App\Models\SarprasAssetLoan;
use App\Models\SarprasAssetMovement;
use App\Models\SarprasDisposal;
use App\Models\SarprasProcurement;
use App\Models\SarprasRoom;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class SarprasWorkspaceService
{
    private const ASSET_CATEGORY_KEYWORDS = [
        'perangkat-it' => ['perangkat it', 'it', 'komputer', 'laptop', 'pc', 'proyektor', 'elektronik', 'jaringan', 'wifi', 'cbt'],
        'meja-kursi' => ['mebeler', 'meja', 'kursi', 'furniture', 'perabot'],
        'peralatan-olahraga' => ['olahraga', 'pjok', 'sport', 'bola', 'matras', 'net'],
        'peralatan-kantor' => ['kantor', 'atk', 'printer', 'fotokopi', 'lemari', 'administrasi'],
    ];

    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data sarpras tidak ditemukan untuk sekolah Anda.');
        }
    }

    public function listMasterRooms(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        return Room::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('code')
            ->get(['id', 'code', 'name', 'room_type', 'capacity'])
            ->toArray();
    }

    public function listAssetsByCategory(
        User $user,
        ?string $category = null,
        ?string $search = null,
        ?string $condition = null
    ) {
        $schoolId = $this->schoolScope($user);

        return Asset::query()
            ->with('room:id,code,name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($category, function ($q, string $cat) {
                $slug = strtolower(trim($cat));
                $keywords = self::ASSET_CATEGORY_KEYWORDS[$slug] ?? [$slug];

                $q->where(function ($sub) use ($keywords) {
                    foreach ($keywords as $kw) {
                        $sub->orWhereRaw('LOWER(category) LIKE ?', ['%'.strtolower($kw).'%']);
                    }
                });
            })
            ->when($condition, fn ($q, string $cond) => $q->where('asset_condition', $cond))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(asset_code) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(brand, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(model, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderBy('name')
            ->limit(150)
            ->get();
    }

    public function createAsset(User $user, array $data, Request $request): Asset
    {
        $schoolId = $this->schoolScope($user);

        if (! empty($data['room_id'])) {
            $room = Room::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->find($data['room_id']);
            if (! $room) {
                throw new HttpException(404, 'Ruangan tidak ditemukan untuk sekolah Anda.');
            }
        }

        $assetCode = ! empty($data['asset_code'])
            ? strtoupper(trim($data['asset_code']))
            : 'AST-'.date('Y').'-'.strtoupper(Str::random(6));

        $asset = Asset::create([
            'school_id' => $user->school_id,
            'room_id' => $data['room_id'] ?? null,
            'asset_code' => $assetCode,
            'name' => $data['name'],
            'category' => $data['category'],
            'brand' => $data['brand'] ?? null,
            'model' => $data['model'] ?? null,
            'serial_number' => $data['serial_number'] ?? null,
            'asset_condition' => $data['asset_condition'] ?? 'baik',
            'acquired_at' => $data['acquired_at'] ?? now()->toDateString(),
            'notes' => $data['notes'] ?? null,
        ]);

        $fresh = $asset->fresh('room:id,code,name');
        $this->logAudit($user->id, 'sarpras.asset.created', 'Asset', $asset->id, null, $asset->toArray(), $request);

        return $fresh;
    }

    public function updateAsset(User $user, string $id, array $data, Request $request): Asset
    {
        $asset = Asset::findOrFail($id);
        $this->assertSameSchool($user, $asset->school_id);

        if (! empty($data['room_id'])) {
            $schoolId = $this->schoolScope($user);
            $room = Room::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->find($data['room_id']);
            if (! $room) {
                throw new HttpException(404, 'Ruangan tidak ditemukan untuk sekolah Anda.');
            }
        }

        $old = $asset->toArray();
        $asset->update(array_filter([
            'room_id' => array_key_exists('room_id', $data) ? $data['room_id'] : $asset->room_id,
            'asset_code' => ! empty($data['asset_code']) ? strtoupper(trim($data['asset_code'])) : $asset->asset_code,
            'name' => $data['name'] ?? $asset->name,
            'category' => $data['category'] ?? $asset->category,
            'brand' => array_key_exists('brand', $data) ? $data['brand'] : $asset->brand,
            'model' => array_key_exists('model', $data) ? $data['model'] : $asset->model,
            'serial_number' => array_key_exists('serial_number', $data) ? $data['serial_number'] : $asset->serial_number,
            'asset_condition' => $data['asset_condition'] ?? $asset->asset_condition,
            'acquired_at' => array_key_exists('acquired_at', $data) ? $data['acquired_at'] : $asset->acquired_at,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $asset->notes,
        ], fn () => true));

        $fresh = $asset->fresh('room:id,code,name');
        $this->logAudit($user->id, 'sarpras.asset.updated', 'Asset', $asset->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteAsset(User $user, string $id, Request $request): void
    {
        $asset = Asset::findOrFail($id);
        $this->assertSameSchool($user, $asset->school_id);

        $old = $asset->toArray();
        $asset->delete();

        $this->logAudit($user->id, 'sarpras.asset.deleted', 'Asset', $id, $old, null, $request);
    }

    public function listRooms(
        User $user,
        ?string $roomType = null,
        ?string $search = null,
        ?string $condition = null
    ) {
        $schoolId = $this->schoolScope($user);

        return SarprasRoom::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($roomType, fn ($q) => $q->where('room_type', $roomType))
            ->when($condition, fn ($q) => $q->where('condition', $condition))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(code) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(building_name, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(pic_name, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderBy('code')
            ->get();
    }

    public function createRoom(User $user, array $data, Request $request): SarprasRoom
    {
        $item = SarprasRoom::create([
            'school_id' => $user->school_id,
            'code' => strtoupper(trim($data['code'])),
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

    public function updateRoom(User $user, string $id, array $data, Request $request): SarprasRoom
    {
        $room = SarprasRoom::findOrFail($id);
        $this->assertSameSchool($user, $room->school_id);

        $old = $room->toArray();
        $room->update([
            'code' => isset($data['code']) ? strtoupper(trim($data['code'])) : $room->code,
            'name' => $data['name'] ?? $room->name,
            'room_type' => $data['room_type'] ?? $room->room_type,
            'building_name' => array_key_exists('building_name', $data) ? $data['building_name'] : $room->building_name,
            'capacity' => $data['capacity'] ?? $room->capacity,
            'condition' => $data['condition'] ?? $room->condition,
            'pic_name' => array_key_exists('pic_name', $data) ? $data['pic_name'] : $room->pic_name,
        ]);

        $fresh = $room->fresh();
        $this->logAudit($user->id, 'sarpras.room.updated', 'SarprasRoom', $room->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteRoom(User $user, string $id, Request $request): void
    {
        $room = SarprasRoom::findOrFail($id);
        $this->assertSameSchool($user, $room->school_id);

        $old = $room->toArray();
        $room->delete();

        $this->logAudit($user->id, 'sarpras.room.deleted', 'SarprasRoom', $id, $old, null, $request);
    }

    public function listLoans(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasAssetLoan::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(loan_no) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(asset_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(borrower_name) LIKE ?', [$term]);
                });
            })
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
        $this->assertSameSchool($user, $loan->school_id);

        if ($loan->status === 'dikembalikan') {
            throw new HttpException(422, 'Barang pinjaman ini sudah tercatat dikembalikan.');
        }

        $old = $loan->toArray();
        $loan->update(['status' => 'dikembalikan', 'return_date' => now()->toDateString()]);
        $fresh = $loan->fresh();
        $this->logAudit($user->id, 'sarpras.loan.returned', 'SarprasAssetLoan', $loan->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteLoan(User $user, string $id, Request $request): void
    {
        $loan = SarprasAssetLoan::findOrFail($id);
        $this->assertSameSchool($user, $loan->school_id);

        $old = $loan->toArray();
        $loan->delete();

        $this->logAudit($user->id, 'sarpras.loan.deleted', 'SarprasAssetLoan', $id, $old, null, $request);
    }

    public function listMovements(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasAssetMovement::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(asset_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(asset_code, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(from_location) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(to_location) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('moved_date')
            ->paginate(20);
    }

    public function createMovement(User $user, array $data, Request $request): SarprasAssetMovement
    {
        $schoolId = $this->schoolScope($user);

        return DB::transaction(function () use ($user, $schoolId, $data, $request) {
            $asset = null;
            if (! empty($data['asset_code'])) {
                $code = strtoupper(trim($data['asset_code']));
                $asset = Asset::query()->where('asset_code', $code)->first();
                if ($asset) {
                    $this->assertSameSchool($user, $asset->school_id);
                }
            }

            $toRoom = null;
            if (! empty($data['to_room_id'])) {
                $toRoom = Room::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->find($data['to_room_id']);
                if (! $toRoom) {
                    throw new HttpException(404, 'Ruangan tujuan tidak ditemukan untuk sekolah Anda.');
                }
            }

            $item = SarprasAssetMovement::create([
                'school_id' => $user->school_id,
                'asset_code' => ! empty($data['asset_code']) ? strtoupper(trim($data['asset_code'])) : null,
                'asset_name' => $data['asset_name'] ?: ($asset?->name ?? ''),
                'from_location' => $data['from_location'],
                'to_location' => $toRoom ? "{$toRoom->code} - {$toRoom->name}" : $data['to_location'],
                'moved_date' => $data['moved_date'],
                'pic_name' => $data['pic_name'] ?? null,
                'created_by' => $user->id,
            ]);

            if ($asset) {
                $asset->update([
                    'room_id' => $toRoom?->id ?? $asset->room_id,
                    'notes' => trim(($asset->notes ? $asset->notes."\n" : '')."[Mutasi {$data['moved_date']}] {$data['from_location']} -> {$item->to_location}"),
                ]);
            }

            $this->logAudit($user->id, 'sarpras.movement.created', 'SarprasAssetMovement', $item->id, null, $item->toArray(), $request);

            return $item;
        });
    }

    public function deleteMovement(User $user, string $id, Request $request): void
    {
        $item = SarprasAssetMovement::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->delete();

        $this->logAudit($user->id, 'sarpras.movement.deleted', 'SarprasAssetMovement', $id, $old, null, $request);
    }

    public function listProcurements(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasProcurement::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(request_no) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(item_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(category) LIKE ?', [$term]);
                });
            })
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
            'status' => 'diajukan',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'sarpras.procurement.created', 'SarprasProcurement', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateProcurement(User $user, string $id, array $data, Request $request): SarprasProcurement
    {
        $item = SarprasProcurement::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->update([
            'item_name' => $data['item_name'] ?? $item->item_name,
            'category' => $data['category'] ?? $item->category,
            'quantity' => $data['quantity'] ?? $item->quantity,
            'estimated_cost' => $data['estimated_cost'] ?? $item->estimated_cost,
            'status' => $data['status'] ?? $item->status,
        ]);

        $fresh = $item->fresh();
        $this->logAudit($user->id, 'sarpras.procurement.updated', 'SarprasProcurement', $item->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteProcurement(User $user, string $id, Request $request): void
    {
        $item = SarprasProcurement::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->delete();

        $this->logAudit($user->id, 'sarpras.procurement.deleted', 'SarprasProcurement', $id, $old, null, $request);
    }

    public function listDisposals(User $user, ?string $search = null, ?string $actionType = null)
    {
        $schoolId = $this->schoolScope($user);

        return SarprasDisposal::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($actionType, fn ($q) => $q->where('action_type', $actionType))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(asset_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(asset_code, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('effective_date')
            ->paginate(20);
    }

    public function createDisposal(User $user, array $data, Request $request): SarprasDisposal
    {
        $acqValue = (float) ($data['acquisition_value'] ?? 0);
        $bookValue = (float) ($data['book_value'] ?? 0);

        if ($acqValue > 0 && $bookValue > $acqValue) {
            throw new HttpException(422, 'Nilai buku tidak boleh lebih besar dari nilai perolehan.');
        }

        return DB::transaction(function () use ($user, $data, $acqValue, $bookValue, $request) {
            $asset = null;
            if (! empty($data['asset_code'])) {
                $code = strtoupper(trim($data['asset_code']));
                $asset = Asset::query()->where('asset_code', $code)->first();
                if ($asset) {
                    $this->assertSameSchool($user, $asset->school_id);
                }
            }

            $actionType = $data['action_type'] ?? 'penyusutan';
            $item = SarprasDisposal::create([
                'school_id' => $user->school_id,
                'asset_code' => ! empty($data['asset_code']) ? strtoupper(trim($data['asset_code'])) : null,
                'asset_name' => $data['asset_name'] ?: ($asset?->name ?? ''),
                'action_type' => $actionType,
                'acquisition_value' => $acqValue,
                'book_value' => $bookValue,
                'effective_date' => $data['effective_date'],
                'reason' => $data['reason'] ?? null,
                'status' => 'selesai',
                'created_by' => $user->id,
            ]);

            if ($asset && $actionType === 'penghapusan') {
                $asset->update([
                    'asset_condition' => 'rusak_berat',
                    'notes' => trim(($asset->notes ? $asset->notes."\n" : '')."[Penghapusan {$data['effective_date']}] ".($data['reason'] ?? 'Dihapusbukukan')),
                ]);
            }

            $this->logAudit($user->id, 'sarpras.disposal.created', 'SarprasDisposal', $item->id, null, $item->toArray(), $request);

            return $item;
        });
    }

    public function deleteDisposal(User $user, string $id, Request $request): void
    {
        $item = SarprasDisposal::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->delete();

        $this->logAudit($user->id, 'sarpras.disposal.deleted', 'SarprasDisposal', $id, $old, null, $request);
    }

    public function getConditionReport(User $user): array
    {
        $schoolId = $this->schoolScope($user);
        $assetBase = Asset::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $roomBase = SarprasRoom::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        $good = (clone $assetBase)->where('asset_condition', 'baik')->count();
        $minorDamaged = (clone $assetBase)->where('asset_condition', 'rusak_ringan')->count();
        $heavyDamaged = (clone $assetBase)->where('asset_condition', 'rusak_berat')->count();

        $byCategory = Asset::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(
                'category',
                DB::raw('COUNT(*) as total_units'),
                DB::raw("SUM(CASE WHEN asset_condition = 'baik' THEN 1 ELSE 0 END) as baik_count"),
                DB::raw("SUM(CASE WHEN asset_condition = 'rusak_ringan' THEN 1 ELSE 0 END) as rusak_ringan_count"),
                DB::raw("SUM(CASE WHEN asset_condition = 'rusak_berat' THEN 1 ELSE 0 END) as rusak_berat_count")
            )
            ->groupBy('category')
            ->orderBy('category')
            ->get()
            ->map(fn ($row) => [
                'category' => $row->category,
                'total_units' => (int) $row->total_units,
                'baik_count' => (int) $row->baik_count,
                'rusak_ringan_count' => (int) $row->rusak_ringan_count,
                'rusak_berat_count' => (int) $row->rusak_berat_count,
            ])
            ->values()
            ->all();

        return [
            'assets_total' => $good + $minorDamaged + $heavyDamaged,
            'assets_good' => $good,
            'assets_minor_damaged' => $minorDamaged,
            'assets_heavy_damaged' => $heavyDamaged,
            'assets_damaged' => $minorDamaged + $heavyDamaged,
            'rooms_total' => (clone $roomBase)->count(),
            'active_loans' => SarprasAssetLoan::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('status', 'dipinjam')->count(),
            'procurements_pending' => SarprasProcurement::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('status', 'diajukan')->count(),
            'by_category' => $byCategory,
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
