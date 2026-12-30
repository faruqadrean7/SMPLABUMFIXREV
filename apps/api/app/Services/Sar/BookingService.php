<?php

namespace App\Services\Sar;

use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Facility;
use App\Models\School;
use App\Models\User;
use App\Support\PaginationHelper;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class BookingService
{
    /**
     * Parse timestamp input preserving explicit timezone/offset (e.g. Z, +07:00)
     * and normalize to the application timezone (Asia/Jakarta) once.
     */
    public static function parseAppTimestamp(string $value): Carbon
    {
        $appTimezone = (string) config('app.timezone', 'Asia/Jakarta');

        return Carbon::parse($value, $appTimezone)->setTimezone($appTimezone);
    }

    /**
     * BE-SAR-01: Cek ketersediaan fasilitas real-time.
     */
    public function checkAvailability(array $params, ?Request $request = null): array
    {
        $facilityId = $params['facility_id'];
        $facility = Facility::with('room')->findOrFail($facilityId);

        $user = $request?->user();
        $this->assertFacilitySchoolAccess($user, $facility);

        // Validasi status kelayakan penggunaan fasilitas
        $isEligible = $facility->is_active && $facility->status === 'tersedia';

        $query = Booking::where('facility_id', $facilityId)
            ->where('status', 'disetujui')
            ->orderBy('start_at', 'asc');

        $isAvailable = $isEligible;
        $conflicts = [];

        if (! empty($params['start_at']) && ! empty($params['end_at'])) {
            $startAt = self::parseAppTimestamp((string) $params['start_at']);
            $endAt = self::parseAppTimestamp((string) $params['end_at']);

            $conflicts = (clone $query)->where('start_at', '<', $endAt)
                ->where('end_at', '>', $startAt)
                ->with(['requester:id,username'])
                ->get();

            if (! $conflicts->isEmpty()) {
                $isAvailable = false;
            }
        }

        $dayBookings = [];
        if (! empty($params['date'])) {
            $date = self::parseAppTimestamp((string) $params['date']);
            $dayBookings = (clone $query)
                ->whereBetween('start_at', [$date->copy()->startOfDay(), $date->copy()->endOfDay()])
                ->with(['requester:id,username'])
                ->get();
        }

        return [
            'facility' => [
                'id' => $facility->id,
                'name' => $facility->name,
                'code' => $facility->code,
                'facility_type' => $facility->facility_type,
                'capacity' => $facility->capacity,
                'requires_approval' => $facility->requires_approval,
                'is_active' => $facility->is_active,
                'status' => $facility->status,
                'is_eligible' => $isEligible,
            ],
            'is_available' => $isAvailable,
            'is_eligible' => $isEligible,
            'eligibility_message' => ! $isEligible
                ? 'Fasilitas saat ini nonaktif atau sedang dalam masa pemeliharaan sehingga tidak dapat dipesan.'
                : null,
            'conflicts' => $conflicts,
            'day_bookings' => $dayBookings,
        ];
    }

    /**
     * BE-SAR-01: Ambil daftar peminjaman fasilitas dengan peranan, multi-tenant scoping, dan privacy masking.
     */
    public function listBookings(array $filters, Request $request): LengthAwarePaginator
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $isManager = $this->isManager($user);
        $isCalendarView = ($filters['view'] ?? null) === 'calendar';

        $query = Booking::with(['facility.room', 'requester', 'decider', 'items.facility'])
            ->orderBy('start_at', 'desc');

        // Multi-tenant school isolation
        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where(function ($q) use ($user) {
                    $q->where('school_id', $user->school_id)
                        ->orWhere(function ($sq) use ($user) {
                            $sq->whereNull('school_id')
                                ->whereHas('facility', fn ($fq) => $fq->where('school_id', $user->school_id)->orWhereNull('school_id'));
                        });
                });
            } elseif (School::query()->exists()) {
                $query->whereRaw('1 = 0');
            } else {
                $query->whereNull('school_id')
                    ->whereHas('facility', fn ($fq) => $fq->whereNull('school_id'));
            }
        }

        // Pengguna non-manager hanya melihat miliknya sendiri kecuali pada tampilan kalender
        if (! $isManager && ! $isCalendarView) {
            $query->where('requested_by', $user->id);
        }

        if (! empty($filters['facility_id'])) {
            $query->where('facility_id', $filters['facility_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['from_date'])) {
            $fromAt = self::parseAppTimestamp((string) $filters['from_date'])->startOfDay();
            $query->where('start_at', '>=', $fromAt);
        }

        if (! empty($filters['to_date'])) {
            $toAt = self::parseAppTimestamp((string) $filters['to_date'])->endOfDay();
            $query->where('start_at', '<=', $toAt);
        }

        if (! empty($filters['search'])) {
            $kw = '%'.trim((string) $filters['search']).'%';
            $query->where(function ($q) use ($kw) {
                $q->whereIlike('purpose', $kw)
                    ->orWhereHas('facility', fn ($fq) => $fq->whereIlike('name', $kw));
            });
        }

        $paginator = $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 15));

        // Privacy masking untuk tampilan kalender oleh pengguna umum (non-manager & bukan pemohon)
        if (! $isManager && $isCalendarView) {
            $paginator->getCollection()->transform(function ($booking) use ($user) {
                if ($booking->requested_by !== $user->id) {
                    $booking->purpose = '[Kegiatan Terjadwal]';
                    $booking->decision_notes = null;
                }

                return $booking;
            });
        }

        return $paginator;
    }

    /**
     * BE-SAR-01: Ambil detail peminjaman dengan validasi akses dan multi-tenant anti-IDOR.
     */
    public function getBooking(string $id, Request $request): Booking
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $booking = Booking::with(['facility.room', 'requester', 'decider', 'items.facility'])
            ->findOrFail($id);

        $this->assertBookingSchoolAccess($user, $booking);

        if (! $this->isManager($user) && $booking->requested_by !== $user->id) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki akses melihat detail peminjaman ini.');
        }

        return $booking;
    }

    /**
     * BE-SAR-01: Pengajuan peminjaman fasilitas dengan validasi kelayakan dan deteksi bentrok jadwal.
     */
    public function createBooking(array $data, Request $request): Booking
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $facility = Facility::findOrFail($data['facility_id']);

        // Multi-tenant check
        $this->assertFacilitySchoolAccess($user, $facility);

        // Validasi kelayakan: Fasilitas nonaktif atau pemeliharaan dilarang dipesan
        if (! $facility->is_active || $facility->status !== 'tersedia') {
            throw new HttpException(422, 'Fasilitas sedang nonaktif atau dalam masa pemeliharaan sehingga tidak dapat dipesan.');
        }

        $startAt = self::parseAppTimestamp((string) $data['start_at']);
        $endAt = self::parseAppTimestamp((string) $data['end_at']);

        if ($startAt->gte($endAt)) {
            throw new HttpException(422, 'Waktu mulai harus lebih awal dari waktu selesai peminjaman.');
        }

        $booking = DB::transaction(function () use ($facility, $user, $startAt, $endAt, $data) {
            // Serialize concurrent booking writes per facility to prevent phantom double-booking under PostgreSQL MVCC.
            $lockedFacility = Facility::where('id', $facility->id)->lockForUpdate()->firstOrFail();

            if (! $lockedFacility->is_active || $lockedFacility->status !== 'tersedia') {
                throw new HttpException(422, 'Fasilitas sedang nonaktif atau dalam masa pemeliharaan sehingga tidak dapat dipesan.');
            }

            $initialStatus = $lockedFacility->requires_approval ? 'diajukan' : 'disetujui';
            $schoolId = $lockedFacility->school_id ?? $user->school_id ?? null;

            // Deteksi bentrok jadwal dengan peminjaman yang telah disetujui (pessimistic lock)
            $conflict = Booking::where('facility_id', $lockedFacility->id)
                ->where('status', 'disetujui')
                ->where('start_at', '<', $endAt)
                ->where('end_at', '>', $startAt)
                ->lockForUpdate()
                ->exists();

            if ($conflict) {
                throw new HttpException(422, 'Fasilitas tidak tersedia pada jadwal yang dipilih karena telah disetujui peminjaman lain (bentrok jadwal).');
            }

            $booking = Booking::create([
                'school_id' => $schoolId,
                'facility_id' => $lockedFacility->id,
                'requested_by' => $user->id,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'purpose' => $data['purpose'],
                'attendees_count' => $data['attendees_count'] ?? null,
                'status' => $initialStatus,
                'decided_by' => $initialStatus === 'disetujui' ? $user->id : null,
            ]);

            if (! empty($data['items']) && is_array($data['items'])) {
                foreach ($data['items'] as $item) {
                    BookingItem::create([
                        'booking_id' => $booking->id,
                        'facility_id' => $item['facility_id'],
                        'quantity' => $item['quantity'] ?? 1,
                        'notes' => $item['notes'] ?? null,
                    ]);
                }
            }

            return $booking;
        });

        $this->logAudit($user->id, 'booking.create', 'bookings', $booking->id, null, $booking->toArray(), $request);

        return $booking->fresh(['facility.room', 'requester', 'items.facility']);
    }

    /**
     * BE-SAR-01: Keputusan persetujuan, penolakan, atau penyelesaian oleh staf Sarpras/Admin.
     */
    public function decideBooking(string $id, array $data, Request $request): Booking
    {
        $user = $request->user();
        $this->authorizeManage($user);

        $oldStatus = null;
        $booking = DB::transaction(function () use ($id, $data, $user, &$oldStatus) {
            // Serialize lock order globally as Facility -> Booking to prevent deadlocks with createBooking/ApprovalService.
            $facilityId = Booking::where('id', $id)->value('facility_id');
            if ($facilityId) {
                Facility::where('id', $facilityId)->lockForUpdate()->first();
            }

            // SEC-CONC-01: Pessimistic locking untuk mencegah persetujuan ganda secara bersamaan
            $booking = Booking::lockForUpdate()->findOrFail($id);

            if ($booking->facility_id && (string) $booking->facility_id !== (string) $facilityId) {
                Facility::where('id', $booking->facility_id)->lockForUpdate()->first();
            }

            $this->assertBookingSchoolAccess($user, $booking);

            if (in_array($booking->status, ['selesai', 'dibatalkan'])) {
                throw new HttpException(422, "Peminjaman dengan status {$booking->status} tidak dapat diproses lagi.");
            }

            $targetStatus = $data['status'];

            // Jika status sekarang ditolak, melarang pengubahan langsung kecuali diajukan ulang
            if ($booking->status === 'ditolak' && in_array($targetStatus, ['disetujui', 'selesai'])) {
                throw new HttpException(422, 'Peminjaman yang telah ditolak tidak dapat langsung disetujui atau diselesaikan.');
            }

            // Jika menyelesaikan peminjaman, harus berstatus disetujui terlebih dahulu
            if ($targetStatus === 'selesai' && $booking->status !== 'disetujui') {
                throw new HttpException(422, 'Hanya peminjaman dengan status disetujui yang dapat ditandai selesai.');
            }

            // Jika disetujui, pastikan tidak ada konflik jadwal yang mendahului (fasilitas sudah dikunci di atas)
            if ($targetStatus === 'disetujui') {
                $conflict = Booking::where('facility_id', $booking->facility_id)
                    ->where('id', '!=', $booking->id)
                    ->where('status', 'disetujui')
                    ->where('start_at', '<', $booking->end_at)
                    ->where('end_at', '>', $booking->start_at)
                    ->lockForUpdate()
                    ->exists();

                if ($conflict) {
                    throw new HttpException(422, 'Tidak dapat menyetujui peminjaman karena fasilitas telah dibooking jadwal lain pada jam tersebut.');
                }
            }

            $oldStatus = $booking->status;
            $booking->status = $targetStatus;
            $booking->decided_by = $user->id;
            $booking->decision_notes = $data['decision_notes'] ?? $booking->decision_notes;
            $booking->save();

            return $booking;
        });

        $this->logAudit(
            $user->id,
            'booking.decide',
            'bookings',
            $booking->id,
            ['status' => $oldStatus],
            ['status' => $booking->status, 'decision_notes' => $booking->decision_notes, 'decided_by' => $user->id],
            $request
        );

        return $booking->fresh(['facility.room', 'requester', 'decider', 'items.facility']);
    }

    /**
     * BE-SAR-01: Batalkan peminjaman oleh pemohon atau staf sarpras.
     */
    public function cancelBooking(string $id, Request $request): Booking
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $booking = Booking::findOrFail($id);

        $this->assertBookingSchoolAccess($user, $booking);

        $isOwner = $booking->requested_by === $user->id;
        $isManager = $this->isManager($user);

        if (! $isOwner && ! $isManager) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak berwenang membatalkan peminjaman ini.');
        }

        if (in_array($booking->status, ['selesai', 'dibatalkan'])) {
            throw new HttpException(422, "Peminjaman dengan status {$booking->status} tidak dapat dibatalkan.");
        }

        $oldStatus = $booking->status;
        $booking->status = 'dibatalkan';
        $booking->save();

        $this->logAudit(
            $user->id,
            'booking.cancel',
            'bookings',
            $booking->id,
            ['status' => $oldStatus],
            ['status' => 'dibatalkan'],
            $request
        );

        return $booking->fresh(['facility.room', 'requester', 'decider', 'items.facility']);
    }

    /**
     * BE-SAR-01: Ringkasan metrik statistik operasional peminjaman fasilitas.
     */
    public function getSummary(Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $facQuery = Facility::query();
        $bookQuery = Booking::query();

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $facQuery->where(function ($q) use ($user) {
                    $q->where('school_id', $user->school_id)->orWhereNull('school_id');
                });
                $bookQuery->where(function ($q) use ($user) {
                    $q->where('school_id', $user->school_id)
                        ->orWhere(function ($sq) use ($user) {
                            $sq->whereNull('school_id')
                                ->whereHas('facility', fn ($fq) => $fq->where('school_id', $user->school_id)->orWhereNull('school_id'));
                        });
                });
            } elseif (School::query()->exists()) {
                $facQuery->whereRaw('1 = 0');
                $bookQuery->whereRaw('1 = 0');
            } else {
                $facQuery->whereNull('school_id');
                $bookQuery->whereNull('school_id')
                    ->whereHas('facility', fn ($fq) => $fq->whereNull('school_id'));
            }
        }

        $now = Carbon::now();
        $todayStart = $now->copy()->startOfDay();
        $todayEnd = $now->copy()->endOfDay();

        $totalFacilities = (clone $facQuery)->count();
        $activeFacilities = (clone $facQuery)->where('is_active', true)->where('status', 'tersedia')->count();
        $totalBookings = (clone $bookQuery)->count();
        $pendingBookings = (clone $bookQuery)->where('status', 'diajukan')->count();
        $approvedBookings = (clone $bookQuery)->where('status', 'disetujui')->count();
        $rejectedBookings = (clone $bookQuery)->where('status', 'ditolak')->count();
        $completedBookings = (clone $bookQuery)->where('status', 'selesai')->count();
        $cancelledBookings = (clone $bookQuery)->where('status', 'dibatalkan')->count();

        $todayBookings = (clone $bookQuery)
            ->where('status', 'disetujui')
            ->where('start_at', '<=', $todayEnd)
            ->where('end_at', '>=', $todayStart)
            ->count();

        return [
            'total_facilities' => $totalFacilities,
            'active_facilities' => $activeFacilities,
            'total_bookings' => $totalBookings,
            'pending_bookings' => $pendingBookings,
            'approved_bookings' => $approvedBookings,
            'rejected_bookings' => $rejectedBookings,
            'completed_bookings' => $completedBookings,
            'cancelled_bookings' => $cancelledBookings,
            'today_bookings' => $todayBookings,
        ];
    }

    protected function assertFacilitySchoolAccess(?User $user, Facility $facility): void
    {
        if (! $user || $user->hasRole('super_admin')) {
            return;
        }

        if (empty($user->school_id)) {
            if (! empty($facility->school_id) || School::query()->exists()) {
                throw new HttpException(403, 'Akses ditolak: Akun Anda belum memiliki cakupan sekolah.');
            }

            return;
        }

        if (! empty($facility->school_id) && (string) $facility->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Fasilitas berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertBookingSchoolAccess(User $user, Booking $booking): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }

        $booking->loadMissing('facility:id,school_id');
        $effectiveSchoolId = $booking->school_id ?: $booking->facility?->school_id;

        if (empty($user->school_id)) {
            if (! empty($effectiveSchoolId) || School::query()->exists()) {
                throw new HttpException(403, 'Akses ditolak: Akun Anda belum memiliki cakupan sekolah.');
            }

            return;
        }

        if (! empty($booking->school_id) && (string) $booking->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Peminjaman berada di luar sekolah penugasan Anda.');
        }

        if (! empty($booking->facility?->school_id) && (string) $booking->facility->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Fasilitas peminjaman berada di luar sekolah penugasan Anda.');
        }
    }

    protected function isManager(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $user->hasRole('admin') ||
            $user->hasRole('super_admin') ||
            $user->hasRole('facility_staff') ||
            $user->hasRole('sarpras') ||
            $user->hasPermission('facility.booking.manage') ||
            $user->hasPermission('facility.asset.manage');
    }

    protected function authorizeManage(?User $user): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if (! $this->isManager($user)) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengelola persetujuan booking fasilitas.');
        }
    }

    protected function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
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
            // Audit log must not fail transaction
        }
    }
}
