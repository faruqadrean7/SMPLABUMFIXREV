<?php

namespace App\Services\Counseling;

use App\Models\AuditLog;
use App\Models\BkFollowUp;
use App\Models\BkParentContact;
use App\Models\BkSession;
use App\Models\CounselingCase;
use App\Models\CounselingReferral;
use App\Models\CounselingRequest;
use App\Models\EarlyWarning;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class BkWorkspaceService
{
    private const REDACTED_LABEL = '[Terenkripsi - Khusus Guru BK]';

    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data Bimbingan Konseling tidak ditemukan untuk sekolah Anda.');
        }
    }

    private function canReadConfidentialNotes(User $user): bool
    {
        return $user->hasPermission('counseling.case.write')
            || $user->hasPermission('bk.counseling.manage');
    }

    private function assertStudentAccessible(User $user, ?string $studentId): ?string
    {
        if (! $studentId) {
            return null;
        }

        $schoolId = $this->schoolScope($user);
        $exists = Student::query()
            ->where('id', $studentId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->exists();

        if (! $exists) {
            throw ValidationException::withMessages([
                'student_id' => ['Siswa tidak ditemukan pada cakupan sekolah ini.'],
            ]);
        }

        return $studentId;
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $casesBase = CounselingCase::query()
            ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)));

        $domainBreakdown = ['Pribadi' => 0, 'Sosial' => 0, 'Belajar' => 0, 'Karir' => 0];
        $groupedCategories = (clone $casesBase)
            ->selectRaw('category, COUNT(*) as cnt')
            ->groupBy('category')
            ->get();

        foreach ($groupedCategories as $row) {
            $matched = match (strtolower(trim((string) $row->category))) {
                'pribadi' => 'Pribadi',
                'sosial' => 'Sosial',
                'belajar' => 'Belajar',
                'karir', 'karier' => 'Karir',
                default => null,
            };
            if ($matched !== null) {
                $domainBreakdown[$matched] += (int) $row->cnt;
            }
        }

        $sessionBase = BkSession::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $followUpBase = BkFollowUp::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $contactBase = BkParentContact::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        return [
            'cases_total' => (clone $casesBase)->count(),
            'cases_active' => (clone $casesBase)->whereIn('status', ['aktif', 'open', 'dipantau'])->count(),
            'cases_by_domain' => $domainBreakdown,
            'sessions_total' => (clone $sessionBase)->count(),
            'sessions_individu' => (clone $sessionBase)->where('session_type', 'individu')->count(),
            'sessions_kelompok' => (clone $sessionBase)->where('session_type', 'kelompok')->count(),
            'follow_ups_monitoring' => (clone $followUpBase)->where('status', 'dipantau')->count(),
            'follow_ups_completed' => (clone $followUpBase)->where('status', 'selesai')->count(),
            'parent_contacts_total' => (clone $contactBase)->count(),
            'home_visits_total' => (clone $contactBase)->where('contact_channel', 'home_visit')->count(),
            'open_early_warnings' => EarlyWarning::query()
                ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
                ->whereIn('status', ['open', 'baru', 'dipantau'])
                ->count(),
            'pending_counseling_requests' => CounselingRequest::query()
                ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
                ->where('status', 'pending')
                ->count(),
            'pending_referrals' => CounselingReferral::query()
                ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
                ->where('status', 'pending')
                ->count(),
        ];
    }

    public function listStudentsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Student::query()
            ->with([
                'activeClasses:id,name',
                'guardians:id,full_name,phone,whatsapp_number',
            ])
            ->select(['id', 'nis', 'full_name', 'status'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->limit(150)
            ->get()
            ->map(function (Student $s) {
                $primaryGuardian = $s->guardians
                    ->sortByDesc(fn ($g) => (bool) ($g->pivot?->is_primary ?? false))
                    ->first();

                return [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'full_name' => $s->full_name,
                    'status' => $s->status,
                    'class_name' => $s->activeClasses->first()?->name,
                    'guardian_name' => $primaryGuardian?->full_name,
                    'guardian_phone' => $primaryGuardian?->whatsapp_number ?: $primaryGuardian?->phone,
                ];
            })
            ->values();
    }

    public function listCases(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $canViewNotes = $this->canReadConfidentialNotes($user);
        $search = $request->query('search');
        $category = $request->query('category');
        $status = $request->query('status');

        $cases = CounselingCase::query()
            ->with(['student:id,nis,full_name', 'student.activeClasses:id,name', 'counselor:id,username'])
            ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
            ->when($category, fn ($q, string $cat) => $q->whereRaw('LOWER(category) = ?', [strtolower($cat)]))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(category) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term])->orWhereRaw('LOWER(nis) LIKE ?', [$term]));
                });
            })
            ->latest()
            ->paginate(20);

        $cases->getCollection()->transform(function (CounselingCase $c) use ($canViewNotes) {
            if (! $canViewNotes) {
                $c->setAttribute('summary_enc', $c->summary_enc ? self::REDACTED_LABEL : null);
                $c->setAttribute('is_redacted', true);
            } else {
                $c->setAttribute('is_redacted', false);
            }

            return $c;
        });

        $this->logAudit($user, 'bk.cases.viewed', 'CounselingCase', null, [
            'count' => $cases->total(),
            'redacted' => ! $canViewNotes,
        ], $request);

        return $cases;
    }

    public function createCase(User $user, array $data, Request $request): CounselingCase
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $case = CounselingCase::create([
                'student_id' => $studentId,
                'counselor_id' => $user->id,
                'category' => $data['category'],
                'status' => $data['status'] ?? 'aktif',
                'summary_enc' => $data['summary'],
            ]);

            $this->logAudit($user, 'bk.case.created', 'CounselingCase', $case->id, [
                'id' => $case->id,
                'student_id' => $case->student_id,
                'category' => $case->category,
                'status' => $case->status,
                'has_encrypted_summary' => true,
            ], $request);

            return $case->load(['student:id,nis,full_name', 'student.activeClasses:id,name', 'counselor:id,username']);
        });
    }

    public function updateCase(User $user, string $id, array $data, Request $request): CounselingCase
    {
        $case = CounselingCase::with('student:id,school_id')->findOrFail($id);
        $this->assertSameSchool($user, $case->student?->school_id);

        $updates = [];
        if (isset($data['category'])) {
            $updates['category'] = $data['category'];
        }
        if (isset($data['status'])) {
            $updates['status'] = $data['status'];
        }
        if (array_key_exists('summary', $data)) {
            $updates['summary_enc'] = $data['summary'];
        }

        $case->update($updates);
        $fresh = $case->fresh(['student:id,nis,full_name', 'student.activeClasses:id,name', 'counselor:id,username']);

        $this->logAudit($user, 'bk.case.updated', 'CounselingCase', $case->id, [
            'id' => $case->id,
            'category' => $fresh?->category,
            'status' => $fresh?->status,
            'summary_updated' => array_key_exists('summary', $data),
        ], $request);

        return $fresh;
    }

    public function deleteCase(User $user, string $id, Request $request): void
    {
        $case = CounselingCase::with('student:id,school_id')->findOrFail($id);
        $this->assertSameSchool($user, $case->student?->school_id);

        $caseId = $case->id;
        $case->delete();

        $this->logAudit($user, 'bk.case.deleted', 'CounselingCase', $caseId, ['id' => $caseId], $request);
    }

    public function listSessions(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $canViewNotes = $this->canReadConfidentialNotes($user);
        $search = $request->query('search');
        $sessionType = $request->query('session_type');
        $status = $request->query('status');

        $sessions = BkSession::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($sessionType, fn ($q, string $st) => $q->where('session_type', $st))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(topic) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(counselor_name, \'\')) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('session_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $sessions->getCollection()->transform(function (BkSession $s) use ($canViewNotes) {
            if (! $canViewNotes) {
                $s->setAttribute('session_notes_enc', $s->session_notes_enc ? self::REDACTED_LABEL : null);
                $s->setAttribute('is_redacted', true);
            } else {
                $s->setAttribute('is_redacted', false);
            }

            return $s;
        });

        $this->logAudit($user, 'bk.sessions.viewed', 'BkSession', null, [
            'count' => $sessions->total(),
            'redacted' => ! $canViewNotes,
        ], $request);

        return $sessions;
    }

    public function createSession(User $user, array $data, Request $request): BkSession
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id'] ?? null);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $session = BkSession::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'session_type' => $data['session_type'] ?? 'individu',
                'topic' => $data['topic'],
                'session_notes_enc' => $data['session_notes'] ?? null,
                'session_date' => $data['session_date'],
                'counselor_name' => $data['counselor_name'] ?? $user->username,
                'status' => $data['status'] ?? 'selesai',
                'created_by' => $user->id,
            ]);

            // Do not store plaintext sensitive counseling notes in audit logs.
            $this->logAudit($user, 'bk.session.created', 'BkSession', $session->id, [
                'id' => $session->id,
                'student_id' => $session->student_id,
                'session_type' => $session->session_type,
                'topic' => $session->topic,
                'session_date' => $session->session_date?->format('Y-m-d'),
                'status' => $session->status,
                'has_encrypted_notes' => ! empty($data['session_notes']),
            ], $request);

            return $session->load('student:id,nis,full_name');
        });
    }

    public function updateSession(User $user, string $id, array $data, Request $request): BkSession
    {
        $session = BkSession::findOrFail($id);
        $this->assertSameSchool($user, $session->school_id);

        $updates = [];
        foreach (['session_type', 'topic', 'session_date', 'counselor_name', 'status'] as $field) {
            if (array_key_exists($field, $data)) {
                $updates[$field] = $data[$field];
            }
        }
        if (array_key_exists('session_notes', $data)) {
            $updates['session_notes_enc'] = $data['session_notes'];
        }

        $session->update($updates);
        $fresh = $session->fresh('student:id,nis,full_name');

        $this->logAudit($user, 'bk.session.updated', 'BkSession', $session->id, [
            'id' => $session->id,
            'status' => $fresh?->status,
            'notes_updated' => array_key_exists('session_notes', $data),
        ], $request);

        return $fresh;
    }

    public function deleteSession(User $user, string $id, Request $request): void
    {
        $session = BkSession::findOrFail($id);
        $this->assertSameSchool($user, $session->school_id);

        $session->delete();
        $this->logAudit($user, 'bk.session.deleted', 'BkSession', $id, ['id' => $id], $request);
    }

    public function listFollowUps(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $canViewNotes = $this->canReadConfidentialNotes($user);
        $search = $request->query('search');
        $status = $request->query('status');

        $items = BkFollowUp::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(evaluation_topic) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(recommendation, \'\')) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('follow_up_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $items->getCollection()->transform(function (BkFollowUp $f) use ($canViewNotes) {
            if (! $canViewNotes) {
                $f->setAttribute('progress_summary_enc', $f->progress_summary_enc ? self::REDACTED_LABEL : null);
                $f->setAttribute('is_redacted', true);
            } else {
                $f->setAttribute('is_redacted', false);
            }

            return $f;
        });

        $this->logAudit($user, 'bk.follow_ups.viewed', 'BkFollowUp', null, [
            'count' => $items->total(),
            'redacted' => ! $canViewNotes,
        ], $request);

        return $items;
    }

    public function createFollowUp(User $user, array $data, Request $request): BkFollowUp
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id'] ?? null);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = BkFollowUp::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'evaluation_topic' => $data['evaluation_topic'],
                'progress_summary_enc' => $data['progress_summary'] ?? null,
                'recommendation' => $data['recommendation'] ?? null,
                'follow_up_date' => $data['follow_up_date'],
                'status' => $data['status'] ?? 'dipantau',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'bk.follow_up.created', 'BkFollowUp', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'evaluation_topic' => $item->evaluation_topic,
                'follow_up_date' => $item->follow_up_date?->format('Y-m-d'),
                'status' => $item->status,
                'has_encrypted_summary' => ! empty($data['progress_summary']),
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function updateFollowUp(User $user, string $id, array $data, Request $request): BkFollowUp
    {
        $item = BkFollowUp::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $updates = [];
        foreach (['evaluation_topic', 'recommendation', 'follow_up_date', 'status'] as $field) {
            if (array_key_exists($field, $data)) {
                $updates[$field] = $data[$field];
            }
        }
        if (array_key_exists('progress_summary', $data)) {
            $updates['progress_summary_enc'] = $data['progress_summary'];
        }

        $item->update($updates);
        $fresh = $item->fresh('student:id,nis,full_name');

        $this->logAudit($user, 'bk.follow_up.updated', 'BkFollowUp', $item->id, [
            'id' => $item->id,
            'status' => $fresh?->status,
            'summary_updated' => array_key_exists('progress_summary', $data),
        ], $request);

        return $fresh;
    }

    public function deleteFollowUp(User $user, string $id, Request $request): void
    {
        $item = BkFollowUp::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'bk.follow_up.deleted', 'BkFollowUp', $id, ['id' => $id], $request);
    }

    public function listParentContacts(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $canViewNotes = $this->canReadConfidentialNotes($user);
        $search = $request->query('search');
        $channel = $request->query('contact_channel');
        $status = $request->query('status');

        $items = BkParentContact::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($channel, fn ($q, string $ch) => $q->where('contact_channel', $ch))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(parent_name) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('meeting_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $items->getCollection()->transform(function (BkParentContact $c) use ($canViewNotes) {
            if (! $canViewNotes) {
                $c->setAttribute('summary_enc', $c->summary_enc ? self::REDACTED_LABEL : null);
                $c->setAttribute('is_redacted', true);
            } else {
                $c->setAttribute('is_redacted', false);
            }

            return $c;
        });

        $this->logAudit($user, 'bk.parent_contacts.viewed', 'BkParentContact', null, [
            'count' => $items->total(),
            'redacted' => ! $canViewNotes,
        ], $request);

        return $items;
    }

    public function createParentContact(User $user, array $data, Request $request): BkParentContact
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id'] ?? null);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = BkParentContact::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'parent_name' => $data['parent_name'],
                'contact_channel' => $data['contact_channel'] ?? 'tatap_muka',
                'meeting_date' => $data['meeting_date'],
                'summary_enc' => $data['summary'] ?? null,
                'status' => $data['status'] ?? 'selesai',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'bk.parent_contact.created', 'BkParentContact', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'contact_channel' => $item->contact_channel,
                'meeting_date' => $item->meeting_date?->format('Y-m-d'),
                'status' => $item->status,
                'has_encrypted_summary' => ! empty($data['summary']),
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function updateParentContact(User $user, string $id, array $data, Request $request): BkParentContact
    {
        $item = BkParentContact::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $updates = [];
        foreach (['parent_name', 'contact_channel', 'meeting_date', 'status'] as $field) {
            if (array_key_exists($field, $data)) {
                $updates[$field] = $data[$field];
            }
        }
        if (array_key_exists('summary', $data)) {
            $updates['summary_enc'] = $data['summary'];
        }

        $item->update($updates);
        $fresh = $item->fresh('student:id,nis,full_name');

        $this->logAudit($user, 'bk.parent_contact.updated', 'BkParentContact', $item->id, [
            'id' => $item->id,
            'status' => $fresh?->status,
            'summary_updated' => array_key_exists('summary', $data),
        ], $request);

        return $fresh;
    }

    public function deleteParentContact(User $user, string $id, Request $request): void
    {
        $item = BkParentContact::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'bk.parent_contact.deleted', 'BkParentContact', $id, ['id' => $id], $request);
    }

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        array $metadata,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'school_id' => $user->school_id,
                'actor_id' => $user->id,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => null,
                'new_value' => $metadata,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
