<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Applicant;
use App\Models\Notification;
use App\Models\PPDBApplicantUniform;
use App\Models\PPDBUniformItem;
use App\Models\School;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PPDBUniformController extends Controller
{
    private function resolveSchoolId(Request $request): string
    {
        $user = $request->user();
        if (! empty($user?->school_id)) {
            return (string) $user->school_id;
        }

        if ($user) {
            $applicantSchoolId = Applicant::where('user_id', $user->id)
                ->with('wave:id,school_id')
                ->orderByDesc('created_at')
                ->first()?->wave?->school_id;
            if (! empty($applicantSchoolId)) {
                return (string) $applicantSchoolId;
            }
        }

        $school = School::first();
        if (! $school) {
            throw new HttpException(422, 'Data sekolah belum dikonfigurasi.');
        }

        return (string) $school->id;
    }

    private function assertAdminSchoolAccess(?User $actor, string $entitySchoolId): void
    {
        if (! $actor) {
            throw new HttpException(401, 'Autentikasi diperlukan.');
        }

        if ($actor->hasRole('super_admin')) {
            return;
        }

        if (empty($actor->school_id) || (string) $actor->school_id !== $entitySchoolId) {
            throw new HttpException(403, 'Akses ditolak: Data seragam berada di luar sekolah penugasan Anda.');
        }
    }

    /**
     * Daftar master item seragam SPMB (dapat dibaca panitia & pendaftar aktif).
     * GET /api/v1/ppdb/uniform-items
     */
    public function itemsIndex(Request $request): JsonResponse
    {
        $schoolId = $this->resolveSchoolId($request);
        $activeOnly = $request->boolean('active_only', false);

        $query = PPDBUniformItem::where('school_id', $schoolId)
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($activeOnly) {
            $query->where('is_active', true);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    /**
     * Tambah master item seragam baru.
     * POST /api/v1/ppdb/uniform-items
     */
    public function storeItem(Request $request): JsonResponse
    {
        $schoolId = $this->resolveSchoolId($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'code' => ['nullable', 'string', 'max:50'],
            'category' => ['nullable', 'string', 'max:80'],
            'available_sizes' => ['nullable', 'array', 'min:1'],
            'available_sizes.*' => ['string', 'max:30'],
            'target_gender' => ['nullable', 'in:all,L,P'],
            'stock_qty' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $item = PPDBUniformItem::create([
            'school_id' => $schoolId,
            'name' => trim($validated['name']),
            'code' => isset($validated['code']) && trim($validated['code']) !== '' ? trim($validated['code']) : null,
            'category' => $validated['category'] ?? 'Seragam Sekolah',
            'available_sizes' => $validated['available_sizes'] ?? ['S', 'M', 'L', 'XL', 'XXL', '3XL', 'All Size'],
            'target_gender' => $validated['target_gender'] ?? 'all',
            'stock_qty' => (int) ($validated['stock_qty'] ?? 0),
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => (int) ($validated['sort_order'] ?? ((int) PPDBUniformItem::where('school_id', $schoolId)->max('sort_order') + 1)),
        ]);

        return response()->json([
            'message' => 'Item seragam berhasil ditambahkan.',
            'data' => $item,
        ], 201);
    }

    /**
     * Perbarui master item seragam.
     * PATCH /api/v1/ppdb/uniform-items/{id}
     */
    public function updateItem(Request $request, string $id): JsonResponse
    {
        $item = PPDBUniformItem::findOrFail($id);
        $this->assertAdminSchoolAccess($request->user(), (string) $item->school_id);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'code' => ['nullable', 'string', 'max:50'],
            'category' => ['nullable', 'string', 'max:80'],
            'available_sizes' => ['nullable', 'array', 'min:1'],
            'available_sizes.*' => ['string', 'max:30'],
            'target_gender' => ['nullable', 'in:all,L,P'],
            'stock_qty' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $item->update([
            'name' => array_key_exists('name', $validated) ? trim($validated['name']) : $item->name,
            'code' => array_key_exists('code', $validated)
                ? (isset($validated['code']) && trim($validated['code']) !== '' ? trim($validated['code']) : null)
                : $item->code,
            'category' => array_key_exists('category', $validated) ? ($validated['category'] ?? 'Seragam Sekolah') : $item->category,
            'available_sizes' => array_key_exists('available_sizes', $validated) ? ($validated['available_sizes'] ?? $item->available_sizes) : $item->available_sizes,
            'target_gender' => array_key_exists('target_gender', $validated) ? ($validated['target_gender'] ?? 'all') : $item->target_gender,
            'stock_qty' => array_key_exists('stock_qty', $validated) ? (int) ($validated['stock_qty'] ?? 0) : $item->stock_qty,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $item->is_active,
            'sort_order' => array_key_exists('sort_order', $validated) ? (int) ($validated['sort_order'] ?? 0) : $item->sort_order,
        ]);

        return response()->json([
            'message' => 'Item seragam berhasil diperbarui.',
            'data' => $item->fresh(),
        ]);
    }

    /**
     * Hapus master item seragam.
     * DELETE /api/v1/ppdb/uniform-items/{id}
     */
    public function destroyItem(Request $request, string $id): JsonResponse
    {
        $item = PPDBUniformItem::findOrFail($id);
        $this->assertAdminSchoolAccess($request->user(), (string) $item->school_id);

        $item->delete();

        return response()->json([
            'message' => 'Item seragam berhasil dihapus.',
        ]);
    }

    /**
     * Daftar distribusi seragam pendaftar + Rekap Kebutuhan & Kekurangan per item/ukuran.
     * GET /api/v1/ppdb/uniform-distributions
     */
    public function distributions(Request $request): JsonResponse
    {
        $schoolId = $this->resolveSchoolId($request);
        $search = trim((string) $request->query('search', ''));
        $waveId = $request->query('wave_id');
        $deliveryFilter = $request->query('delivery_status'); // all | complete | incomplete

        $items = PPDBUniformItem::where('school_id', $schoolId)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        $activeItems = $items->where('is_active', true)->values();

        $applicantsQuery = Applicant::with([
            'wave',
            'reRegistration',
            'uniforms.uniformItem',
            'uniforms.deliveredByUser',
            'convertedStudent',
        ])
            ->whereHas('wave', function ($q) use ($schoolId) {
                $q->where('school_id', $schoolId);
            })
            ->where(function ($q) {
                $q->whereIn('status', ['selected', 're_registration_submitted', 'accepted_final', 'enrolled'])
                    ->orWhereHas('reRegistration')
                    ->orWhereHas('uniforms');
            })
            ->orderBy('full_name');

        if ($waveId) {
            $applicantsQuery->where('wave_id', $waveId);
        }

        if ($search !== '') {
            $like = "%{$search}%";
            $applicantsQuery->where(function ($q) use ($like) {
                $q->where('full_name', 'ilike', $like)
                    ->orWhere('registration_no', 'ilike', $like)
                    ->orWhere('nisn', 'ilike', $like);
            });
        }

        $applicants = $applicantsQuery->get();

        // Build per-item & per-size shortage recap
        $itemRecaps = [];
        foreach ($activeItems as $item) {
            $bySize = [];
            $totalNeeded = 0;
            $totalDelivered = 0;
            $pendingSizeSelection = 0;

            foreach ($applicants as $applicant) {
                if (! $this->itemAppliesToGender($item->target_gender, $applicant->gender)) {
                    continue;
                }

                $record = $applicant->uniforms->firstWhere('uniform_item_id', $item->id);
                $qty = $record ? max(1, (int) $record->quantity) : 1;
                $sizeKey = ($record && $record->size) ? (string) $record->size : 'Belum Pilih Ukuran';

                if ($sizeKey === 'Belum Pilih Ukuran') {
                    $pendingSizeSelection += $qty;
                }

                if (! isset($bySize[$sizeKey])) {
                    $bySize[$sizeKey] = [
                        'size' => $sizeKey,
                        'needed_qty' => 0,
                        'delivered_qty' => 0,
                        'shortage_qty' => 0,
                    ];
                }

                $bySize[$sizeKey]['needed_qty'] += $qty;
                $totalNeeded += $qty;

                if ($record && $record->is_delivered) {
                    $bySize[$sizeKey]['delivered_qty'] += $qty;
                    $totalDelivered += $qty;
                }
            }

            foreach ($bySize as &$row) {
                $row['shortage_qty'] = max(0, $row['needed_qty'] - $row['delivered_qty']);
            }
            unset($row);

            $itemRecaps[] = [
                'uniform_item_id' => $item->id,
                'name' => $item->name,
                'code' => $item->code,
                'category' => $item->category,
                'target_gender' => $item->target_gender,
                'stock_qty' => (int) $item->stock_qty,
                'needed_qty' => $totalNeeded,
                'delivered_qty' => $totalDelivered,
                'shortage_qty' => max(0, $totalNeeded - $totalDelivered),
                'stock_gap_qty' => max(0, max(0, $totalNeeded - $totalDelivered) - (int) $item->stock_qty),
                'pending_size_selection_qty' => $pendingSizeSelection,
                'by_size' => array_values($bySize),
            ];
        }

        $rows = $applicants->map(function (Applicant $applicant) use ($activeItems) {
            $applicableItems = $activeItems->filter(
                fn (PPDBUniformItem $item) => $this->itemAppliesToGender($item->target_gender, $applicant->gender)
            )->values();

            $uniformEntries = $applicableItems->map(function (PPDBUniformItem $item) use ($applicant) {
                $existing = $applicant->uniforms->firstWhere('uniform_item_id', $item->id);

                return [
                    'uniform_item_id' => $item->id,
                    'item_name' => $item->name,
                    'item_code' => $item->code,
                    'category' => $item->category,
                    'available_sizes' => $item->available_sizes ?? [],
                    'record_id' => $existing?->id,
                    'size' => $existing?->size,
                    'quantity' => $existing?->quantity ?? 1,
                    'is_delivered' => (bool) ($existing?->is_delivered ?? false),
                    'delivered_at' => $existing?->delivered_at?->toIso8601String(),
                    'delivered_by_name' => $existing?->deliveredByUser?->name,
                    'received_by_name' => $existing?->received_by_name,
                    'notes' => $existing?->notes,
                ];
            })->values();

            $deliveredCount = $uniformEntries->where('is_delivered', true)->count();
            $totalCount = $uniformEntries->count();

            return [
                'applicant_id' => $applicant->id,
                'student_id' => $applicant->student_id,
                'registration_no' => $applicant->registration_no,
                'full_name' => $applicant->full_name,
                'gender' => $applicant->gender,
                'status' => $applicant->status,
                'program_choice' => $applicant->program_choice,
                'wave_name' => $applicant->wave?->name,
                'uniform_paid_verified' => (bool) ($applicant->reRegistration?->uniform_paid_verified ?? false),
                'uniform_receipt_no' => $applicant->reRegistration?->uniform_receipt_no,
                'delivered_count' => $deliveredCount,
                'total_items_count' => $totalCount,
                'is_all_delivered' => $totalCount > 0 && $deliveredCount === $totalCount,
                'items' => $uniformEntries,
            ];
        });

        if ($deliveryFilter === 'complete') {
            $rows = $rows->filter(fn (array $row) => $row['is_all_delivered'])->values();
        } elseif ($deliveryFilter === 'incomplete') {
            $rows = $rows->filter(fn (array $row) => ! $row['is_all_delivered'])->values();
        } else {
            $rows = $rows->values();
        }

        return response()->json([
            'data' => [
                'items' => $items,
                'applicants' => $rows,
                'recap' => $itemRecaps,
                'totals' => [
                    'applicants_count' => $applicants->count(),
                    'uniform_paid_count' => $applicants->filter(fn (Applicant $a) => (bool) ($a->reRegistration?->uniform_paid_verified))->count(),
                    'total_needed_qty' => collect($itemRecaps)->sum('needed_qty'),
                    'total_delivered_qty' => collect($itemRecaps)->sum('delivered_qty'),
                    'total_shortage_qty' => collect($itemRecaps)->sum('shortage_qty'),
                ],
            ],
        ]);
    }

    /**
     * Perbarui ukuran & status penyerahan item seragam (checklist ke Orang Tua).
     * PATCH /api/v1/ppdb/applications/{id}/uniforms
     */
    public function updateApplicantUniforms(Request $request, string $id): JsonResponse
    {
        $applicant = Applicant::with(['wave', 'convertedStudent.guardians'])->findOrFail($id);
        $schoolId = (string) ($applicant->wave?->school_id ?: School::first()?->id ?: $this->resolveSchoolId($request));
        $this->assertAdminSchoolAccess($request->user(), $schoolId);

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.uniform_item_id' => ['required', 'uuid'],
            'items.*.size' => ['nullable', 'string', 'max:30'],
            'items.*.quantity' => ['nullable', 'integer', 'min:1', 'max:20'],
            'items.*.is_delivered' => ['required', 'boolean'],
            'items.*.received_by_name' => ['nullable', 'string', 'max:150'],
            'items.*.notes' => ['nullable', 'string', 'max:300'],
        ]);

        $actor = $request->user();
        $newlyDeliveredNames = [];

        DB::transaction(function () use ($validated, $applicant, $schoolId, $actor, &$newlyDeliveredNames) {
            foreach ($validated['items'] as $entry) {
                $item = PPDBUniformItem::where('school_id', $schoolId)
                    ->findOrFail($entry['uniform_item_id']);

                $existing = PPDBApplicantUniform::where('applicant_id', $applicant->id)
                    ->where('uniform_item_id', $item->id)
                    ->first();

                $wasDelivered = (bool) ($existing?->is_delivered ?? false);
                $isDelivered = (bool) $entry['is_delivered'];

                $deliveredAt = $existing?->delivered_at;
                $deliveredBy = $existing?->delivered_by;

                if ($isDelivered && ! $wasDelivered) {
                    $deliveredAt = now();
                    $deliveredBy = $actor?->id;
                    $newlyDeliveredNames[] = $item->name;
                } elseif (! $isDelivered) {
                    $deliveredAt = null;
                    $deliveredBy = null;
                }

                PPDBApplicantUniform::updateOrCreate(
                    [
                        'applicant_id' => $applicant->id,
                        'uniform_item_id' => $item->id,
                    ],
                    [
                        'school_id' => $schoolId,
                        'student_id' => $applicant->student_id,
                        'size' => array_key_exists('size', $entry) ? ($entry['size'] ?: null) : $existing?->size,
                        'quantity' => (int) ($entry['quantity'] ?? ($existing?->quantity ?? 1)),
                        'is_delivered' => $isDelivered,
                        'delivered_at' => $deliveredAt,
                        'delivered_by' => $deliveredBy,
                        'received_by_name' => array_key_exists('received_by_name', $entry)
                            ? ($entry['received_by_name'] ?: null)
                            : $existing?->received_by_name,
                        'notes' => array_key_exists('notes', $entry)
                            ? ($entry['notes'] ?: null)
                            : $existing?->notes,
                    ]
                );
            }
        });

        if (! empty($newlyDeliveredNames)) {
            $summaryText = implode(', ', array_slice($newlyDeliveredNames, 0, 4));
            if (count($newlyDeliveredNames) > 4) {
                $summaryText .= ' dan lainnya';
            }

            $recipientUserIds = collect([$applicant->user_id])
                ->merge($applicant->convertedStudent?->guardians?->pluck('user_id') ?? [])
                ->filter()
                ->unique();

            foreach ($recipientUserIds as $userId) {
                Notification::create([
                    'user_id' => $userId,
                    'notif_type' => 'ppdb.uniform_delivered',
                    'title' => 'Seragam Telah Diterimakan',
                    'body' => "Item seragam untuk {$applicant->full_name} ({$summaryText}) telah ditandai diterima oleh Orang Tua/Wali.",
                    'data' => [
                        'applicant_id' => $applicant->id,
                        'delivered_items' => $newlyDeliveredNames,
                    ],
                ]);
            }
        }

        return response()->json([
            'message' => 'Status penerimaan seragam berhasil diperbarui.',
            'data' => PPDBApplicantUniform::with(['uniformItem', 'deliveredByUser'])
                ->where('applicant_id', $applicant->id)
                ->get(),
        ]);
    }

    private function itemAppliesToGender(?string $targetGender, ?string $applicantGender): bool
    {
        if (! $targetGender || $targetGender === 'all') {
            return true;
        }
        if (! $applicantGender) {
            return true;
        }

        $normalized = strtoupper(substr(trim($applicantGender), 0, 1));
        if ($normalized === 'M') {
            $normalized = 'L';
        } elseif ($normalized === 'F') {
            $normalized = 'P';
        }

        return $normalized === strtoupper($targetGender);
    }
}
