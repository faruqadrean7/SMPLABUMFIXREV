<?php

namespace App\Services\StudentAffairs;

use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\Guardian;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentMutation;
use App\Models\StudentOrganization;
use App\Models\StudentScholarship;
use App\Models\StudentStatusHistory;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class KesiswaanService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listStudentsLookup(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return Student::with(['guardians:id,full_name,phone', 'activeClasses:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = trim($search);
                $q->where(function ($sub) use ($s) {
                    $sub->where('full_name', 'ilike', "%{$s}%")
                        ->orWhere('nis', 'ilike', "%{$s}%");
                });
            })
            ->select(['id', 'school_id', 'nis', 'nisn', 'full_name', 'gender', 'address', 'status', 'entry_date', 'origin_school_name', 'phone', 'whatsapp_number', 'living_with'])
            ->orderBy('full_name')
            ->limit(100)
            ->get();
    }

    public function listClassesLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SchoolClass::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(['id', 'name', 'grade_level_id'])
            ->orderBy('name')
            ->get();
    }

    public function listClassHistories(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return ClassStudent::with(['student:id,nis,full_name,school_id', 'class:id,name,grade_level_id'])
            ->whereHas('student', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->where('full_name', 'ilike', '%'.trim($search).'%'));
            })
            ->orderByDesc('joined_at')
            ->limit(100)
            ->get();
    }

    public function promoteStudent(User $user, array $data, Request $request): ClassStudent
    {
        $student = $this->findStudentScoped($data['student_id'], $user);
        $targetClass = SchoolClass::findOrFail($data['target_class_id']);

        return DB::transaction(function () use ($student, $targetClass, $data, $user, $request) {
            // Tutup keanggotaan kelas aktif sebelumnya agar riwayat kelas tetap tersimpan
            ClassStudent::where('student_id', $student->id)
                ->whereNull('left_at')
                ->update(['left_at' => $data['joined_at'] ?? now()->toDateString()]);

            $record = ClassStudent::create([
                'class_id' => $targetClass->id,
                'student_id' => $student->id,
                'joined_at' => $data['joined_at'] ?? now()->toDateString(),
            ]);

            $this->logAudit($user->id, 'kesiswaan.student.promoted', 'ClassStudent', $record->id, null, $record->toArray(), $request);

            return $record->load(['student:id,nis,full_name', 'class:id,name,grade_level_id']);
        });
    }

    public function graduateStudent(User $user, array $data, Request $request): Alumni
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $oldStatus = $student->status;
            $student->update(['status' => 'lulus']);

            ClassStudent::where('student_id', $student->id)
                ->whereNull('left_at')
                ->update(['left_at' => now()->toDateString()]);

            StudentStatusHistory::create([
                'student_id' => $student->id,
                'status' => 'lulus',
                'reason' => 'Kelulusan tahun '.($data['graduation_year'] ?? date('Y')),
                'effective_date' => now()->toDateString(),
            ]);

            $alumni = Alumni::updateOrCreate(
                ['student_id' => $student->id],
                [
                    'graduation_year' => (int) ($data['graduation_year'] ?? date('Y')),
                    'current_status' => 'lanjut_studi',
                    'next_institution' => $data['next_institution'] ?? null,
                    'address' => $student->address,
                ]
            );

            $this->logAudit($user->id, 'kesiswaan.student.graduated', 'Student', $student->id, ['status' => $oldStatus], ['status' => 'lulus', 'alumni_id' => $alumni->id], $request);

            return $alumni->load('student:id,nis,full_name');
        });
    }

    public function listAlumni(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Alumni::with('student:id,nis,nisn,full_name,school_id')
            ->whereHas('student', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->orderByDesc('graduation_year')
            ->limit(100)
            ->get();
    }

    public function listMutations(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return StudentMutation::with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('mutation_date')
            ->paginate(20);
    }

    public function createMutation(User $user, array $data, Request $request): StudentMutation
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $mutation = StudentMutation::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'mutation_type' => $data['mutation_type'],
                'mutation_date' => $data['mutation_date'],
                'origin_or_target_school' => $data['origin_or_target_school'],
                'sk_number' => $data['sk_number'] ?? null,
                'reason' => $data['reason'] ?? null,
                'status' => $data['status'] ?? 'selesai',
                'created_by' => $user->id,
            ]);

            if ($data['mutation_type'] === 'keluar') {
                $student->update(['status' => 'pindah']);
                StudentStatusHistory::create([
                    'student_id' => $student->id,
                    'status' => 'pindah',
                    'reason' => 'Mutasi keluar ke '.$data['origin_or_target_school'],
                    'effective_date' => $data['mutation_date'],
                ]);
            }

            $this->logAudit($user->id, 'kesiswaan.mutation.created', 'StudentMutation', $mutation->id, null, $mutation->toArray(), $request);

            return $mutation->load('student:id,nis,full_name');
        });
    }

    public function listScholarships(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return StudentScholarship::with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createScholarship(User $user, array $data, Request $request): StudentScholarship
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        $item = StudentScholarship::create([
            'school_id' => $student->school_id ?? $user->school_id,
            'student_id' => $student->id,
            'program_name' => $data['program_name'],
            'provider' => $data['provider'] ?? null,
            'academic_year_label' => $data['academic_year_label'] ?? '2026/2027',
            'amount' => $data['amount'] ?? 0,
            'status' => $data['status'] ?? 'aktif',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'kesiswaan.scholarship.created', 'StudentScholarship', $item->id, null, $item->toArray(), $request);

        return $item->load('student:id,nis,full_name');
    }

    public function listOrganizations(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return StudentOrganization::with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createOrganization(User $user, array $data, Request $request): StudentOrganization
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        $item = StudentOrganization::create([
            'school_id' => $student->school_id ?? $user->school_id,
            'student_id' => $student->id,
            'organization_name' => $data['organization_name'] ?? 'OSIS',
            'position' => $data['position'],
            'period_label' => $data['period_label'] ?? '2026/2027',
            'status' => $data['status'] ?? 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'kesiswaan.organization.created', 'StudentOrganization', $item->id, null, $item->toArray(), $request);

        return $item->load('student:id,nis,full_name');
    }

    public function listStudentFamilies(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return Student::with([
            'guardians:id,full_name,phone,whatsapp_number,occupation,income_range,education',
            'activeClasses:id,name',
        ])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = trim($search);
                $q->where(function ($sub) use ($s) {
                    $sub->where('full_name', 'ilike', "%{$s}%")
                        ->orWhere('nis', 'ilike', "%{$s}%")
                        ->orWhere('nisn', 'ilike', "%{$s}%");
                });
            })
            ->select(['id', 'school_id', 'nis', 'nisn', 'full_name', 'child_order', 'siblings_count', 'orphan_status', 'living_with'])
            ->orderBy('full_name')
            ->limit(100)
            ->get();
    }

    public function createStudentFamily(User $user, array $data, Request $request): Student
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $studentUpdates = array_filter([
                'child_order' => $data['child_order'] ?? null,
                'siblings_count' => $data['siblings_count'] ?? null,
                'orphan_status' => $data['orphan_status'] ?? null,
                'living_with' => $data['living_with'] ?? null,
            ], fn ($v) => $v !== null && $v !== '');

            if (! empty($studentUpdates)) {
                $student->update($studentUpdates);
            }

            $guardian = Guardian::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'full_name' => $data['guardian_name'],
                'phone' => $data['phone'] ?? null,
                'whatsapp_number' => $data['whatsapp_number'] ?? ($data['phone'] ?? null),
                'occupation' => $data['occupation'] ?? null,
                'income_range' => $data['income_range'] ?? null,
                'education' => $data['education'] ?? null,
                'is_alive' => true,
            ]);

            $isPrimary = (bool) ($data['is_primary'] ?? false);
            if ($isPrimary) {
                DB::table('student_guardians')
                    ->where('student_id', $student->id)
                    ->update(['is_primary' => false]);
            }

            $student->guardians()->attach($guardian->id, [
                'relationship' => $data['relationship'],
                'is_primary' => $isPrimary,
            ]);

            $this->logAudit($user->id, 'kesiswaan.family.created', 'Guardian', $guardian->id, null, [
                'student_id' => $student->id,
                'relationship' => $data['relationship'],
                'guardian_name' => $guardian->full_name,
                'is_primary' => $isPrimary,
            ], $request);

            return $student->fresh(['guardians:id,full_name,phone,whatsapp_number,occupation,income_range,education', 'activeClasses:id,name']);
        });
    }

    public function deleteStudentGuardian(User $user, string $studentId, string $guardianId, Request $request): void
    {
        $student = $this->findStudentScoped($studentId, $user);
        $student->guardians()->detach($guardianId);

        $this->logAudit($user->id, 'kesiswaan.family.detached', 'Student', $student->id, [
            'guardian_id' => $guardianId,
        ], null, $request);
    }

    private function findStudentScoped(string $id, User $user): Student
    {
        $student = Student::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($student->school_id) && (string) $student->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Siswa berada di luar sekolah penugasan Anda.');
        }

        return $student;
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
