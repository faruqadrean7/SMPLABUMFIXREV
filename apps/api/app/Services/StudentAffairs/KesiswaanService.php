<?php

namespace App\Services\StudentAffairs;

use App\Models\AcademicYear;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\Guardian;
use App\Models\School;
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

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $studentsQuery = Student::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        return [
            'total_students' => (clone $studentsQuery)->count(),
            'active_students' => (clone $studentsQuery)->where('status', 'aktif')->count(),
            'graduated_students' => (clone $studentsQuery)->where('status', 'lulus')->count(),
            'mutated_students' => (clone $studentsQuery)->whereIn('status', ['pindah', 'keluar'])->count(),
            'students_with_photo' => (clone $studentsQuery)->whereNotNull('photo_file_id')->count(),
            'students_with_guardian' => (clone $studentsQuery)->whereHas('guardians')->count(),
            'active_scholarships' => StudentScholarship::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'aktif')
                ->count(),
            'active_organizations' => StudentOrganization::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'aktif')
                ->count(),
            'alumni_count' => Alumni::query()
                ->whereHas('student', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
                ->count(),
        ];
    }

    public function listAcademicYearsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicYear::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(['id', 'name', 'start_date', 'end_date', 'is_active'])
            ->orderByDesc('start_date')
            ->get();
    }

    public function listStudentsLookup(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return Student::with(['guardians:id,full_name,phone,whatsapp_number', 'activeClasses:id,name,academic_year_id'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(nis) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(COALESCE(nisn, \'\')) LIKE ?', ["%{$s}%"]);
                });
            })
            ->select([
                'id', 'school_id', 'nis', 'nisn', 'full_name', 'gender',
                'birth_place', 'birth_date', 'photo_file_id', 'status', 'entry_date',
                'address', 'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'phone', 'whatsapp_number', 'living_with', 'distance_km', 'travel_time_minutes', 'transportation_mode',
                'child_order', 'siblings_count', 'orphan_status',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_study_duration_years', 'ijazah_number', 'skhun_number',
                'graduation_year', 'graduation_destination',
            ])
            ->orderBy('full_name')
            ->limit(150)
            ->get();
    }

    public function updateStudentProfile(User $user, string $id, array $data, Request $request): Student
    {
        $student = $this->findStudentScoped($id, $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $old = $student->only([
                'address', 'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'phone', 'whatsapp_number', 'living_with', 'distance_km', 'travel_time_minutes', 'transportation_mode',
                'child_order', 'siblings_count', 'orphan_status',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_study_duration_years', 'ijazah_number', 'skhun_number',
            ]);

            $updates = collect($data)->only(array_keys($old))->all();
            if (! empty($updates)) {
                $student->update($updates);
            }

            $fresh = $student->fresh(['guardians:id,full_name,phone,whatsapp_number', 'activeClasses:id,name,academic_year_id']);
            $this->logAudit($user->id, 'kesiswaan.student_profile.updated', 'Student', $student->id, $old, $updates, $request);

            return $fresh;
        });
    }

    public function listClassesLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SchoolClass::with(['academicYear:id,name', 'homeroomTeacher:id,full_name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(['id', 'name', 'grade_level_id', 'academic_year_id', 'homeroom_teacher_id', 'capacity'])
            ->orderBy('name')
            ->get();
    }

    public function listClassHistories(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return ClassStudent::with([
            'student:id,nis,nisn,full_name,school_id,status',
            'class:id,name,grade_level_id,academic_year_id,homeroom_teacher_id',
            'class.academicYear:id,name',
            'class.homeroomTeacher:id,full_name',
        ])
            ->whereHas('student', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, function ($s) use ($search) {
                        $term = mb_strtolower(trim($search));
                        $s->where(function ($sub) use ($term) {
                            $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$term}%"])
                                ->orWhereRaw('LOWER(nis) LIKE ?', ["%{$term}%"]);
                        });
                    });
            })
            ->orderByDesc('joined_at')
            ->limit(150)
            ->get();
    }

    public function promoteStudent(User $user, array $data, Request $request): ClassStudent
    {
        $student = $this->findStudentScoped($data['student_id'], $user);
        $targetClass = $this->findClassScoped($data['target_class_id'], $user);

        if ($student->school_id && $targetClass->school_id && (string) $student->school_id !== (string) $targetClass->school_id) {
            throw new HttpException(403, 'Akses ditolak: Kelas tujuan berada di luar sekolah asal siswa.');
        }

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

            return $record->load([
                'student:id,nis,full_name',
                'class:id,name,grade_level_id,academic_year_id,homeroom_teacher_id',
                'class.academicYear:id,name',
                'class.homeroomTeacher:id,full_name',
            ]);
        });
    }

    public function graduateStudent(User $user, array $data, Request $request): Alumni
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $oldStatus = $student->status;
            $gradDate = $data['graduated_at'] ?? now()->toDateString();
            $gradYear = (int) ($data['graduation_year'] ?? date('Y'));

            $alumni = app(StudentGraduationService::class)->graduate($student, $gradDate, [
                'graduation_year' => $gradYear,
                'reason' => 'Kelulusan tahun '.$gradYear,
                'next_institution' => $data['next_institution'] ?? null,
                'study_program' => $data['study_program'] ?? null,
                'ijazah_number' => $data['ijazah_number'] ?? null,
                'current_status' => $data['current_status'] ?? null,
            ]);

            $this->logAudit($user->id, 'kesiswaan.student.graduated', 'Student', $student->id, ['status' => $oldStatus], [
                'status' => 'lulus',
                'graduation_year' => $gradYear,
                'alumni_id' => $alumni->id,
            ], $request);

            return $alumni->load('student:id,nis,nisn,full_name,ijazah_number');
        });
    }

    // -------------------------------------------------------------------------
    // ALUMNI
    // -------------------------------------------------------------------------

    public function listAlumni(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return Alumni::with('student:id,nis,nisn,full_name,school_id,ijazah_number')
            ->whereHas('student', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, function ($s) use ($search) {
                        $s->where(function ($sub) use ($search) {
                            $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"])
                                ->orWhereRaw('LOWER(nis) LIKE ?', ["%{$search}%"]);
                        });
                    });
            })
            ->when(! empty($filters['graduation_year']), fn ($q) => $q->where('graduation_year', (int) $filters['graduation_year']))
            ->orderByDesc('graduation_year')
            ->limit(150)
            ->get();
    }

    public function updateAlumni(User $user, string $id, array $data, Request $request): Alumni
    {
        $alumni = $this->findAlumniScoped($id, $user);
        $old = $alumni->toArray();

        $alumni->update(collect($data)->only([
            'graduation_year', 'current_status', 'next_institution', 'study_program',
            'occupation', 'company_name', 'phone', 'email', 'address', 'is_public',
        ])->all());

        if (! empty($data['next_institution']) && $alumni->student) {
            $alumni->student->update(['graduation_destination' => $data['next_institution']]);
        }

        $fresh = $alumni->fresh()->load('student:id,nis,nisn,full_name,ijazah_number');
        $this->logAudit($user->id, 'kesiswaan.alumni.updated', 'Alumni', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteAlumni(User $user, string $id, Request $request): void
    {
        $alumni = $this->findAlumniScoped($id, $user);
        $old = $alumni->toArray();
        $alumni->delete();
        $this->logAudit($user->id, 'kesiswaan.alumni.deleted', 'Alumni', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // MUTASI SISWA
    // -------------------------------------------------------------------------

    public function listMutations(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return StudentMutation::with('student:id,nis,nisn,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['mutation_type']), fn ($q) => $q->where('mutation_type', $filters['mutation_type']))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(origin_or_target_school) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(COALESCE(sk_number, \'\')) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"])
                            ->orWhereRaw('LOWER(nis) LIKE ?', ["%{$search}%"]));
                });
            })
            ->orderByDesc('mutation_date')
            ->paginate(20);
    }

    public function createMutation(User $user, array $data, Request $request): StudentMutation
    {
        $student = $this->findStudentScoped($data['student_id'], $user);

        return DB::transaction(function () use ($student, $data, $user, $request) {
            $status = $data['status'] ?? 'selesai';
            $mutation = StudentMutation::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'mutation_type' => $data['mutation_type'],
                'mutation_date' => $data['mutation_date'],
                'origin_or_target_school' => $data['origin_or_target_school'],
                'sk_number' => $data['sk_number'] ?? null,
                'reason' => $data['reason'] ?? null,
                'status' => $status,
                'created_by' => $user->id,
            ]);

            if ($status === 'selesai') {
                $this->syncMutationStudentState($student, $mutation);
            }

            $this->logAudit($user->id, 'kesiswaan.mutation.created', 'StudentMutation', $mutation->id, null, $mutation->toArray(), $request);

            return $mutation->load('student:id,nis,nisn,full_name');
        });
    }

    public function updateMutation(User $user, string $id, array $data, Request $request): StudentMutation
    {
        $mutation = $this->findScoped(StudentMutation::class, $id, $user);

        return DB::transaction(function () use ($mutation, $id, $data, $user, $request) {
            $old = $mutation->toArray();

            $mutation->update(collect($data)->only([
                'mutation_type', 'mutation_date', 'origin_or_target_school', 'sk_number', 'reason', 'status',
            ])->all());

            $student = Student::find($mutation->student_id);
            if ($student) {
                if ($mutation->status === 'selesai') {
                    $this->syncMutationStudentState($student, $mutation);
                } elseif ($old['status'] === 'selesai' && $mutation->status === 'diproses' && $mutation->mutation_type === 'keluar') {
                    $student->update(['status' => 'aktif']);
                    if ($student->user_id) {
                        User::where('id', $student->user_id)->update(['status' => 'active']);
                    }
                }
            }

            $fresh = $mutation->fresh()->load('student:id,nis,nisn,full_name');
            $this->logAudit($user->id, 'kesiswaan.mutation.updated', 'StudentMutation', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteMutation(User $user, string $id, Request $request): void
    {
        $mutation = $this->findScoped(StudentMutation::class, $id, $user);
        $old = $mutation->toArray();
        $mutation->delete();
        $this->logAudit($user->id, 'kesiswaan.mutation.deleted', 'StudentMutation', $id, $old, null, $request);
    }

    private function syncMutationStudentState(Student $student, StudentMutation $mutation): void
    {
        if ($mutation->mutation_type === 'keluar') {
            $student->update([
                'status' => 'pindah',
                'mutation_destination' => $mutation->origin_or_target_school,
                'mutation_letter_no' => $mutation->sk_number,
                'mutation_reason' => $mutation->reason,
            ]);

            ClassStudent::where('student_id', $student->id)
                ->whereNull('left_at')
                ->update(['left_at' => $mutation->mutation_date?->format('Y-m-d') ?? now()->toDateString()]);

            if ($student->user_id) {
                User::where('id', $student->user_id)->update(['status' => 'inactive']);
            }

            StudentStatusHistory::create([
                'student_id' => $student->id,
                'status' => 'pindah',
                'reason' => 'Mutasi keluar ke '.$mutation->origin_or_target_school,
                'effective_date' => $mutation->mutation_date?->format('Y-m-d') ?? now()->toDateString(),
            ]);
        } elseif ($mutation->mutation_type === 'masuk') {
            $student->update([
                'status' => 'aktif',
                'transfer_from_school' => $mutation->origin_or_target_school,
                'transfer_reason' => $mutation->reason,
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // BEASISWA SISWA
    // -------------------------------------------------------------------------

    public function listScholarships(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return StudentScholarship::with('student:id,nis,nisn,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(program_name) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(COALESCE(provider, \'\')) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createScholarship(User $user, array $data, Request $request): StudentScholarship
    {
        $student = $this->findStudentScoped($data['student_id'], $user);
        $yearLabel = trim((string) ($data['academic_year_label'] ?? '2026/2027'));
        $programName = trim((string) $data['program_name']);
        $status = (string) ($data['status'] ?? 'aktif');

        if (! in_array($status, ['batal', 'ditolak', 'selesai'], true)) {
            $this->assertNoDuplicateScholarship($student->id, $programName, $yearLabel);
        }

        $item = StudentScholarship::create([
            'school_id' => $student->school_id ?? $user->school_id,
            'student_id' => $student->id,
            'program_name' => $programName,
            'provider' => $data['provider'] ?? null,
            'academic_year_label' => $yearLabel,
            'amount' => $data['amount'] ?? 0,
            'status' => $status,
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'kesiswaan.scholarship.created', 'StudentScholarship', $item->id, null, $item->toArray(), $request);

        return $item->load('student:id,nis,nisn,full_name');
    }

    public function updateScholarship(User $user, string $id, array $data, Request $request): StudentScholarship
    {
        $item = $this->findScoped(StudentScholarship::class, $id, $user);
        $old = $item->toArray();

        $nextProgram = trim((string) ($data['program_name'] ?? $item->program_name));
        $nextYear = trim((string) ($data['academic_year_label'] ?? $item->academic_year_label));
        $nextStatus = (string) ($data['status'] ?? $item->status);

        if (! in_array($nextStatus, ['batal', 'ditolak', 'selesai'], true)) {
            $this->assertNoDuplicateScholarship($item->student_id, $nextProgram, $nextYear, $item->id);
        }

        $item->update(collect($data)->only([
            'program_name', 'provider', 'academic_year_label', 'amount', 'status', 'notes',
        ])->all());

        $fresh = $item->fresh()->load('student:id,nis,nisn,full_name');
        $this->logAudit($user->id, 'kesiswaan.scholarship.updated', 'StudentScholarship', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    /**
     * EXT-02: Cegah duplikasi manfaat beasiswa aktif yang sama untuk siswa & tahun ajaran yang sama.
     */
    protected function assertNoDuplicateScholarship(string $studentId, string $programName, string $yearLabel, ?string $ignoreId = null): void
    {
        $exists = StudentScholarship::where('student_id', $studentId)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->whereRaw('LOWER(program_name) = ?', [mb_strtolower($programName)])
            ->whereRaw('LOWER(academic_year_label) = ?', [mb_strtolower($yearLabel)])
            ->whereNotIn('status', ['batal', 'ditolak', 'selesai'])
            ->exists();

        if ($exists) {
            throw new HttpException(422, 'Siswa sudah memiliki beasiswa aktif pada program dan tahun ajaran yang sama.');
        }
    }

    public function deleteScholarship(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(StudentScholarship::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'kesiswaan.scholarship.deleted', 'StudentScholarship', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // ORGANISASI SISWA (OSIS / MPK / DLL)
    // -------------------------------------------------------------------------

    public function listOrganizations(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return StudentOrganization::with(['student:id,nis,nisn,full_name', 'student.activeClasses:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(organization_name) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(position) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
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

        return $item->load(['student:id,nis,nisn,full_name', 'student.activeClasses:id,name']);
    }

    public function updateOrganization(User $user, string $id, array $data, Request $request): StudentOrganization
    {
        $item = $this->findScoped(StudentOrganization::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'organization_name', 'position', 'period_label', 'status',
        ])->all());

        $fresh = $item->fresh()->load(['student:id,nis,nisn,full_name', 'student.activeClasses:id,name']);
        $this->logAudit($user->id, 'kesiswaan.organization.updated', 'StudentOrganization', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteOrganization(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(StudentOrganization::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'kesiswaan.organization.deleted', 'StudentOrganization', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // DATA KELUARGA & WALI
    // -------------------------------------------------------------------------

    public function listStudentFamilies(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return Student::with([
            'guardians:id,full_name,phone,whatsapp_number,occupation,income_range,education',
            'activeClasses:id,name',
        ])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(nis) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(COALESCE(nisn, \'\')) LIKE ?', ["%{$s}%"]);
                });
            })
            ->select(['id', 'school_id', 'nis', 'nisn', 'full_name', 'child_order', 'siblings_count', 'orphan_status', 'living_with'])
            ->orderBy('full_name')
            ->limit(150)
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
            ], static fn ($v) => $v !== null && $v !== '');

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

    public function updateStudentFamily(User $user, string $studentId, string $guardianId, array $data, Request $request): Student
    {
        $student = $this->findStudentScoped($studentId, $user);
        $guardian = $student->guardians()->where('guardians.id', $guardianId)->firstOrFail();

        return DB::transaction(function () use ($student, $guardian, $data, $user, $request) {
            $old = $guardian->toArray();

            $studentUpdates = array_filter([
                'child_order' => $data['child_order'] ?? null,
                'siblings_count' => $data['siblings_count'] ?? null,
                'orphan_status' => $data['orphan_status'] ?? null,
                'living_with' => $data['living_with'] ?? null,
            ], static fn ($v) => $v !== null && $v !== '');

            if (! empty($studentUpdates)) {
                $student->update($studentUpdates);
            }

            $guardian->update(array_filter([
                'full_name' => $data['guardian_name'] ?? null,
                'phone' => $data['phone'] ?? null,
                'whatsapp_number' => $data['whatsapp_number'] ?? ($data['phone'] ?? null),
                'occupation' => $data['occupation'] ?? null,
                'income_range' => $data['income_range'] ?? null,
                'education' => $data['education'] ?? null,
            ], static fn ($v) => $v !== null));

            $isPrimary = array_key_exists('is_primary', $data) ? (bool) $data['is_primary'] : (bool) ($guardian->pivot->is_primary ?? false);
            if ($isPrimary) {
                DB::table('student_guardians')
                    ->where('student_id', $student->id)
                    ->update(['is_primary' => false]);
            }

            $student->guardians()->updateExistingPivot($guardian->id, [
                'relationship' => $data['relationship'] ?? ($guardian->pivot->relationship ?? 'wali'),
                'is_primary' => $isPrimary,
            ]);

            $this->logAudit($user->id, 'kesiswaan.family.updated', 'Guardian', $guardian->id, $old, [
                'student_id' => $student->id,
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

    // -------------------------------------------------------------------------
    // KARTU PELAJAR PDF
    // -------------------------------------------------------------------------

    public function findStudentForCardPdf(User $user, string $studentId, Request $request): array
    {
        $student = $this->findStudentScoped($studentId, $user);
        $student->load('activeClasses');

        $schoolName = null;
        if ($student->school_id) {
            $schoolName = School::where('id', $student->school_id)->value('name');
        }

        $this->logAudit($user->id, 'kesiswaan.student_card.downloaded', 'Student', $student->id, null, [
            'nis' => $student->nis,
        ], $request);

        return [$student, $schoolName];
    }

    // -------------------------------------------------------------------------
    // SCOPING & AUDIT HELPERS
    // -------------------------------------------------------------------------

    private function findStudentScoped(string $id, User $user): Student
    {
        $student = Student::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($student->school_id) && (string) $student->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Siswa berada di luar sekolah penugasan Anda.');
        }

        return $student;
    }

    private function findClassScoped(string $id, User $user): SchoolClass
    {
        $schoolClass = SchoolClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($schoolClass->school_id) && (string) $schoolClass->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Kelas berada di luar sekolah penugasan Anda.');
        }

        return $schoolClass;
    }

    private function findAlumniScoped(string $id, User $user): Alumni
    {
        $alumni = Alumni::with('student')->findOrFail($id);
        $student = $alumni->student;
        if ($student && ! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($student->school_id) && (string) $student->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data alumni berada di luar sekolah penugasan Anda.');
        }

        return $alumni;
    }

    private function findScoped(string $modelClass, string $id, User $user)
    {
        $record = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($record->school_id) && (string) $record->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data berada di luar sekolah penugasan Anda.');
        }

        return $record;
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
