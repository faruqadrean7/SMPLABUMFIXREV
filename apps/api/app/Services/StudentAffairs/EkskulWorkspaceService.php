<?php

namespace App\Services\StudentAffairs;

use App\Models\AuditLog;
use App\Models\EkskulAchievement;
use App\Models\Extracurricular;
use App\Models\ExtracurricularJournal;
use App\Models\ExtracurricularMember;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EkskulWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertExtracurricularAccessible(User $user, string $extracurricularId): Extracurricular
    {
        $schoolId = $this->schoolScope($user);
        $ekskul = Extracurricular::query()
            ->where('id', $extracurricularId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->first();

        if (! $ekskul) {
            throw ValidationException::withMessages([
                'extracurricular_id' => ['Ekstrakurikuler tidak ditemukan pada cakupan sekolah ini.'],
            ]);
        }

        return $ekskul;
    }

    private function assertStudentAccessible(User $user, string $studentId): Student
    {
        $schoolId = $this->schoolScope($user);
        $student = Student::query()
            ->where('id', $studentId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->first();

        if (! $student) {
            throw ValidationException::withMessages([
                'student_id' => ['Siswa tidak ditemukan pada cakupan sekolah ini.'],
            ]);
        }

        return $student;
    }

    public function listLookups(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        return [
            'extracurriculars' => Extracurricular::query()
                ->with('coach:id,full_name')
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->orderBy('name')
                ->get(['id', 'name', 'category', 'coach_id', 'schedule_day', 'schedule_time', 'quota']),
            'students' => Student::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->orderBy('full_name')
                ->limit(150)
                ->get(['id', 'nis', 'full_name']),
        ];
    }

    public function listMembers(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return ExtracurricularMember::query()
            ->with(['extracurricular:id,name,category', 'student:id,nis,full_name'])
            ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)))
            ->latest()
            ->paginate(20);
    }

    public function createMember(User $user, array $data, Request $request): ExtracurricularMember
    {
        $this->assertExtracurricularAccessible($user, $data['extracurricular_id']);
        $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $request) {
            $member = ExtracurricularMember::create([
                'extracurricular_id' => $data['extracurricular_id'],
                'student_id' => $data['student_id'],
                'role' => $data['role'] ?? 'anggota',
                'status' => $data['status'] ?? 'aktif',
                'final_grade' => $data['final_grade'] ?? null,
                'joined_at' => $data['joined_at'] ?? now()->toDateString(),
            ]);

            $this->logAudit($user, 'ekskul.member.created', 'ExtracurricularMember', $member->id, $member->toArray(), $request);

            return $member->load(['extracurricular:id,name,category', 'student:id,nis,full_name']);
        });
    }

    public function listJournals(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return ExtracurricularJournal::query()
            ->with('extracurricular:id,name,schedule_day,schedule_time')
            ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)))
            ->orderByDesc('session_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createJournal(User $user, array $data, Request $request): ExtracurricularJournal
    {
        $this->assertExtracurricularAccessible($user, $data['extracurricular_id']);

        return DB::transaction(function () use ($user, $data, $request) {
            $journal = ExtracurricularJournal::create([
                'extracurricular_id' => $data['extracurricular_id'],
                'session_date' => $data['session_date'],
                'start_time' => $data['start_time'] ?? '15:00',
                'end_time' => $data['end_time'] ?? '17:00',
                'activity' => $data['activity'],
                'attendance' => $data['attendance'] ?? ['present_count' => (int) ($data['present_count'] ?? 0)],
                'notes' => $data['notes'] ?? null,
            ]);

            $this->logAudit($user, 'ekskul.journal.created', 'ExtracurricularJournal', $journal->id, $journal->toArray(), $request);

            return $journal->load('extracurricular:id,name,schedule_day,schedule_time');
        });
    }

    public function listAchievements(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return EkskulAchievement::query()
            ->with(['extracurricular:id,name', 'student:id,nis,full_name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('issued_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createAchievement(User $user, array $data, Request $request): EkskulAchievement
    {
        $this->assertExtracurricularAccessible($user, $data['extracurricular_id']);
        $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $request) {
            $item = EkskulAchievement::create([
                'school_id' => $user->school_id,
                'extracurricular_id' => $data['extracurricular_id'],
                'student_id' => $data['student_id'],
                'title' => $data['title'],
                'level' => $data['level'] ?? 'sekolah',
                'grade' => $data['grade'] ?? null,
                'certificate_number' => $data['certificate_number'] ?? null,
                'issued_date' => $data['issued_date'],
                'notes' => $data['notes'] ?? null,
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'ekskul.achievement.created', 'EkskulAchievement', $item->id, $item->toArray(), $request);

            return $item->load(['extracurricular:id,name', 'student:id,nis,full_name']);
        });
    }

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        array $newValue,
        Request $request
    ): void {
        AuditLog::create([
            'school_id' => $user->school_id,
            'actor_id' => $user->id,
            'action' => $action,
            'entity' => $entity,
            'entity_id' => $entityId,
            'old_value' => null,
            'new_value' => $newValue,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);
    }
}
