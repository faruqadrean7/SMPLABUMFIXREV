<?php

namespace App\Services\StudentAffairs;

use App\Models\AuditLog;
use App\Models\EkskulAchievement;
use App\Models\Extracurricular;
use App\Models\ExtracurricularJournal;
use App\Models\ExtracurricularMember;
use App\Models\ReportCard;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class EkskulWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data ekstrakurikuler tidak ditemukan untuk sekolah Anda.');
        }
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

    private function assertReportCardNotLocked(User $user, string $studentId): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }

        $isLocked = ReportCard::query()
            ->where('student_id', $studentId)
            ->where('status', 'locked')
            ->exists();

        if ($isLocked) {
            throw new HttpException(422, 'Rapor semester siswa telah dikunci. Perubahan nilai ekstrakurikuler tidak diizinkan tanpa pembukaan kunci oleh administrator.');
        }
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower(trim($value)));
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $ekskulQuery = Extracurricular::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        $activeMembersQuery = ExtracurricularMember::query()
            ->where('status', 'aktif')
            ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)));

        return [
            'extracurriculars_total' => (clone $ekskulQuery)->count(),
            'extracurriculars_active' => (clone $ekskulQuery)->where('is_active', true)->count(),
            'coaches_assigned_total' => (clone $ekskulQuery)->whereNotNull('coach_id')->count(),
            'members_active_total' => (clone $activeMembersQuery)->count(),
            'ungraded_members_total' => (clone $activeMembersQuery)
                ->where(function ($q) {
                    $q->whereNull('final_grade')->orWhere('final_grade', '');
                })
                ->count(),
            'journals_total' => ExtracurricularJournal::query()
                ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)))
                ->count(),
            'achievements_total' => EkskulAchievement::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->count(),
        ];
    }

    public function listLookups(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        return [
            'extracurriculars' => Extracurricular::query()
                ->with('coach:id,full_name,nip')
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->orderBy('name')
                ->get(['id', 'name', 'category', 'coach_id', 'schedule_day', 'schedule_time', 'quota', 'is_active']),
            'coaches' => Teacher::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'active')
                ->orderBy('full_name')
                ->get(['id', 'nip', 'full_name', 'position']),
            'students' => Student::query()
                ->with(['classes' => fn ($q) => $q->select('classes.id', 'classes.name')])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->orderBy('full_name')
                ->limit(300)
                ->get(['id', 'nis', 'full_name', 'status'])
                ->map(fn (Student $student) => [
                    'id' => $student->id,
                    'nis' => $student->nis,
                    'full_name' => $student->full_name,
                    'status' => $student->status,
                    'class_name' => $student->classes->first()?->name,
                ])
                ->values()
                ->all(),
        ];
    }

    public function updateBranchCoach(User $user, string $id, array $data, Request $request): Extracurricular
    {
        $ekskul = Extracurricular::findOrFail($id);
        $this->assertSameSchool($user, $ekskul->school_id);

        if (! empty($data['coach_id'])) {
            $coach = Teacher::findOrFail($data['coach_id']);
            if ($ekskul->school_id && $coach->school_id && $coach->school_id !== $ekskul->school_id) {
                throw ValidationException::withMessages([
                    'coach_id' => ['Pembina harus berasal dari sekolah yang sama dengan ekstrakurikuler.'],
                ]);
            }
        }

        $ekskul->update([
            'coach_id' => array_key_exists('coach_id', $data) ? $data['coach_id'] : $ekskul->coach_id,
            'schedule_day' => array_key_exists('schedule_day', $data) ? $data['schedule_day'] : $ekskul->schedule_day,
            'schedule_time' => array_key_exists('schedule_time', $data) ? $data['schedule_time'] : $ekskul->schedule_time,
            'quota' => array_key_exists('quota', $data) ? $data['quota'] : $ekskul->quota,
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $ekskul->is_active,
        ]);

        $this->logAudit($user, 'ekskul.branch.updated', 'Extracurricular', $ekskul->id, $ekskul->toArray(), $request);

        return $ekskul->fresh('coach:id,full_name,nip');
    }

    public function listMembers(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $ekskulId = $request->query('extracurricular_id');
        $status = $request->query('status');
        $search = $request->query('search');

        return ExtracurricularMember::query()
            ->with(['extracurricular:id,name,category', 'student:id,nis,full_name'])
            ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)))
            ->when(is_string($ekskulId) && $ekskulId !== '', fn ($q) => $q->where('extracurricular_id', $ekskulId))
            ->when(is_string($status) && $status !== '', fn ($q) => $q->where('status', $status))
            ->when(is_string($search) && trim($search) !== '', function ($q) use ($search) {
                $pattern = '%'.$this->escapeLike($search).'%';
                $q->where(function ($sub) use ($pattern) {
                    $sub->whereRaw('LOWER(role) LIKE ?', [$pattern])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ? OR LOWER(nis) LIKE ?', [$pattern, $pattern]))
                        ->orWhereHas('extracurricular', fn ($eq) => $eq->whereRaw('LOWER(name) LIKE ?', [$pattern]));
                });
            })
            ->latest()
            ->paginate(20);
    }

    public function createMember(User $user, array $data, Request $request): ExtracurricularMember
    {
        $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $request) {
            $schoolId = $this->schoolScope($user);
            $ekskul = Extracurricular::query()
                ->where('id', $data['extracurricular_id'])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->lockForUpdate()
                ->first();

            if (! $ekskul) {
                throw ValidationException::withMessages([
                    'extracurricular_id' => ['Ekstrakurikuler tidak ditemukan pada cakupan sekolah ini.'],
                ]);
            }

            if (! $ekskul->is_active) {
                throw new HttpException(422, 'Pendaftaran ditolak: Ekstrakurikuler ini sedang tidak aktif.');
            }

            if (! empty($data['final_grade'])) {
                $this->assertReportCardNotLocked($user, $data['student_id']);
            }

            $existing = ExtracurricularMember::query()
                ->where('extracurricular_id', $ekskul->id)
                ->where('student_id', $data['student_id'])
                ->lockForUpdate()
                ->first();

            if ($existing && $existing->status === 'aktif') {
                throw new HttpException(422, 'Siswa sudah terdaftar aktif di ekstrakurikuler ini.');
            }

            $targetStatus = $data['status'] ?? 'aktif';
            if ($targetStatus === 'aktif' && ($ekskul->quota ?? 0) > 0) {
                $activeCount = ExtracurricularMember::query()
                    ->where('extracurricular_id', $ekskul->id)
                    ->where('status', 'aktif')
                    ->count();

                if ($activeCount >= $ekskul->quota) {
                    throw new HttpException(422, 'Kuota peserta ekstrakurikuler telah penuh.');
                }
            }

            if ($existing) {
                $existing->update([
                    'role' => $data['role'] ?? $existing->role,
                    'status' => $targetStatus,
                    'final_grade' => array_key_exists('final_grade', $data) ? $data['final_grade'] : $existing->final_grade,
                    'joined_at' => $data['joined_at'] ?? now()->toDateString(),
                ]);

                $this->logAudit($user, 'ekskul.member.rejoined', 'ExtracurricularMember', $existing->id, $existing->toArray(), $request);

                return $existing->fresh(['extracurricular:id,name,category', 'student:id,nis,full_name']);
            }

            $member = ExtracurricularMember::create([
                'extracurricular_id' => $data['extracurricular_id'],
                'student_id' => $data['student_id'],
                'role' => $data['role'] ?? 'anggota',
                'status' => $targetStatus,
                'final_grade' => $data['final_grade'] ?? null,
                'joined_at' => $data['joined_at'] ?? now()->toDateString(),
            ]);

            $this->logAudit($user, 'ekskul.member.created', 'ExtracurricularMember', $member->id, $member->toArray(), $request);

            return $member->load(['extracurricular:id,name,category', 'student:id,nis,full_name']);
        });
    }

    public function updateMember(User $user, string $id, array $data, Request $request): ExtracurricularMember
    {
        $member = ExtracurricularMember::with('extracurricular')->findOrFail($id);
        $this->assertSameSchool($user, $member->extracurricular?->school_id);

        if (array_key_exists('final_grade', $data) && $data['final_grade'] !== $member->final_grade) {
            $this->assertReportCardNotLocked($user, $member->student_id);
        }

        if (isset($data['status']) && $data['status'] === 'aktif' && $member->status !== 'aktif' && $member->extracurricular && ($member->extracurricular->quota ?? 0) > 0) {
            $activeCount = ExtracurricularMember::query()
                ->where('extracurricular_id', $member->extracurricular_id)
                ->where('status', 'aktif')
                ->count();

            if ($activeCount >= $member->extracurricular->quota) {
                throw new HttpException(422, 'Kuota peserta ekstrakurikuler telah penuh.');
            }
        }

        $member->update([
            'role' => array_key_exists('role', $data) ? $data['role'] : $member->role,
            'status' => array_key_exists('status', $data) ? $data['status'] : $member->status,
            'final_grade' => array_key_exists('final_grade', $data) ? $data['final_grade'] : $member->final_grade,
            'joined_at' => array_key_exists('joined_at', $data) ? $data['joined_at'] : $member->joined_at,
        ]);

        $this->logAudit($user, 'ekskul.member.updated', 'ExtracurricularMember', $member->id, $member->toArray(), $request);

        return $member->fresh(['extracurricular:id,name,category', 'student:id,nis,full_name']);
    }

    public function deleteMember(User $user, string $id, Request $request): void
    {
        $member = ExtracurricularMember::with('extracurricular')->findOrFail($id);
        $this->assertSameSchool($user, $member->extracurricular?->school_id);

        $member->delete();
        $this->logAudit($user, 'ekskul.member.deleted', 'ExtracurricularMember', $id, ['id' => $id], $request);
    }

    public function listJournals(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $ekskulId = $request->query('extracurricular_id');
        $search = $request->query('search');

        return ExtracurricularJournal::query()
            ->with('extracurricular:id,name,schedule_day,schedule_time')
            ->when($schoolId, fn ($q) => $q->whereHas('extracurricular', fn ($eq) => $eq->where('school_id', $schoolId)))
            ->when(is_string($ekskulId) && $ekskulId !== '', fn ($q) => $q->where('extracurricular_id', $ekskulId))
            ->when(is_string($search) && trim($search) !== '', function ($q) use ($search) {
                $pattern = '%'.$this->escapeLike($search).'%';
                $q->where(function ($sub) use ($pattern) {
                    $sub->whereRaw('LOWER(activity) LIKE ?', [$pattern])
                        ->orWhereRaw("LOWER(COALESCE(notes, '')) LIKE ?", [$pattern])
                        ->orWhereHas('extracurricular', fn ($eq) => $eq->whereRaw('LOWER(name) LIKE ?', [$pattern]));
                });
            })
            ->orderByDesc('session_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    private function buildAttendancePayload(Extracurricular $ekskul, array $data, ?array $fallbackAttendance = null): array
    {
        if (! empty($data['records']) && is_array($data['records'])) {
            $records = [];
            $studentIds = [];
            $presentCount = 0;

            foreach ($data['records'] as $entry) {
                if (! is_array($entry) || empty($entry['student_id'])) {
                    continue;
                }
                $status = $entry['status'] ?? 'hadir';
                $studentIds[] = (string) $entry['student_id'];
                if ($status === 'hadir') {
                    $presentCount++;
                }
                $records[] = [
                    'student_id' => (string) $entry['student_id'],
                    'status' => $status,
                ];
            }

            $uniqueIds = array_values(array_unique($studentIds));
            if (! empty($uniqueIds)) {
                $validCount = ExtracurricularMember::query()
                    ->where('extracurricular_id', $ekskul->id)
                    ->where('status', 'aktif')
                    ->whereIn('student_id', $uniqueIds)
                    ->count();

                if ($validCount !== count($uniqueIds)) {
                    throw new HttpException(422, 'Presensi hanya dapat dicatat untuk anggota aktif pada ekstrakurikuler ini.');
                }
            }

            return [
                'present_count' => $presentCount,
                'records' => $records,
            ];
        }

        if (isset($data['attendance']) && is_array($data['attendance'])) {
            return $data['attendance'];
        }

        if (array_key_exists('present_count', $data) && $data['present_count'] !== null) {
            return ['present_count' => (int) $data['present_count']];
        }

        return $fallbackAttendance ?? ['present_count' => 0];
    }

    public function createJournal(User $user, array $data, Request $request): ExtracurricularJournal
    {
        $ekskul = $this->assertExtracurricularAccessible($user, $data['extracurricular_id']);

        return DB::transaction(function () use ($user, $data, $ekskul, $request) {
            $attendance = $this->buildAttendancePayload($ekskul, $data);

            $journal = ExtracurricularJournal::create([
                'extracurricular_id' => $data['extracurricular_id'],
                'session_date' => $data['session_date'],
                'start_time' => $data['start_time'] ?? '15:00',
                'end_time' => $data['end_time'] ?? '17:00',
                'activity' => $data['activity'],
                'attendance' => $attendance,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->logAudit($user, 'ekskul.journal.created', 'ExtracurricularJournal', $journal->id, $journal->toArray(), $request);

            return $journal->load('extracurricular:id,name,schedule_day,schedule_time');
        });
    }

    public function updateJournal(User $user, string $id, array $data, Request $request): ExtracurricularJournal
    {
        $journal = ExtracurricularJournal::with('extracurricular')->findOrFail($id);
        $this->assertSameSchool($user, $journal->extracurricular?->school_id);

        $attendance = $journal->attendance;
        if (array_key_exists('records', $data) || array_key_exists('present_count', $data) || array_key_exists('attendance', $data)) {
            $attendance = $this->buildAttendancePayload($journal->extracurricular, $data, is_array($journal->attendance) ? $journal->attendance : null);
        }

        $journal->update([
            'session_date' => array_key_exists('session_date', $data) ? $data['session_date'] : $journal->session_date,
            'start_time' => array_key_exists('start_time', $data) ? $data['start_time'] : $journal->start_time,
            'end_time' => array_key_exists('end_time', $data) ? $data['end_time'] : $journal->end_time,
            'activity' => array_key_exists('activity', $data) ? $data['activity'] : $journal->activity,
            'attendance' => $attendance,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $journal->notes,
        ]);

        $this->logAudit($user, 'ekskul.journal.updated', 'ExtracurricularJournal', $journal->id, $journal->toArray(), $request);

        return $journal->fresh('extracurricular:id,name,schedule_day,schedule_time');
    }

    public function deleteJournal(User $user, string $id, Request $request): void
    {
        $journal = ExtracurricularJournal::with('extracurricular')->findOrFail($id);
        $this->assertSameSchool($user, $journal->extracurricular?->school_id);

        $journal->delete();
        $this->logAudit($user, 'ekskul.journal.deleted', 'ExtracurricularJournal', $id, ['id' => $id], $request);
    }

    public function listAchievements(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $ekskulId = $request->query('extracurricular_id');
        $level = $request->query('level');
        $search = $request->query('search');

        return EkskulAchievement::query()
            ->with(['extracurricular:id,name', 'student:id,nis,full_name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(is_string($ekskulId) && $ekskulId !== '', fn ($q) => $q->where('extracurricular_id', $ekskulId))
            ->when(is_string($level) && $level !== '', fn ($q) => $q->where('level', $level))
            ->when(is_string($search) && trim($search) !== '', function ($q) use ($search) {
                $pattern = '%'.$this->escapeLike($search).'%';
                $q->where(function ($sub) use ($pattern) {
                    $sub->whereRaw('LOWER(title) LIKE ?', [$pattern])
                        ->orWhereRaw("LOWER(COALESCE(certificate_number, '')) LIKE ?", [$pattern])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ? OR LOWER(nis) LIKE ?', [$pattern, $pattern]));
                });
            })
            ->orderByDesc('issued_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createAchievement(User $user, array $data, Request $request): EkskulAchievement
    {
        $ekskul = $this->assertExtracurricularAccessible($user, $data['extracurricular_id']);
        $student = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $ekskul, $student, $request) {
            if (! empty($data['grade']) && ! empty($data['sync_member_grade'])) {
                $this->assertReportCardNotLocked($user, $student->id);
            }

            $item = EkskulAchievement::create([
                'school_id' => $ekskul->school_id ?? $user->school_id,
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

            if (! empty($data['grade']) && ! empty($data['sync_member_grade'])) {
                ExtracurricularMember::query()
                    ->where('extracurricular_id', $ekskul->id)
                    ->where('student_id', $student->id)
                    ->update(['final_grade' => $data['grade']]);
            }

            $this->logAudit($user, 'ekskul.achievement.created', 'EkskulAchievement', $item->id, $item->toArray(), $request);

            return $item->load(['extracurricular:id,name', 'student:id,nis,full_name']);
        });
    }

    public function updateAchievement(User $user, string $id, array $data, Request $request): EkskulAchievement
    {
        $item = EkskulAchievement::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        if (! empty($data['grade']) && ! empty($data['sync_member_grade'])) {
            $this->assertReportCardNotLocked($user, $item->student_id);
        }

        $item->update([
            'title' => array_key_exists('title', $data) ? $data['title'] : $item->title,
            'level' => array_key_exists('level', $data) ? $data['level'] : $item->level,
            'grade' => array_key_exists('grade', $data) ? $data['grade'] : $item->grade,
            'certificate_number' => array_key_exists('certificate_number', $data) ? $data['certificate_number'] : $item->certificate_number,
            'issued_date' => array_key_exists('issued_date', $data) ? $data['issued_date'] : $item->issued_date,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $item->notes,
        ]);

        if (! empty($data['grade']) && ! empty($data['sync_member_grade'])) {
            ExtracurricularMember::query()
                ->where('extracurricular_id', $item->extracurricular_id)
                ->where('student_id', $item->student_id)
                ->update(['final_grade' => $data['grade']]);
        }

        $this->logAudit($user, 'ekskul.achievement.updated', 'EkskulAchievement', $item->id, $item->toArray(), $request);

        return $item->fresh(['extracurricular:id,name', 'student:id,nis,full_name']);
    }

    public function deleteAchievement(User $user, string $id, Request $request): void
    {
        $item = EkskulAchievement::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'ekskul.achievement.deleted', 'EkskulAchievement', $id, ['id' => $id], $request);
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
