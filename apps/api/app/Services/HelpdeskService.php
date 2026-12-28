<?php

namespace App\Services;

use App\Models\HelpdeskTicket;
use App\Models\HelpdeskTicketEvent;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class HelpdeskService
{
    public const UNITS = [
        'tu' => 'Tata Usaha',
        'sarpras' => 'Sarana & Prasarana',
        'it' => 'Teknologi Informasi',
        'keuangan' => 'Keuangan',
        'humas' => 'Humas',
        'kesiswaan' => 'Kesiswaan',
    ];

    public const STAFF_PERMISSIONS = [
        'helpdesk.manage',
        'tata_usaha.manage',
        'executive.approval.manage',
    ];

    public function catalog(): array
    {
        return collect(self::UNITS)
            ->map(fn (string $label, string $code) => ['unit_code' => $code, 'name' => $label])
            ->values()
            ->all();
    }

    public function isStaff(User $user): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        foreach (self::STAFF_PERMISSIONS as $perm) {
            if ($user->hasPermission($perm)) {
                return true;
            }
        }

        return false;
    }

    public function list(User $user, array $filters = [])
    {
        $isStaff = $this->isStaff($user);

        return HelpdeskTicket::with(['requester:id,username', 'assignee:id,username'])
            ->where('is_sensitive', false)
            ->when(
                ! $user->hasRole('super_admin') && $user->school_id !== null,
                fn ($q) => $q->where('school_id', $user->school_id)
            )
            ->when(! $isStaff, fn ($q) => $q->where('requester_id', $user->id))
            ->when(! empty($filters['unit_code']), fn ($q) => $q->where('unit_code', $filters['unit_code']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->orderByDesc('created_at')
            ->paginate((int) ($filters['per_page'] ?? 20));
    }

    public function summary(User $user): array
    {
        $this->assertStaff($user);

        $base = HelpdeskTicket::query()
            ->where('is_sensitive', false)
            ->when(
                ! $user->hasRole('super_admin') && $user->school_id !== null,
                fn ($q) => $q->where('school_id', $user->school_id)
            );

        return [
            'by_unit' => (clone $base)->select('unit_code', DB::raw('COUNT(*) as total'))->groupBy('unit_code')->pluck('total', 'unit_code')->all(),
            'by_status' => (clone $base)->select('status', DB::raw('COUNT(*) as total'))->groupBy('status')->pluck('total', 'status')->all(),
            'total' => (clone $base)->count(),
        ];
    }

    public function show(User $user, string $id): HelpdeskTicket
    {
        $ticket = HelpdeskTicket::with(['events', 'requester:id,username', 'assignee:id,username'])->where('is_sensitive', false)->findOrFail($id);
        $this->assertSchoolAccess($user, $ticket->school_id);

        if (! $this->isStaff($user) && (string) $ticket->requester_id !== (string) $user->id) {
            throw new HttpException(403, 'Akses ditolak: Anda hanya dapat melihat tiket milik Anda sendiri.');
        }

        return $ticket;
    }

    public function create(User $user, array $data, Request $request): HelpdeskTicket
    {
        if (! empty($data['is_sensitive']) || ($data['unit_code'] ?? '') === 'bk' || ($data['source_type'] ?? '') === 'complaint_sensitive') {
            throw new HttpException(422, 'Aduan sensitif atau kasus BK tidak boleh masuk ke antrean helpdesk umum.');
        }

        $unitCode = (string) $data['unit_code'];
        if (! array_key_exists($unitCode, self::UNITS)) {
            throw new HttpException(422, 'Unit penanggung jawab helpdesk tidak dikenali.');
        }

        $schoolId = $user->school_id;
        $ticketNo = ! empty($data['ticket_no'])
            ? trim((string) $data['ticket_no'])
            : strtoupper($unitCode).'-'.now()->format('Ymd').'-'.Str::upper(Str::random(5));

        return DB::transaction(function () use ($user, $schoolId, $unitCode, $ticketNo, $data, $request) {
            $duplicate = HelpdeskTicket::where('school_id', $schoolId)
                ->where('unit_code', $unitCode)
                ->where('ticket_no', $ticketNo)
                ->exists();
            if ($duplicate) {
                throw new HttpException(422, 'Nomor tiket sudah digunakan pada unit yang sama.');
            }

            $ticket = HelpdeskTicket::create([
                'school_id' => $schoolId,
                'unit_code' => $unitCode,
                'ticket_no' => $ticketNo,
                'source_type' => $data['source_type'] ?? null,
                'source_id' => $data['source_id'] ?? null,
                'requester_id' => $user->id,
                'subject' => (string) $data['subject'],
                'description' => (string) $data['description'],
                'priority' => (string) ($data['priority'] ?? 'normal'),
                'status' => 'open',
                'is_sensitive' => false,
                'due_at' => $data['due_at'] ?? null,
            ]);

            $this->logEvent($ticket->id, 'created', $user->id, null, $unitCode, 'Tiket layanan dibuat.');
            $this->audit($user, 'helpdesk.ticket.created', $ticket->id, null, $ticket->toArray(), $request);

            return $ticket->fresh(['events', 'requester:id,username']);
        });
    }

    public function assign(User $user, string $id, string $assigneeId, ?string $note, Request $request): HelpdeskTicket
    {
        $this->assertStaff($user);
        $ticket = $this->findStaffScoped($user, $id);

        return DB::transaction(function () use ($user, $ticket, $assigneeId, $note, $request) {
            $assignee = User::where('school_id', $ticket->school_id)->where('status', 'active')->find($assigneeId);
            if (! $assignee || ! $this->isStaff($assignee)) {
                throw new HttpException(422, 'Pilih petugas aktif dari sekolah yang sama.');
            }
            $old = $ticket->toArray();
            $ticket->update([
                'assignee_id' => $assigneeId,
                'status' => 'assigned',
            ]);
            $this->logEvent($ticket->id, 'assigned', $user->id, $ticket->unit_code, $ticket->unit_code, $note ?? 'Tiket ditugaskan ke petugas.');
            $this->audit($user, 'helpdesk.ticket.assigned', $ticket->id, $old, $ticket->toArray(), $request);

            return $ticket->fresh(['events', 'assignee:id,username']);
        });
    }

    public function transfer(User $user, string $id, string $toUnit, ?string $note, Request $request): HelpdeskTicket
    {
        $this->assertStaff($user);
        if (! array_key_exists($toUnit, self::UNITS)) {
            throw new HttpException(422, 'Unit tujuan pengalihan tidak valid atau tidak diizinkan.');
        }

        $ticket = $this->findStaffScoped($user, $id);

        return DB::transaction(function () use ($user, $ticket, $toUnit, $note, $request) {
            $old = $ticket->toArray();
            $fromUnit = $ticket->unit_code;
            $ticket->update([
                'unit_code' => $toUnit,
                'assignee_id' => null,
                'status' => 'open',
            ]);
            $this->logEvent($ticket->id, 'transferred', $user->id, $fromUnit, $toUnit, $note ?? "Dialihkan dari {$fromUnit} ke {$toUnit}.");
            $this->audit($user, 'helpdesk.ticket.transferred', $ticket->id, $old, $ticket->toArray(), $request);

            return $ticket->fresh('events');
        });
    }

    public function returnTicket(User $user, string $id, string $note, Request $request): HelpdeskTicket
    {
        $this->assertStaff($user);
        $ticket = $this->findStaffScoped($user, $id);

        return DB::transaction(function () use ($user, $ticket, $note, $request) {
            $old = $ticket->toArray();
            $ticket->update(['status' => 'returned']);
            $this->logEvent($ticket->id, 'returned', $user->id, $ticket->unit_code, $ticket->unit_code, $note);
            $this->audit($user, 'helpdesk.ticket.returned', $ticket->id, $old, $ticket->toArray(), $request);

            return $ticket->fresh('events');
        });
    }

    public function resolve(User $user, string $id, string $resolutionNote, Request $request): HelpdeskTicket
    {
        $this->assertStaff($user);
        $ticket = $this->findStaffScoped($user, $id);

        return DB::transaction(function () use ($user, $ticket, $resolutionNote, $request) {
            $old = $ticket->toArray();
            $ticket->update([
                'status' => 'resolved',
                'resolved_at' => now(),
                'resolution_note' => $resolutionNote,
            ]);
            $this->logEvent($ticket->id, 'resolved', $user->id, $ticket->unit_code, $ticket->unit_code, $resolutionNote);
            $this->audit($user, 'helpdesk.ticket.resolved', $ticket->id, $old, $ticket->toArray(), $request);

            return $ticket->fresh('events');
        });
    }

    protected function findStaffScoped(User $user, string $id): HelpdeskTicket
    {
        $ticket = HelpdeskTicket::where('is_sensitive', false)->findOrFail($id);
        $this->assertSchoolAccess($user, $ticket->school_id);

        return $ticket;
    }

    protected function assertSchoolAccess(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin')
            && $user->school_id !== null
            && $resourceSchoolId !== null
            && (string) $user->school_id !== (string) $resourceSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Tiket berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertStaff(User $user): void
    {
        if (! $this->isStaff($user)) {
            throw new HttpException(403, 'Akses ditolak: Memerlukan kewenangan petugas helpdesk.');
        }
    }

    protected function logEvent(string $ticketId, string $action, ?string $actorId, ?string $fromUnit, ?string $toUnit, ?string $note): void
    {
        HelpdeskTicketEvent::create([
            'ticket_id' => $ticketId,
            'action' => $action,
            'actor_id' => $actorId,
            'from_unit' => $fromUnit,
            'to_unit' => $toUnit,
            'note' => $note,
            'created_at' => now(),
        ]);
    }

    protected function audit(User $user, string $action, string $entityId, ?array $old, ?array $new, Request $request): void
    {
        app(AuditLogService::class)->record($action, 'HelpdeskTicket', $entityId, $old, $new, null, $request, true, $user, $user->school_id);
    }
}
