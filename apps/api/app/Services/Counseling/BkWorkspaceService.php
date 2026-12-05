<?php

namespace App\Services\Counseling;

use App\Models\AuditLog;
use App\Models\BkFollowUp;
use App\Models\BkParentContact;
use App\Models\BkSession;
use App\Models\CounselingCase;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BkWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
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

    public function listStudentsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Student::query()
            ->select(['id', 'nis', 'full_name', 'status'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->limit(150)
            ->get();
    }

    public function listCases(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $cases = CounselingCase::query()
            ->with(['student:id,nis,full_name', 'counselor:id,name'])
            ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
            ->latest()
            ->paginate(20);

        $this->logAudit($user, 'bk.cases.viewed', 'CounselingCase', null, [
            'count' => $cases->total(),
        ], $request);

        return $cases;
    }

    public function listSessions(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $sessions = BkSession::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('session_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'bk.sessions.viewed', 'BkSession', null, [
            'count' => $sessions->total(),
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
                'counselor_name' => $data['counselor_name'] ?? $user->name,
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

    public function listFollowUps(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = BkFollowUp::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('follow_up_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'bk.follow_ups.viewed', 'BkFollowUp', null, [
            'count' => $items->total(),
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

    public function listParentContacts(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = BkParentContact::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('meeting_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'bk.parent_contacts.viewed', 'BkParentContact', null, [
            'count' => $items->total(),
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

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        array $metadata,
        Request $request
    ): void {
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
    }
}
