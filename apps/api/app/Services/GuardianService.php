<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Guardian;
use App\Models\RefreshToken;
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use App\Services\Concerns\ChecksMasterSchool;
use App\Support\PaginationHelper;
use App\Support\StudentAudit;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class GuardianService
{
    use ChecksMasterSchool;

    /**
     * BE-MST-04: List guardians with search and counts.
     */
    public function listGuardians(Request $request): LengthAwarePaginator
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Sesi tidak valid atau telah berakhir.');
        }

        // Deny-by-default (P0-06): hanya pemilik master.student.read/write, super_admin, atau guardian (diri sendiri)
        $canReadAll = $user->hasRole('super_admin')
            || $user->hasPermission('master.student.read')
            || $user->hasPermission('master.student.write');

        $isGuardian = $user->hasRole('guardian');

        if (! $canReadAll && ! $isGuardian) {
            throw new HttpException(403, 'Anda tidak memiliki izin untuk melihat daftar wali murid.');
        }

        $limit = PaginationHelper::clamp($request->query('limit'), 20);
        $q = trim((string) $request->query('q', ''));

        $school = $this->schoolScope($user);
        $children = fn ($query) => $query->when($school, fn ($query) => $query->where('students.school_id', $school));
        $query = Guardian::withCount(['students' => $children])->with(['user', 'students' => $children]);

        // Scoping: guardian tanpa izin baca penuh hanya melihat data dirinya sendiri
        if (! $canReadAll) {
            $query->where('user_id', $user->id);
        }
        if ($school) {
            $query->where('guardians.school_id', $school);
        }

        if ($q !== '') {
            $lowerQ = '%'.strtolower($q).'%';
            $query->where(function ($sub) use ($q, $lowerQ) {
                $sub->whereRaw('LOWER(full_name) LIKE ?', [$lowerQ])
                    ->orWhere('phone', 'like', "%{$q}%")
                    ->orWhere('whatsapp_number', 'like', "%{$q}%")
                    ->orWhereRaw('LOWER(COALESCE(occupation, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereHas('students', function ($sq) use ($lowerQ) {
                        $sq->whereRaw('LOWER(full_name) LIKE ?', [$lowerQ]);
                    });
            });
        }

        if ($request->has('has_account') && $request->query('has_account') !== '') {
            $hasAccount = filter_var($request->query('has_account'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($hasAccount === true) {
                $query->whereNotNull('user_id');
            } elseif ($hasAccount === false) {
                $query->whereNull('user_id');
            }
        }

        $relationship = strtolower(trim((string) $request->query('relationship', '')));
        if (in_array($relationship, ['ayah', 'ibu', 'wali'], true)) {
            $query->whereHas('students', function ($sq) use ($relationship) {
                $sq->where('student_guardians.relationship', $relationship);
            });
        }

        $classId = $request->query('class_id');
        if ($classId) {
            $query->whereHas('students.classes', function ($cq) use ($classId) {
                $cq->where('classes.id', $classId)->whereNull('class_students.left_at');
            });
        }

        $sortBy = (string) $request->query('sort_by', 'full_name');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        if ($sortBy === 'students_count') {
            $query->orderBy('students_count', $sortDir)->orderBy('full_name', 'asc');
        } elseif ($sortBy === 'created_at') {
            $query->orderBy('created_at', $sortDir)->orderBy('full_name', 'asc');
        } else {
            $query->orderBy('full_name', $sortDir);
        }

        return $query->paginate($limit);
    }

    /**
     * BE-MST-04: Get single guardian with linked children.
     */
    public function getGuardian(string $id, Request $request): Guardian
    {
        $guardian = Guardian::with([
            'students' => fn ($query) => $query->when($this->schoolScope($request->user()), fn ($q, $school) => $q->where('students.school_id', $school)),
            'students.classes' => function ($q) {
                $q->whereNull('class_students.left_at');
            },
            'students.documents.file',
            'user',
        ])->findOrFail($id);

        if ($request->user()) {
            $this->verifyGuardianAccess($guardian, $request->user());
        }

        return $guardian;
    }

    /**
     * BE-MST-04: Create guardian.
     */
    public function createGuardian(array $data, Request $request): Guardian
    {
        return DB::transaction(function () use ($data, $request) {
            $schoolId = $this->schoolScope($request->user()) ?? $request->user()->school_id;
            $userId = $data['user_id'] ?? null;
            if ($userId) {
                $this->checkPortalAccount(User::findOrFail($userId), $schoolId, 'guardian');
            }

            if (empty($userId) && ($data['create_user_account'] ?? ! empty($data['username']))) {
                $rawUsername = ! empty($data['username']) ? $data['username'] : Str::slug($data['full_name'], '');
                $username = strtolower(trim((string) $rawUsername));
                if (empty($username)) {
                    $username = 'ortu_'.preg_replace('/\D/', '', $data['phone']);
                }

                $baseUsername = $username;
                $counter = 1;
                while (User::where('username', $username)->exists()) {
                    $username = $baseUsername.$counter;
                    $counter++;
                }

                $password = $data['password'];
                $user = User::create([
                    'school_id' => $schoolId,
                    'username' => $username,
                    'email' => ! empty($data['email']) ? strtolower(trim($data['email'])) : null,
                    'phone' => $data['phone'],
                    'password_hash' => Hash::make($password),
                    'status' => 'active',
                    'must_change_password' => true,
                ]);

                $role = Role::ensureSystemRole('guardian', 'Orang Tua / Wali Murid');
                $user->roles()->syncWithoutDetaching([$role->id]);
                $userId = $user->id;
            }

            $guardian = Guardian::create([
                'school_id' => $schoolId,
                'user_id' => $userId,
                'full_name' => $data['full_name'],
                'nik_enc' => ! empty($data['nik']) ? (string) $data['nik'] : null,
                'gender' => $data['gender'] ?? null,
                'birth_place' => $data['birth_place'] ?? null,
                'birth_date' => $data['birth_date'] ?? null,
                'education' => $data['education'] ?? null,
                'phone' => $data['phone'],
                'whatsapp_number' => $data['whatsapp_number'] ?? $data['phone'],
                'email' => $data['email'] ?? null,
                'occupation' => $data['occupation'] ?? null,
                'income_range' => $data['income_range'] ?? null,
                'address' => $data['address'] ?? null,
                'work_address' => $data['work_address'] ?? null,
                'is_alive' => array_key_exists('is_alive', $data) ? (bool) $data['is_alive'] : true,
            ]);

            $this->logAudit(
                $request->user()?->id,
                'guardian.created',
                'Guardian',
                $guardian->id,
                null,
                $guardian->toArray(),
                $request
            );

            return $guardian->load(['user', 'students' => fn ($q) => $q->where('students.school_id', $guardian->school_id)]);
        });
    }

    /**
     * BE-MST-04: Buat atau Reset Akun Login Pengguna untuk Orang Tua / Wali.
     */
    public function createOrResetAccount(string $id, array $data, Request $request): Guardian
    {
        return DB::transaction(function () use ($id, $data, $request) {
            $guardian = Guardian::with('user')->lockForUpdate()->findOrFail($id);
            $this->checkSchoolAccess($request->user(), $guardian->school_id);
            $schoolId = $guardian->school_id ?? $request->user()?->school_id;

            $password = $data['password'];
            $role = Role::ensureSystemRole('guardian', 'Orang Tua / Wali Murid');

            if ($guardian->user) {
                // Reset password akun yang sudah ada
                $user = $guardian->user;
                $this->checkPortalAccount($user, $guardian->school_id, 'guardian');
                $user->must_change_password = true;
                $user->password_hash = Hash::make($password);
                if (! empty($data['username'])) {
                    $user->username = strtolower(trim($data['username']));
                }
                if (isset($data['email'])) {
                    $user->email = ! empty($data['email']) ? strtolower(trim($data['email'])) : null;
                }
                $user->save();
                $user->tokens()->delete();
                RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
                $user->roles()->syncWithoutDetaching([$role->id]);
            } else {
                // Buat akun user baru
                $rawUsername = ! empty($data['username']) ? $data['username'] : Str::slug($guardian->full_name, '');
                $username = strtolower(trim((string) $rawUsername));
                if (empty($username)) {
                    $username = 'ortu_'.preg_replace('/\D/', '', $guardian->phone);
                }

                $baseUsername = $username;
                $counter = 1;
                while (User::where('username', $username)->exists()) {
                    $username = $baseUsername.$counter;
                    $counter++;
                }

                $user = User::create([
                    'school_id' => $schoolId,
                    'username' => $username,
                    'email' => ! empty($data['email']) ? strtolower(trim($data['email'])) : null,
                    'phone' => $guardian->phone,
                    'password_hash' => Hash::make($password),
                    'status' => 'active',
                    'must_change_password' => true,
                ]);

                $user->roles()->syncWithoutDetaching([$role->id]);

                $guardian->user_id = $user->id;
                $guardian->save();
            }

            $this->logAudit(
                $request->user()?->id,
                'guardian.account_provisioned',
                'Guardian',
                $guardian->id,
                null,
                ['user_id' => $user->id, 'username' => $user->username],
                $request
            );

            return $guardian->load(['user', 'students' => fn ($q) => $q->where('students.school_id', $guardian->school_id)]);
        });
    }

    /**
     * BE-MST-04: Update guardian.
     */
    public function updateGuardian(string $id, array $data, Request $request): Guardian
    {
        return DB::transaction(function () use ($id, $data, $request) {
            $guardian = Guardian::findOrFail($id);
            $this->checkSchoolAccess($request->user(), $guardian->school_id);
            if (! empty($data['user_id']) && $data['user_id'] !== $guardian->user_id) {
                $this->checkPortalAccount(User::findOrFail($data['user_id']), $guardian->school_id, 'guardian');
            }
            $oldValue = $guardian->toArray();

            if (! empty($data['nik'])) {
                $guardian->nik_enc = (string) $data['nik'];
            }

            $fields = [
                'full_name', 'gender', 'birth_place', 'birth_date', 'education',
                'phone', 'whatsapp_number', 'email', 'occupation', 'income_range',
                'address', 'work_address', 'is_alive', 'user_id',
            ];
            foreach ($fields as $field) {
                if (array_key_exists($field, $data)) {
                    $guardian->{$field} = $data[$field];
                }
            }

            $guardian->save();

            $this->logAudit(
                $request->user()?->id,
                'guardian.updated',
                'Guardian',
                $guardian->id,
                $oldValue,
                $guardian->toArray(),
                $request
            );

            return $guardian;
        });
    }

    /**
     * BE-MST-04: Delete guardian (soft delete).
     */
    public function deleteGuardian(string $id, Request $request): void
    {
        $guardian = Guardian::findOrFail($id);
        $this->checkSchoolAccess($request->user(), $guardian->school_id);
        $oldValue = $guardian->toArray();

        $guardian->delete();

        $this->logAudit(
            $request->user()?->id,
            'guardian.deleted',
            'Guardian',
            $guardian->id,
            $oldValue,
            null,
            $request
        );
    }

    // =========================================================================
    // STUDENT - GUARDIAN RELATIONSHIP METHODS
    // =========================================================================

    /**
     * BE-MST-04: List guardians of a specific student.
     */
    public function listStudentGuardians(string $studentId, Request $request): Collection
    {
        $student = Student::findOrFail($studentId);

        if ($request->user()) {
            $this->verifyStudentAccess($student, $request->user());
        }

        return $student->guardians()
            ->where('guardians.school_id', $student->school_id)
            ->orderByPivot('is_primary', 'desc')
            ->get();
    }

    /**
     * BE-MST-04: Attach a guardian to a student with relationship and primary flag.
     * Enforces single is_primary = true per student.
     */
    public function attachStudentGuardian(string $studentId, array $data, Request $request): void
    {
        DB::transaction(function () use ($studentId, $data, $request) {
            $guardianId = $data['guardian_id'];
            $student = $this->lockGuardianLink($studentId, $guardianId, $request);
            $isPrimary = ! empty($data['is_primary']);

            $exists = DB::table('student_guardians')
                ->where('student_id', $studentId)
                ->where('guardian_id', $guardianId)
                ->exists();

            if ($exists) {
                throw new HttpException(
                    409,
                    'Wali ini sudah tertaut dengan siswa yang bersangkutan.',
                    null,
                    [],
                    409
                );
            }

            // Single primary guardian rule: deactivate previous primary if this is primary
            if ($isPrimary) {
                DB::table('student_guardians')
                    ->where('student_id', $studentId)
                    ->update(['is_primary' => false]);
            }

            $student->guardians()->attach($guardianId, [
                'relationship' => $data['relationship'],
                'is_primary' => $isPrimary,
            ]);

            $this->logAudit(
                $request->user()?->id,
                'student_guardian.linked',
                'StudentGuardian',
                $studentId,
                null,
                [
                    'student_id' => $studentId,
                    'guardian_id' => $guardianId,
                    'relationship' => $data['relationship'],
                    'is_primary' => $isPrimary,
                ],
                $request
            );
        });
    }

    /**
     * BE-MST-04: Update relationship or primary status between student and guardian.
     */
    public function updateStudentGuardian(string $studentId, string $guardianId, array $data, Request $request): void
    {
        DB::transaction(function () use ($studentId, $guardianId, $data, $request) {
            $student = $this->lockGuardianLink($studentId, $guardianId, $request);

            $existing = DB::table('student_guardians')
                ->where('student_id', $studentId)
                ->where('guardian_id', $guardianId)
                ->first();

            if (! $existing) {
                throw new HttpException(
                    404,
                    'Hubungan perwalian siswa tidak ditemukan.',
                    null,
                    [],
                    404
                );
            }

            $pivotUpdate = [];

            if (isset($data['relationship'])) {
                $pivotUpdate['relationship'] = $data['relationship'];
            }

            if (isset($data['is_primary'])) {
                $isPrimary = (bool) $data['is_primary'];
                $pivotUpdate['is_primary'] = $isPrimary;

                if ($isPrimary) {
                    DB::table('student_guardians')
                        ->where('student_id', $studentId)
                        ->where('guardian_id', '!=', $guardianId)
                        ->update(['is_primary' => false]);
                }
            }

            if (! empty($pivotUpdate)) {
                $student->guardians()->updateExistingPivot($guardianId, $pivotUpdate);
            }

            $this->logAudit(
                $request->user()?->id,
                'student_guardian.updated',
                'StudentGuardian',
                $studentId,
                (array) $existing,
                $pivotUpdate,
                $request
            );
        });
    }

    /**
     * BE-MST-04: Detach a guardian from a student.
     */
    public function detachStudentGuardian(string $studentId, string $guardianId, Request $request): void
    {
        DB::transaction(function () use ($studentId, $guardianId, $request) {
            $student = $this->lockGuardianLink($studentId, $guardianId, $request);

            $existing = DB::table('student_guardians')
                ->where('student_id', $studentId)
                ->where('guardian_id', $guardianId)
                ->first();

            if (! $existing) {
                throw new HttpException(
                    404,
                    'Hubungan perwalian siswa tidak ditemukan.',
                    null,
                    [],
                    404
                );
            }

            $student->guardians()->detach($guardianId);

            $this->logAudit(
                $request->user()?->id,
                'student_guardian.unlinked',
                'StudentGuardian',
                $studentId,
                (array) $existing,
                null,
                $request
            );
        });
    }

    /**
     * Verify guardian IDOR access.
     */
    private function lockGuardianLink(string $studentId, string $guardianId, Request $request): Student
    {
        // Serialize changes to the primary guardian for this student.
        $student = Student::lockForUpdate()->findOrFail($studentId);
        $this->checkSchoolAccess($request->user(), $student->school_id);
        $guardian = Guardian::findOrFail($guardianId);
        if ($student->school_id !== $guardian->school_id) {
            throw new HttpException(403, 'Wali dan siswa harus berasal dari sekolah yang sama.');
        }

        return $student;
    }

    protected function verifyGuardianAccess(Guardian $guardian, User $user): void
    {
        $this->checkSchoolAccess($user, $guardian->school_id);
        if ($user->hasRole('super_admin') || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($guardian->user_id === $user->id) {
            return;
        }

        throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat data wali ini.', null, [], 403);
    }

    /**
     * Verify student IDOR access.
     */
    protected function verifyStudentAccess(Student $student, User $user): void
    {
        $this->checkSchoolAccess($user, $student->school_id);
        if ($user->hasRole('super_admin') || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($student->user_id === $user->id) {
            return;
        }

        if ($user->hasRole('guardian')) {
            $isLinked = DB::table('student_guardians')
                ->join('guardians', 'guardians.id', '=', 'student_guardians.guardian_id')
                ->whereNull('guardians.deleted_at')->where('guardians.user_id', $user->id)
                ->where('student_guardians.student_id', $student->id)
                ->exists();

            if ($isLinked) {
                return;
            }
        }

        if ($user->hasRole('homeroom_teacher') || $user->hasRole('teacher')) {
            $isHomeroom = DB::table('class_students')
                ->join('classes', 'classes.id', '=', 'class_students.class_id')
                ->join('teachers', 'teachers.id', '=', 'classes.homeroom_teacher_id')
                ->where('teachers.user_id', $user->id)
                ->where('class_students.student_id', $student->id)
                ->whereNull('class_students.left_at')
                ->exists();

            if ($isHomeroom) {
                return;
            }
        }

        throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat data wali siswa ini.', null, [], 403);
    }

    /**
     * Helper to write an audit log entry.
     */
    protected function logAudit(
        ?string $actorId,
        string $action,
        string $entity,
        ?string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'school_id' => $request->user()?->school_id,
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => ($entityId && Str::isUuid($entityId)) ? $entityId : null,
                'old_value' => StudentAudit::redact($oldValue),
                'new_value' => StudentAudit::redact($newValue),
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
