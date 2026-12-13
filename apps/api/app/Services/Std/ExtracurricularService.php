<?php

namespace App\Services\Std;

use App\Models\ActivityDocument;
use App\Models\AuditLog;
use App\Models\Extracurricular;
use App\Models\ExtracurricularJournal;
use App\Models\ExtracurricularMember;
use App\Models\Guardian;
use App\Models\ReportCard;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use App\Services\Storage\FileStorageService;
use App\Support\PaginationHelper;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ExtracurricularService
{
    protected FileStorageService $fileStorageService;

    public function __construct(?FileStorageService $fileStorageService = null)
    {
        $this->fileStorageService = $fileStorageService ?? app(FileStorageService::class);
    }

    // =========================================================================
    // 1. MASTER EKSTRAKURIKULER
    // =========================================================================

    public function listExtracurriculars(array $filters, ?User $user = null): LengthAwarePaginator
    {
        $query = Extracurricular::with('coach')->orderBy('name', 'asc');

        if ($user && ! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where(function ($q) use ($user) {
                    $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
                });
            } else {
                $query->whereNull('school_id');
            }
        }

        if (! empty($filters['category'])) {
            $query->where('category', $filters['category']);
        }

        if (isset($filters['is_active'])) {
            $query->where('is_active', (bool) $filters['is_active']);
        }

        if (! empty($filters['coach_id'])) {
            $query->where('coach_id', $filters['coach_id']);
        }

        if (! empty($filters['search'])) {
            $kw = '%'.trim((string) $filters['search']).'%';
            $query->where(function ($q) use ($kw) {
                $q->whereIlike('name', $kw)
                    ->orWhereIlike('category', $kw);
            });
        }

        return $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 15));
    }

    public function getExtracurricular(string $id, ?User $user = null): Extracurricular
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $ekskul = Extracurricular::with('coach')->findOrFail($id);
        $this->assertEkskulAccessConsistency($user, $ekskul);

        $isCoach = $ekskul->coach && (string) $ekskul->coach->user_id === (string) $user->id;

        if ($user->hasRole('super_admin') || $this->isStaffOrAdmin($user) || $isCoach) {
            $ekskul->load(['members.student', 'journals']);
            $docs = ActivityDocument::with(['file', 'uploader:id,username'])
                ->where('extracurricular_id', $ekskul->id)
                ->get()
                ->filter(function (ActivityDocument $doc) use ($user) {
                    if ($user->hasRole('super_admin') || ! $doc->file) {
                        return true;
                    }

                    return $this->fileStorageService->matchesUserSchool($user, $doc->file->school_id);
                })
                ->values();
            $ekskul->setRelation('documents', $docs);

            return $ekskul;
        }

        $allowedStudentIds = $this->resolveActiveMemberStudentIdsForViewer($user, $ekskul);

        $members = ExtracurricularMember::with([
            'student:id,school_id,user_id,nis,nisn,full_name,gender,status,program_type',
        ])
            ->where('extracurricular_id', $ekskul->id)
            ->whereIn('student_id', $allowedStudentIds)
            ->where('status', 'aktif')
            ->get();
        $ekskul->setRelation('members', $members);

        $journals = ExtracurricularJournal::where('extracurricular_id', $ekskul->id)
            ->orderBy('session_date', 'desc')
            ->get()
            ->map(fn (ExtracurricularJournal $journal) => $this->sanitizeJournalForStudentIds($journal, $allowedStudentIds))
            ->values();
        $ekskul->setRelation('journals', $journals);

        $documents = ActivityDocument::with(['file', 'uploader:id,username'])
            ->where('extracurricular_id', $ekskul->id)
            ->get()
            ->filter(function (ActivityDocument $doc) use ($user) {
                if (! $doc->file) {
                    return true;
                }

                return $this->fileStorageService->matchesUserSchool($user, $doc->file->school_id);
            })
            ->values();
        $ekskul->setRelation('documents', $documents);

        return $ekskul;
    }

    public function createExtracurricular(array $data, Request $request): Extracurricular
    {
        $user = $request->user();
        $this->authorizeStaffOrAdmin($user);

        if (! $user?->hasRole('super_admin')) {
            if (array_key_exists('school_id', $data) && $data['school_id'] !== null && (string) $data['school_id'] !== (string) $user?->school_id) {
                throw new HttpException(403, 'Akses ditolak: Tidak dapat membuat ekstrakurikuler untuk sekolah lain.');
            }
            if (empty($user?->school_id) && School::query()->exists()) {
                throw new HttpException(403, 'Akses ditolak: Akun pengelola tidak terikat pada sekolah yang sah.');
            }
        } elseif (! empty($data['school_id']) && ! School::where('id', $data['school_id'])->exists()) {
            throw new HttpException(422, 'Sekolah yang dipilih tidak ditemukan.');
        }

        $schoolId = $user?->hasRole('super_admin')
            ? ($data['school_id'] ?? $user?->school_id)
            : $user?->school_id;

        if (! empty($data['coach_id']) && $user) {
            $this->assertCoachMatchesSchool($user, (string) $data['coach_id'], $schoolId);
        }

        $ekskul = Extracurricular::create([
            'school_id' => $schoolId,
            'coach_id' => $data['coach_id'] ?? null,
            'name' => $data['name'],
            'category' => $data['category'] ?? null,
            'description' => $data['description'] ?? null,
            'quota' => (int) ($data['quota'] ?? 30),
            'schedule_day' => $data['schedule_day'] ?? null,
            'schedule_time' => $data['schedule_time'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->logAudit($user?->id, 'extracurricular.create', 'extracurriculars', $ekskul->id, null, $ekskul->toArray(), $request);

        return $ekskul->fresh('coach');
    }

    public function updateExtracurricular(string $id, array $data, Request $request): Extracurricular
    {
        $user = $request->user();
        $ekskul = Extracurricular::with('coach')->findOrFail($id);

        $this->authorizeManageEkskul($user, $ekskul);

        if (! $user?->hasRole('super_admin')) {
            if (empty($user?->school_id) && School::query()->exists()) {
                throw new HttpException(403, 'Akses ditolak: Akun pengelola tidak terikat pada sekolah yang sah.');
            }
            if (array_key_exists('school_id', $data) && $data['school_id'] !== null && (string) $data['school_id'] !== (string) $ekskul->school_id) {
                throw new HttpException(403, 'Akses ditolak: Tidak diizinkan memindahkan sekolah ekstrakurikuler.');
            }
        } elseif (! empty($data['school_id']) && ! School::where('id', $data['school_id'])->exists()) {
            throw new HttpException(422, 'Sekolah yang dipilih tidak ditemukan.');
        }

        if (! empty($data['coach_id']) && $user) {
            $targetSchoolId = $user->hasRole('super_admin')
                ? ($data['school_id'] ?? $ekskul->school_id)
                : $ekskul->school_id;
            $this->assertCoachMatchesSchool($user, (string) $data['coach_id'], $targetSchoolId);
        }

        $oldValues = $ekskul->toArray();
        $allowedKeys = ['name', 'coach_id', 'category', 'description', 'quota', 'schedule_day', 'schedule_time', 'is_active'];
        if ($user?->hasRole('super_admin') && array_key_exists('school_id', $data)) {
            $allowedKeys[] = 'school_id';
        }
        $payload = array_intersect_key($data, array_flip($allowedKeys));
        $ekskul->update($payload);

        $this->logAudit($user?->id, 'extracurricular.update', 'extracurriculars', $ekskul->id, $oldValues, $ekskul->fresh()->toArray(), $request);

        return $ekskul->fresh('coach');
    }

    public function deleteExtracurricular(string $id, Request $request): bool
    {
        $user = $request->user();
        $this->authorizeStaffOrAdmin($user);

        $ekskul = Extracurricular::with('coach')->findOrFail($id);
        $this->assertEkskulAccessConsistency($user, $ekskul);

        if ($ekskul->active_members_count > 0) {
            throw new HttpException(422, 'Ekstrakurikuler tidak dapat dihapus karena masih memiliki anggota aktif.');
        }

        $oldValues = $ekskul->toArray();
        $ekskul->delete();

        $this->logAudit($user?->id, 'extracurricular.delete', 'extracurriculars', $id, $oldValues, null, $request);

        return true;
    }

    // =========================================================================
    // 2. PENDAFTARAN ANGGOTA & PENILAIAN RAPOR
    // =========================================================================

    public function listMembers(?string $extracurricularId, array $filters, ?User $user = null): LengthAwarePaginator
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $ekskul = ! empty($extracurricularId)
            ? Extracurricular::with('coach')->findOrFail($extracurricularId)
            : null;
        $requestedStudentId = ! empty($filters['student_id']) ? (string) $filters['student_id'] : null;
        $allowedSelfStudentIds = [];
        $scopedStudentIds = null;
        $scopedCoachId = null;

        if ($user->hasRole('super_admin')) {
            // Super admin retains full cross-school read scope
        } elseif ($this->isStaffOrAdmin($user)) {
            if ($ekskul) {
                $this->assertEkskulAccessConsistency($user, $ekskul);
            }
            if ($requestedStudentId !== null) {
                $targetStudent = Student::with('user')->findOrFail($requestedStudentId);
                if (! $this->fileStorageService->matchesUserSchool($user, $targetStudent->school_id)
                    || ! $this->fileStorageService->matchesUserSchool($user, $targetStudent->user?->school_id)) {
                    throw new HttpException(403, 'Akses ditolak: Data siswa berada di luar sekolah penugasan Anda.');
                }
                if ($ekskul) {
                    $this->assertEkskulAccessConsistency($user, $ekskul, $targetStudent);
                }
            }
        } elseif ($this->isStudent($user)) {
            $student = Student::with('user')->where('user_id', $user->id)->first();
            if (! $student) {
                throw new HttpException(403, 'Akses ditolak: Profil siswa tidak ditemukan.');
            }
            if (! $this->fileStorageService->matchesUserSchool($user, $student->school_id)
                || ! $this->fileStorageService->matchesUserSchool($user, $student->user?->school_id)
                || (! empty($student->school_id) && ! empty($student->user?->school_id) && (string) $student->school_id !== (string) $student->user->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Data sekolah siswa tidak konsisten.');
            }
            if ($requestedStudentId !== null && $requestedStudentId !== (string) $student->id) {
                throw new HttpException(403, 'Akses ditolak: Anda hanya dapat melihat keanggotaan ekstrakurikuler milik Anda sendiri.');
            }
            if ($ekskul) {
                $this->assertEkskulAccessConsistency($user, $ekskul, $student);
                $isActiveMember = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                    ->where('student_id', $student->id)
                    ->where('status', 'aktif')
                    ->exists();
                if (! $isActiveMember) {
                    throw new HttpException(403, 'Akses ditolak: Anda hanya dapat melihat keanggotaan pada ekstrakurikuler yang Anda ikuti.');
                }
            }
            $allowedSelfStudentIds = [(string) $student->id];
            $scopedStudentIds = $allowedSelfStudentIds;
        } elseif ($this->isGuardian($user)) {
            $guardian = Guardian::where('user_id', $user->id)->first();
            if (! $guardian || ! $this->fileStorageService->matchesUserSchool($user, $guardian->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Profil wali murid tidak valid atau berada di luar sekolah.');
            }

            $children = $guardian->students()->with('user')->get();
            $consistentChildIds = [];
            foreach ($children as $child) {
                if (! $this->fileStorageService->matchesUserSchool($user, $child->school_id)
                    || ! $this->fileStorageService->matchesUserSchool($user, $child->user?->school_id)) {
                    throw new HttpException(403, 'Akses ditolak: Relasi sekolah antara wali murid dan siswa tidak konsisten.');
                }
                if ($ekskul) {
                    $this->assertEkskulAccessConsistency($user, $ekskul, $child);
                }
                $consistentChildIds[] = (string) $child->id;
            }

            if ($requestedStudentId !== null && ! in_array($requestedStudentId, $consistentChildIds, true)) {
                throw new HttpException(403, 'Akses ditolak: Siswa tersebut bukan anak asuh Anda.');
            }

            $candidateChildIds = $requestedStudentId !== null ? [$requestedStudentId] : $consistentChildIds;
            if (empty($candidateChildIds)) {
                throw new HttpException(403, 'Akses ditolak: Tidak ada data anak yang terhubung pada akun wali ini.');
            }

            if ($ekskul) {
                $activeChildMemberIds = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                    ->whereIn('student_id', $candidateChildIds)
                    ->where('status', 'aktif')
                    ->pluck('student_id')
                    ->map(fn ($id) => (string) $id)
                    ->all();
                if (empty($activeChildMemberIds)) {
                    throw new HttpException(403, 'Akses ditolak: Wali murid hanya dapat melihat keanggotaan anak pada ekstrakurikuler yang diikuti secara aktif.');
                }
                $allowedSelfStudentIds = $activeChildMemberIds;
            } else {
                $allowedSelfStudentIds = $candidateChildIds;
            }
            $scopedStudentIds = $allowedSelfStudentIds;
        } elseif ($user->hasRole('teacher') || $user->teacher()->exists()) {
            $teacher = Teacher::where('user_id', $user->id)->first();
            if (! $teacher || ! $this->fileStorageService->matchesUserSchool($user, $teacher->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Profil pembina tidak ditemukan atau di luar sekolah Anda.');
            }

            if ($ekskul) {
                $this->assertEkskulAccessConsistency($user, $ekskul);
                if (! $ekskul->coach || (string) $ekskul->coach->user_id !== (string) $user->id) {
                    throw new HttpException(403, 'Akses ditolak: Hanya pembina ekstrakurikuler ini yang berwenang melihat daftar anggotanya.');
                }
                if ($requestedStudentId !== null) {
                    $targetStudent = Student::with('user')->findOrFail($requestedStudentId);
                    $this->assertEkskulAccessConsistency($user, $ekskul, $targetStudent);
                }
            } elseif ($requestedStudentId !== null) {
                $targetStudent = Student::with('user')->findOrFail($requestedStudentId);
                if (! $this->fileStorageService->matchesUserSchool($user, $targetStudent->school_id)
                    || ! $this->fileStorageService->matchesUserSchool($user, $targetStudent->user?->school_id)) {
                    throw new HttpException(403, 'Akses ditolak: Data siswa berada di luar sekolah penugasan Anda.');
                }
                $coachesStudentEkskul = ExtracurricularMember::where('student_id', $targetStudent->id)
                    ->whereHas('extracurricular', fn ($eq) => $eq->where('coach_id', $teacher->id))
                    ->exists();
                if (! $coachesStudentEkskul) {
                    throw new HttpException(403, 'Akses ditolak: Anda bukan pembina ekstrakurikuler bagi siswa tersebut.');
                }
            }

            $scopedCoachId = (string) $teacher->id;
        } else {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang melihat daftar anggota ekstrakurikuler.');
        }

        $query = ExtracurricularMember::with(['student.classes', 'extracurricular.coach'])
            ->orderBy('created_at', 'desc');

        if (! $user->hasRole('super_admin')) {
            $query->whereHas('extracurricular', function ($eq) use ($user) {
                if (! empty($user->school_id)) {
                    $eq->whereNull('school_id')->orWhere('school_id', $user->school_id);
                } else {
                    $eq->whereNull('school_id');
                }
            });
            $query->whereHas('student', function ($sq) use ($user) {
                if (! empty($user->school_id)) {
                    $sq->whereNull('school_id')->orWhere('school_id', $user->school_id);
                } else {
                    $sq->whereNull('school_id');
                }
            });
        }

        if ($scopedCoachId !== null) {
            $query->whereHas('extracurricular', fn ($eq) => $eq->where('coach_id', $scopedCoachId));
        }

        if ($scopedStudentIds !== null) {
            $query->whereIn('student_id', $scopedStudentIds);
        } elseif ($requestedStudentId !== null) {
            $query->where('student_id', $requestedStudentId);
        }

        if (! empty($extracurricularId)) {
            $query->where('extracurricular_id', $extracurricularId);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['role'])) {
            $query->where('role', $filters['role']);
        }

        if (! empty($filters['search'])) {
            $kw = '%'.trim((string) $filters['search']).'%';
            $query->whereHas('student', function ($q) use ($kw) {
                $q->whereIlike('full_name', $kw)
                    ->orWhereIlike('nis', $kw);
            });
        }

        $paginator = $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 20));
        $paginator->setCollection(
            $paginator->getCollection()->map(function (ExtracurricularMember $member) use ($user, $allowedSelfStudentIds) {
                $isManager = $user->hasRole('super_admin')
                    || $this->isStaffOrAdmin($user)
                    || ($member->extracurricular?->coach && (string) $member->extracurricular->coach->user_id === (string) $user->id);
                $isOwnerSelf = in_array((string) $member->student_id, $allowedSelfStudentIds, true);

                if (! $isManager && ! $isOwnerSelf) {
                    $member->makeHidden(['final_grade']);
                }

                return $member;
            })
        );

        return $paginator;
    }

    public function registerMember(array $data, Request $request): ExtracurricularMember
    {
        $user = $request->user();

        return DB::transaction(function () use ($data, $user, $request) {
            $ekskul = Extracurricular::with('coach')
                ->where('id', $data['extracurricular_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if (! $ekskul->is_active) {
                throw new HttpException(422, 'Pendaftaran ditutup: Ekstrakurikuler ini sedang tidak aktif.');
            }

            // Tentukan student_id dan validasi otorisasi
            $studentId = $data['student_id'] ?? null;
            if ($this->isStudent($user)) {
                $student = Student::with('user')->where('user_id', $user->id)->firstOrFail();
                $this->assertEkskulAccessConsistency($user, $ekskul, $student);
                $studentId = $student->id;
            } else {
                $this->authorizeManageEkskul($user, $ekskul);
                if (! $studentId) {
                    throw new HttpException(422, 'ID siswa wajib disertakan.');
                }
                $targetStudent = Student::with('user')->findOrFail($studentId);
                $this->assertEkskulAccessConsistency($user, $ekskul, $targetStudent);
            }

            // Cek kuota aktif secara atomik
            $activeCount = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('status', 'aktif')
                ->count();

            if ($activeCount >= $ekskul->quota) {
                throw new HttpException(422, 'Kuota pendaftaran ekstrakurikuler ini telah penuh.');
            }

            // Cek apakah sudah terdaftar
            $existing = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('student_id', $studentId)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                if ($existing->status === 'aktif') {
                    throw new HttpException(422, 'Siswa sudah terdaftar aktif di ekstrakurikuler ini.');
                }

                // Aktifkan kembali
                $oldValues = $existing->toArray();
                $existing->update([
                    'status' => 'aktif',
                    'role' => $data['role'] ?? $existing->role,
                    'joined_at' => Carbon::now()->toDateString(),
                ]);

                $this->logAudit($user?->id, 'extracurricular_member.rejoin', 'extracurricular_members', $existing->id, $oldValues, $existing->fresh()->toArray(), $request);

                return $existing->fresh(['extracurricular', 'student']);
            }

            $member = ExtracurricularMember::create([
                'extracurricular_id' => $ekskul->id,
                'student_id' => $studentId,
                'role' => $data['role'] ?? 'anggota',
                'status' => 'aktif',
                'joined_at' => Carbon::now()->toDateString(),
            ]);

            $this->logAudit($user?->id, 'extracurricular_member.register', 'extracurricular_members', $member->id, null, $member->toArray(), $request);

            return $member->fresh(['extracurricular', 'student']);
        });
    }

    public function updateMember(string $memberId, array $data, Request $request): ExtracurricularMember
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $member = ExtracurricularMember::with(['extracurricular.coach', 'student.user'])->findOrFail($memberId);
        if (! $member->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Keanggotaan tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        $this->authorizeManageEkskul($user, $member->extracurricular);

        if (! $member->student) {
            throw new HttpException(403, 'Akses ditolak: Data siswa pada keanggotaan ini tidak ditemukan atau telah dihapus.');
        }
        $this->assertEkskulAccessConsistency($user, $member->extracurricular, $member->student);

        // Jika mengubah nilai rapor, pastikan rapor semester siswa belum dikunci
        if (isset($data['final_grade']) && ! ($user->hasRole('super_admin'))) {
            $isLocked = ReportCard::where('student_id', $member->student_id)
                ->where('status', 'locked')
                ->exists();

            if ($isLocked) {
                throw new HttpException(422, 'Rapor semester siswa telah dikunci. Perubahan nilai ekstrakurikuler tidak diizinkan tanpa pembukaan kunci oleh administrator.');
            }
        }

        $oldValues = $member->toArray();
        $member->update($data);

        $this->logAudit($user->id, 'extracurricular_member.update', 'extracurricular_members', $member->id, $oldValues, $member->fresh()->toArray(), $request);

        return $member->fresh(['extracurricular', 'student']);
    }

    public function removeMember(string $memberId, Request $request): bool
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $member = ExtracurricularMember::with(['extracurricular.coach', 'student.user'])->findOrFail($memberId);
        if (! $member->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Keanggotaan tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        if ($member->student) {
            $this->assertEkskulAccessConsistency($user, $member->extracurricular, $member->student);
        }

        // Boleh dilakukan oleh siswa bersangkutan (keluar) atau pembina/staf
        $isSelf = $this->isStudent($user)
            && $member->student !== null
            && (string) $member->student->user_id === (string) $user->id
            && $this->fileStorageService->matchesUserSchool($user, $member->student->school_id);
        if (! $isSelf && ! $this->canManageEkskul($user, $member->extracurricular)) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengeluarkan anggota ini.');
        }

        $oldValues = $member->toArray();
        $member->update(['status' => 'keluar']);

        $this->logAudit($user->id, 'extracurricular_member.remove', 'extracurricular_members', $memberId, $oldValues, $member->fresh()->toArray(), $request);

        return true;
    }

    // =========================================================================
    // 3. JURNAL KEGIATAN & PRESENSI
    // =========================================================================

    public function listJournals(string $extracurricularId, ?User $user = null): LengthAwarePaginator
    {
        $ekskul = Extracurricular::with('coach')->findOrFail($extracurricularId);
        $this->authorizeReadEkskul($user, $ekskul);

        $paginator = ExtracurricularJournal::where('extracurricular_id', $extracurricularId)
            ->orderBy('session_date', 'desc')
            ->paginate(15);

        if ($user && $this->isStudent($user) && ! $this->isStaffOrAdmin($user)) {
            $studentId = Student::where('user_id', $user->id)->value('id');
            $allowedIds = $studentId ? [(string) $studentId] : [];
            $paginator->setCollection(
                $paginator->getCollection()->map(
                    fn (ExtracurricularJournal $journal) => $this->sanitizeJournalForStudentIds($journal, $allowedIds)
                )
            );
        }

        return $paginator;
    }

    public function getJournal(string $id, ?User $user = null): ExtracurricularJournal
    {
        $journal = ExtracurricularJournal::with('extracurricular.coach')->findOrFail($id);
        if (! $journal->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Jurnal kegiatan tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        $this->authorizeReadEkskul($user, $journal->extracurricular);

        if ($user && $this->isStudent($user) && ! $this->isStaffOrAdmin($user)) {
            $studentId = Student::where('user_id', $user->id)->value('id');
            $journal = $this->sanitizeJournalForStudentIds($journal, $studentId ? [(string) $studentId] : []);
        }

        return $journal;
    }

    public function createJournal(array $data, Request $request): ExtracurricularJournal
    {
        $user = $request->user();
        $ekskul = Extracurricular::with('coach')->findOrFail($data['extracurricular_id']);

        $this->authorizeManageEkskul($user, $ekskul);

        // Validasi bahwa seluruh siswa yang dicatat dalam attendance adalah anggota aktif ekskul ini
        if (! empty($data['attendance'])) {
            $studentIds = collect($data['attendance'])->pluck('student_id')->unique()->all();
            $validMemberCount = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('status', 'aktif')
                ->whereIn('student_id', $studentIds)
                ->count();

            if ($validMemberCount !== count($studentIds)) {
                throw new HttpException(422, 'Presensi hanya dapat dicatat untuk anggota aktif pada ekstrakurikuler ini.');
            }
        }

        $journal = ExtracurricularJournal::create([
            'extracurricular_id' => $ekskul->id,
            'session_date' => $data['session_date'],
            'start_time' => $data['start_time'] ?? null,
            'end_time' => $data['end_time'] ?? null,
            'activity' => $data['activity'],
            'attendance' => $data['attendance'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]);

        $this->logAudit($user?->id, 'extracurricular_journal.create', 'extracurricular_journals', $journal->id, null, $journal->toArray(), $request);

        return $journal->fresh('extracurricular');
    }

    public function deleteJournal(string $id, Request $request): bool
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $journal = ExtracurricularJournal::with('extracurricular.coach')->findOrFail($id);
        if (! $journal->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Jurnal kegiatan tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        $this->authorizeManageEkskul($user, $journal->extracurricular);

        $oldValues = $journal->toArray();
        $journal->delete();

        $this->logAudit($user->id, 'extracurricular_journal.delete', 'extracurricular_journals', $id, $oldValues, null, $request);

        return true;
    }

    // =========================================================================
    // 4. REPOSITORI DOKUMEN PROPOSAL & LAPORAN KEGIATAN
    // =========================================================================

    public function listDocuments(array $filters, ?User $user = null): LengthAwarePaginator
    {
        if ($user && ! empty($filters['extracurricular_id'])) {
            $ekskul = Extracurricular::with('coach')->findOrFail($filters['extracurricular_id']);
            $this->authorizeReadEkskul($user, $ekskul);
        }

        $query = ActivityDocument::with(['extracurricular', 'file', 'uploader'])
            ->orderBy('created_at', 'desc');

        if ($user && ! $user->hasRole('super_admin')) {
            $query->whereHas('extracurricular', function ($eq) use ($user) {
                if (! empty($user->school_id)) {
                    $eq->whereNull('school_id')->orWhere('school_id', $user->school_id);
                } else {
                    $eq->whereNull('school_id');
                }
            });

            if (! $this->isStaffOrAdmin($user)) {
                $studentId = $this->isStudent($user)
                    ? Student::where('user_id', $user->id)->value('id')
                    : null;

                $query->whereHas('extracurricular', function ($eq) use ($user, $studentId) {
                    $eq->whereHas('coach', fn ($cq) => $cq->where('user_id', $user->id));
                    if ($studentId) {
                        $eq->orWhereHas('members', function ($mq) use ($studentId) {
                            $mq->where('student_id', $studentId)->where('status', 'aktif');
                        });
                    }
                });
            }
        }

        if (! empty($filters['extracurricular_id'])) {
            $query->where('extracurricular_id', $filters['extracurricular_id']);
        }

        if (! empty($filters['doc_type'])) {
            $query->where('doc_type', $filters['doc_type']);
        }

        if (! empty($filters['search'])) {
            $kw = '%'.trim((string) $filters['search']).'%';
            $query->where(function ($q) use ($kw) {
                $q->whereIlike('title', $kw)
                    ->orWhereIlike('description', $kw);
            });
        }

        return $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 15));
    }

    public function getDocument(string $id, ?User $user = null): ActivityDocument
    {
        $doc = ActivityDocument::with(['extracurricular.coach', 'file', 'uploader'])->findOrFail($id);
        if (! $doc->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Dokumen tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        $this->authorizeReadEkskul($user, $doc->extracurricular);

        if ($user && ! $user->hasRole('super_admin') && $doc->file && ! $this->fileStorageService->matchesUserSchool($user, $doc->file->school_id)) {
            throw new HttpException(403, 'Akses ditolak: Berkas dokumen berada di luar sekolah penugasan Anda.');
        }

        return $doc;
    }

    public function createDocument(array $data, Request $request): ActivityDocument
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $doc = DB::transaction(function () use ($data, $user, $request) {
            $ekskul = Extracurricular::with('coach')
                ->where('id', $data['extracurricular_id'])
                ->lockForUpdate()
                ->firstOrFail();
            $this->authorizeManageEkskul($user, $ekskul);

            $this->fileStorageService->authorizeFileAttachment(
                (string) $data['file_id'],
                $user,
                $ekskul->school_id,
                false
            );

            $created = ActivityDocument::create([
                'extracurricular_id' => $data['extracurricular_id'],
                'file_id' => $data['file_id'],
                'doc_type' => $data['doc_type'],
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'uploaded_by' => $user->id,
            ]);

            $this->logAudit($user->id, 'activity_document.create', 'activity_documents', $created->id, null, $created->toArray(), $request);

            return $created;
        });

        return $doc->fresh(['extracurricular', 'file', 'uploader']);
    }

    public function deleteDocument(string $id, Request $request): bool
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $doc = ActivityDocument::with(['extracurricular.coach', 'file'])->findOrFail($id);
        if (! $doc->extracurricular) {
            throw new HttpException(403, 'Akses ditolak: Dokumen tidak memiliki relasi ekstrakurikuler yang valid.');
        }

        $this->assertEkskulAccessConsistency($user, $doc->extracurricular);

        if (! $user->hasRole('super_admin') && $doc->file && ! $this->fileStorageService->matchesUserSchool($user, $doc->file->school_id)) {
            throw new HttpException(403, 'Akses ditolak: Berkas dokumen berada di luar sekolah penugasan Anda.');
        }

        $canDelete = $user->hasRole('super_admin')
            || $this->isStaffOrAdmin($user)
            || ($doc->uploaded_by && (string) $doc->uploaded_by === (string) $user->id)
            || ($doc->extracurricular->coach && (string) $doc->extracurricular->coach->user_id === (string) $user->id);
        if (! $canDelete) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang menghapus dokumen ini.');
        }

        $oldValues = $doc->toArray();
        $doc->delete();

        $this->logAudit($user->id, 'activity_document.delete', 'activity_documents', $id, $oldValues, null, $request);

        return true;
    }

    // =========================================================================
    // OTORISASI & HELPERS
    // =========================================================================

    public function isStudent(?User $user): bool
    {
        return $user?->hasRole(['student', 'siswa']) ?? false;
    }

    public function isGuardian(?User $user): bool
    {
        return $user?->hasRole(['guardian', 'parent']) ?? false;
    }

    public function isStaffOrAdmin(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $user->hasRole('admin') ||
            $user->hasRole('super_admin') ||
            $user->hasRole('kesiswaan') ||
            $user->hasRole('student_affairs') ||
            $user->hasRole('ekstrakurikuler_staff') ||
            $user->hasPermission('ekstrakurikuler.manage') ||
            $user->hasPermission('extracurricular.manage');
    }

    /**
     * Resolusi daftar student_id aktif yang sah diakses oleh siswa atau wali murid pada detail ekstrakurikuler.
     *
     * @return array<int, string>
     */
    protected function resolveActiveMemberStudentIdsForViewer(User $user, Extracurricular $ekskul): array
    {
        if ($this->isStudent($user)) {
            $student = Student::with('user')->where('user_id', $user->id)->first();
            if (! $student) {
                throw new HttpException(403, 'Akses ditolak: Profil siswa tidak ditemukan.');
            }

            $this->assertEkskulAccessConsistency($user, $ekskul, $student);

            $isActiveMember = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('student_id', $student->id)
                ->where('status', 'aktif')
                ->exists();

            if (! $isActiveMember) {
                throw new HttpException(403, 'Akses ditolak: Anda hanya dapat mengakses detail ekstrakurikuler yang Anda ikuti.');
            }

            return [(string) $student->id];
        }

        if ($this->isGuardian($user)) {
            $guardian = Guardian::where('user_id', $user->id)->first();
            if (! $guardian || ! $this->fileStorageService->matchesUserSchool($user, $guardian->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Profil wali murid tidak valid atau berada di luar sekolah.');
            }

            $children = $guardian->students()->with('user')->get();
            $activeChildIds = [];

            foreach ($children as $child) {
                $this->assertEkskulAccessConsistency($user, $ekskul, $child);
                $isActiveChildMember = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                    ->where('student_id', $child->id)
                    ->where('status', 'aktif')
                    ->exists();
                if ($isActiveChildMember) {
                    $activeChildIds[] = (string) $child->id;
                }
            }

            if (empty($activeChildIds)) {
                throw new HttpException(403, 'Akses ditolak: Wali murid hanya dapat mengakses detail ekstrakurikuler yang diikuti anak secara aktif.');
            }

            return $activeChildIds;
        }

        throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses detail ekstrakurikuler ini.');
    }

    /**
     * Pangkas catatan pembina internal dan presensi siswa lain agar tidak bocor ke siswa/wali.
     *
     * @param  array<int, string>  $studentIds
     */
    protected function sanitizeJournalForStudentIds(ExtracurricularJournal $journal, array $studentIds): ExtracurricularJournal
    {
        if (is_array($journal->attendance)) {
            $journal->setAttribute('attendance', array_values(array_filter(
                $journal->attendance,
                fn ($entry) => is_array($entry) && in_array((string) ($entry['student_id'] ?? ''), $studentIds, true)
            )));
        }

        $journal->setAttribute('notes', null);

        return $journal;
    }

    public function canManageEkskul(?User $user, Extracurricular $ekskul): bool
    {
        if (! $user) {
            return false;
        }

        if ($user->hasRole('super_admin')) {
            return true;
        }

        try {
            $this->assertEkskulAccessConsistency($user, $ekskul);
        } catch (HttpException) {
            return false;
        }

        if ($this->isStaffOrAdmin($user)) {
            return true;
        }

        $ekskul->loadMissing('coach');

        return $ekskul->coach && (string) $ekskul->coach->user_id === (string) $user->id;
    }

    protected function assertEkskulAccessConsistency(?User $user, Extracurricular $ekskul, ?Student $student = null): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if ($user->hasRole('super_admin')) {
            return;
        }

        $ekskul->loadMissing('coach');
        $schoolIds = array_values(array_unique(array_filter([
            $ekskul->school_id,
            $ekskul->coach?->school_id,
            $student?->school_id,
            $student?->user?->school_id,
        ], fn ($v) => ! empty($v))));

        if (count($schoolIds) > 1) {
            throw new HttpException(403, 'Akses ditolak: Relasi sekolah pada ekstrakurikuler, pembina, atau siswa tidak konsisten.');
        }

        if (! $this->fileStorageService->matchesUserSchool($user, $schoolIds[0] ?? null)) {
            throw new HttpException(403, 'Akses ditolak: Data ekstrakurikuler berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertCoachMatchesSchool(User $user, string $coachId, ?string $ekskulSchoolId): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }

        $coach = Teacher::find($coachId);
        if (! $coach) {
            return;
        }

        if (! empty($ekskulSchoolId) && ! empty($coach->school_id) && (string) $coach->school_id !== (string) $ekskulSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Pembina berasal dari sekolah lain.');
        }

        if (! $this->fileStorageService->matchesUserSchool($user, $coach->school_id)) {
            throw new HttpException(403, 'Akses ditolak: Pembina berada di luar sekolah penugasan Anda.');
        }
    }

    protected function authorizeReadEkskul(?User $user, Extracurricular $ekskul): void
    {
        $this->assertEkskulAccessConsistency($user, $ekskul);

        if ($user->hasRole('super_admin') || $this->isStaffOrAdmin($user)) {
            return;
        }

        $ekskul->loadMissing('coach');
        if ($ekskul->coach && (string) $ekskul->coach->user_id === (string) $user->id) {
            return;
        }

        if ($this->isStudent($user)) {
            $student = Student::with('user')->where('user_id', $user->id)->first();
            if (! $student) {
                throw new HttpException(403, 'Akses ditolak: Profil siswa tidak ditemukan.');
            }

            $this->assertEkskulAccessConsistency($user, $ekskul, $student);

            $isActiveMember = ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('student_id', $student->id)
                ->where('status', 'aktif')
                ->exists();

            if ($isActiveMember) {
                return;
            }

            throw new HttpException(403, 'Akses ditolak: Anda hanya dapat mengakses jurnal dan dokumen ekstrakurikuler yang Anda ikuti.');
        }

        throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses data ekstrakurikuler ini.');
    }

    protected function authorizeStaffOrAdmin(?User $user): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if (! $this->isStaffOrAdmin($user)) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengelola data ekstrakurikuler.');
        }
    }

    protected function authorizeManageEkskul(?User $user, Extracurricular $ekskul): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if (! $this->canManageEkskul($user, $ekskul)) {
            throw new HttpException(403, 'Akses ditolak: Hanya pembina ekstrakurikuler ini atau staf kesiswaan yang berwenang.');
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
            // Audit log failure must not fail the transaction
        }
    }
}
