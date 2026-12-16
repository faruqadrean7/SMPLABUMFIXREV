<?php

namespace App\Services;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AssignmentSubmissionVersion;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\File;
use App\Models\GradePeriod;
use App\Models\Guardian;
use App\Models\LearningMaterial;
use App\Models\Notification;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Services\Storage\FileStorageService;
use App\Support\PaginationHelper;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class LmsService
{
    // =========================================================================
    // 1. Learning Materials (Materi Pembelajaran)
    // =========================================================================

    /**
     * BE-ACD-07: Daftar materi pembelajaran dengan filter & scoping peran.
     */
    public function listMaterials(array $filters, Request $request): LengthAwarePaginator
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $student = Student::where('user_id', $currentUser->id)->first();
        $guardian = Guardian::where('user_id', $currentUser->id)->first();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        $query = LearningMaterial::with(['class', 'subject', 'teacher', 'file'])
            ->orderBy('created_at', 'desc');

        if (! $currentUser->hasRole('super_admin')) {
            if (! empty($currentUser->school_id)) {
                $query->whereHas('class', fn ($q) => $q->where('school_id', $currentUser->school_id));
            } else {
                $query->whereHas('class', fn ($q) => $q->whereNull('school_id'));
            }
        }

        if (! $isAdmin) {
            if ($student) {
                // Siswa hanya melihat materi pada kelas-kelas aktif yang diikutinya
                $studentClassIds = ClassStudent::where('student_id', $student->id)
                    ->whereNull('left_at')
                    ->pluck('class_id');
                $query->whereIn('class_id', $studentClassIds);
            } elseif ($guardian) {
                // Wali murid melihat materi kelas aktif anak-anaknya
                $childIds = $guardian->students()->pluck('students.id');
                $childClassIds = ClassStudent::whereIn('student_id', $childIds)
                    ->whereNull('left_at')
                    ->pluck('class_id');
                $query->whereIn('class_id', $childClassIds);
            } elseif ($teacher) {
                $this->applyTeacherSubjectClassScope($query, $teacher);
            } else {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat materi pembelajaran.');
            }
        }

        if (! empty($filters['class_id'])) {
            $query->where('class_id', $filters['class_id']);
        }

        if (! empty($filters['subject_id'])) {
            $query->where('subject_id', $filters['subject_id']);
        }

        if (! empty($filters['teacher_id'])) {
            $query->where('teacher_id', $filters['teacher_id']);
        }

        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $perPage = PaginationHelper::clamp($filters['per_page'] ?? null, 15);

        return $query->paginate($perPage);
    }

    /**
     * BE-ACD-07: Unggah materi pembelajaran baru.
     */
    public function createMaterial(array $data, Request $request): LearningMaterial
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && ! $teacher) {
            throw new HttpException(403, 'Hanya guru atau administrator yang dapat mengunggah materi pembelajaran.');
        }

        $class = SchoolClass::findOrFail($data['class_id']);
        $subject = Subject::findOrFail($data['subject_id']);
        $this->assertLearningRecordSchoolScope($currentUser, $class, $subject, $teacher);
        if (! $isAdmin && $teacher) {
            $this->authorizeTeacherClassAccess($teacher, $class, (string) $subject->id);
        }

        $teacherId = $teacher
            ? $teacher->id
            : ((! empty($currentUser->school_id) ? Teacher::where('school_id', $currentUser->school_id)->first()?->id : null)
                ?? Teacher::first()?->id);

        $fileId = $data['file_id'] ?? null;
        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("learning-materials/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $currentUser->school_id,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'learning-materials',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif (! empty($fileId)) {
            $this->authorizeFileAttachmentOwnership((string) $fileId, $currentUser);
        }

        $contentMeta = array_filter([
            'video_url' => $data['video_url'] ?? null,
            'external_url' => $data['video_url'] ?? ($data['external_url'] ?? null),
            'content_body' => $data['content_body'] ?? null,
        ], fn ($v) => $v !== null && $v !== '');

        return DB::transaction(function () use ($data, $teacherId, $fileId, $contentMeta, $currentUser, $request) {
            $material = LearningMaterial::create([
                'class_id' => $data['class_id'],
                'subject_id' => $data['subject_id'],
                'teacher_id' => $teacherId,
                'title' => trim($data['title']),
                'description' => isset($data['description']) ? trim($data['description']) : null,
                'file_id' => $fileId,
                'chapter_title' => isset($data['chapter_title']) ? trim((string) $data['chapter_title']) : null,
                'material_type' => $data['material_type'] ?? 'PDF',
                'publish_at' => $data['publish_at'] ?? null,
                'downloadable' => array_key_exists('downloadable', $data) ? (bool) $data['downloadable'] : true,
                'content_meta' => ! empty($contentMeta) ? $contentMeta : null,
            ]);

            $this->logAudit(
                $currentUser->id,
                'learning_material.created',
                'LearningMaterial',
                $material->id,
                null,
                $material->toArray(),
                $request
            );

            return $material->load(['class', 'subject', 'teacher', 'file']);
        });
    }

    /**
     * BE-ACD-07: Detail materi pembelajaran.
     */
    public function getMaterialDetail(string $id, Request $request): LearningMaterial
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $student = Student::where('user_id', $currentUser->id)->first();
        $guardian = Guardian::where('user_id', $currentUser->id)->first();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        $material = LearningMaterial::with(['class', 'subject', 'teacher', 'file'])->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $material->class, $material->subject, $material->teacher);

        if (! $isAdmin) {
            if ($student) {
                $isEnrolled = ClassStudent::where('class_id', $material->class_id)
                    ->where('student_id', $student->id)
                    ->whereNull('left_at')
                    ->exists();
                if (! $isEnrolled) {
                    throw new HttpException(403, 'Anda tidak terdaftar pada kelas materi pembelajaran ini.');
                }
            } elseif ($guardian) {
                $childIds = $guardian->students()->pluck('students.id');
                $isChildEnrolled = ClassStudent::where('class_id', $material->class_id)
                    ->whereIn('student_id', $childIds)
                    ->whereNull('left_at')
                    ->exists();
                if (! $isChildEnrolled) {
                    throw new HttpException(403, 'Materi pembelajaran ini bukan milik kelas anak asuh Anda.');
                }
            } elseif ($teacher) {
                if (! $this->teacherCanAccessClassAndSubject($teacher, (string) $material->class_id, (string) $material->subject_id, (string) $material->teacher_id)) {
                    throw new HttpException(403, 'Anda tidak memiliki hak akses ke materi pembelajaran kelas ini.');
                }
            } else {
                throw new HttpException(403, 'Anda tidak memiliki hak akses ke materi pembelajaran ini.');
            }
        }

        return $material;
    }

    /**
     * BE-ACD-07: Perbarui materi pembelajaran.
     */
    public function updateMaterial(string $id, array $data, Request $request): LearningMaterial
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $material = LearningMaterial::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $material->class, $material->subject, $material->teacher);
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $material->teacher_id)) {
            throw new HttpException(403, 'Anda tidak memiliki hak akses untuk mengubah materi pembelajaran ini.');
        }

        $fileId = $material->file_id;
        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("learning-materials/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $currentUser->school_id,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'learning-materials',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif (array_key_exists('file_id', $data)) {
            if (! empty($data['file_id']) && (string) $data['file_id'] !== (string) $material->file_id) {
                $this->authorizeFileAttachmentOwnership((string) $data['file_id'], $currentUser);
            }
            $fileId = $data['file_id'];
        }

        return DB::transaction(function () use ($material, $data, $fileId, $currentUser, $request) {
            $oldData = $material->toArray();

            if (isset($data['title'])) {
                $material->title = trim($data['title']);
            }
            if (array_key_exists('description', $data)) {
                $material->description = $data['description'] !== null ? trim($data['description']) : null;
            }
            if (array_key_exists('chapter_title', $data)) {
                $material->chapter_title = $data['chapter_title'] !== null ? trim((string) $data['chapter_title']) : null;
            }
            if (array_key_exists('material_type', $data) && $data['material_type'] !== null) {
                $material->material_type = (string) $data['material_type'];
            }
            if (array_key_exists('publish_at', $data)) {
                $material->publish_at = $data['publish_at'];
            }
            if (array_key_exists('downloadable', $data) && $data['downloadable'] !== null) {
                $material->downloadable = (bool) $data['downloadable'];
            }
            if (array_key_exists('video_url', $data) || array_key_exists('content_body', $data)) {
                $existingMeta = is_array($material->content_meta) ? $material->content_meta : [];
                if (array_key_exists('video_url', $data)) {
                    $existingMeta['video_url'] = $data['video_url'];
                    $existingMeta['external_url'] = $data['video_url'];
                }
                if (array_key_exists('content_body', $data)) {
                    $existingMeta['content_body'] = $data['content_body'];
                }
                $material->content_meta = array_filter($existingMeta, fn ($v) => $v !== null && $v !== '');
            }
            $material->file_id = $fileId;
            $material->save();

            $this->logAudit(
                $currentUser->id,
                'learning_material.updated',
                'LearningMaterial',
                $material->id,
                $oldData,
                $material->toArray(),
                $request
            );

            return $material->load(['class', 'subject', 'teacher', 'file']);
        });
    }

    /**
     * BE-ACD-07: Hapus materi pembelajaran.
     */
    public function deleteMaterial(string $id, Request $request): bool
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $material = LearningMaterial::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $material->class, $material->subject, $material->teacher);
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $material->teacher_id)) {
            throw new HttpException(403, 'Anda tidak memiliki hak akses untuk menghapus materi pembelajaran ini.');
        }

        return DB::transaction(function () use ($material, $currentUser, $request) {
            $oldData = $material->toArray();

            $material->delete();

            $this->logAudit(
                $currentUser->id,
                'learning_material.deleted',
                'LearningMaterial',
                $material->id,
                $oldData,
                null,
                $request
            );

            return true;
        });
    }

    // =========================================================================
    // 2. Assignments (Tugas Kelas)
    // =========================================================================

    /**
     * BE-ACD-07: Daftar tugas kelas dengan filter & status pengumpulan.
     */
    public function listAssignments(array $filters, Request $request): LengthAwarePaginator
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $student = Student::where('user_id', $currentUser->id)->first();
        $guardian = Guardian::where('user_id', $currentUser->id)->first();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        $query = Assignment::with(['class', 'subject', 'teacher', 'file', 'gradeComponent'])
            ->withCount('submissions')
            ->orderBy('due_at', 'desc');

        if (! $currentUser->hasRole('super_admin')) {
            if (! empty($currentUser->school_id)) {
                $query->whereHas('class', fn ($q) => $q->where('school_id', $currentUser->school_id));
            } else {
                $query->whereHas('class', fn ($q) => $q->whereNull('school_id'));
            }
        }

        if (! $isAdmin) {
            if ($student) {
                $studentClassIds = ClassStudent::where('student_id', $student->id)
                    ->whereNull('left_at')
                    ->pluck('class_id');
                $query->whereIn('class_id', $studentClassIds);
            } elseif ($guardian) {
                $childIds = $guardian->students()->pluck('students.id');
                $childClassIds = ClassStudent::whereIn('student_id', $childIds)
                    ->whereNull('left_at')
                    ->pluck('class_id');
                $query->whereIn('class_id', $childClassIds);
            } elseif ($teacher) {
                $this->applyTeacherSubjectClassScope($query, $teacher);
            } else {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat daftar tugas.');
            }
        }

        if (! empty($filters['class_id'])) {
            $query->where('class_id', $filters['class_id']);
        }

        if (! empty($filters['subject_id'])) {
            $query->where('subject_id', $filters['subject_id']);
        }

        if (! empty($filters['teacher_id'])) {
            $query->where('teacher_id', $filters['teacher_id']);
        }

        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $perPage = PaginationHelper::clamp($filters['per_page'] ?? null, 15);
        $paginator = $query->paginate($perPage);

        // Jika request dari siswa, lampirkan submission miliknya ke tiap item
        if ($student) {
            $assignmentIds = collect($paginator->items())->pluck('id');
            $mySubmissions = AssignmentSubmission::where('student_id', $student->id)
                ->whereIn('assignment_id', $assignmentIds)
                ->get()
                ->keyBy('assignment_id');

            foreach ($paginator->items() as $item) {
                $item->setRelation('my_submission', $mySubmissions->get($item->id));
            }
        }

        return $paginator;
    }

    /**
     * BE-ACD-07: Buat tugas kelas baru.
     */
    public function createAssignment(array $data, Request $request): Assignment
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && ! $teacher) {
            throw new HttpException(403, 'Hanya guru atau administrator yang dapat membuat tugas pembelajaran.');
        }

        $class = SchoolClass::findOrFail($data['class_id']);
        $subject = Subject::findOrFail($data['subject_id']);
        $this->assertLearningRecordSchoolScope($currentUser, $class, $subject, $teacher);
        if (! $isAdmin && $teacher) {
            $this->authorizeTeacherClassAccess($teacher, $class, (string) $subject->id);
        }

        $teacherId = $teacher
            ? $teacher->id
            : ((! empty($currentUser->school_id) ? Teacher::where('school_id', $currentUser->school_id)->first()?->id : null)
                ?? Teacher::first()?->id);

        $fileId = $data['file_id'] ?? null;
        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("assignments/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $currentUser->school_id,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'assignments',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif (! empty($fileId)) {
            $this->authorizeFileAttachmentOwnership((string) $fileId, $currentUser);
        }

        return DB::transaction(function () use ($data, $teacherId, $fileId, $currentUser, $request) {
            $assignment = Assignment::create([
                'class_id' => $data['class_id'],
                'subject_id' => $data['subject_id'],
                'teacher_id' => $teacherId,
                'title' => trim($data['title']),
                'description' => isset($data['description']) ? trim($data['description']) : null,
                'file_id' => $fileId,
                'due_at' => $data['due_at'],
                'max_score' => $data['max_score'] ?? 100.00,
                'grade_component_id' => $data['grade_component_id'] ?? null,
                'allowed_methods' => $data['allowed_methods'] ?? null,
                'learning_goal' => isset($data['learning_goal']) ? trim((string) $data['learning_goal']) : null,
                'rubric' => $data['rubric'] ?? null,
                'weight' => isset($data['weight']) ? trim((string) $data['weight']) : null,
                'allow_resubmit' => array_key_exists('allow_resubmit', $data) ? (bool) $data['allow_resubmit'] : true,
                'is_locked' => (bool) ($data['is_locked'] ?? false),
            ]);

            $this->logAudit(
                $currentUser->id,
                'assignment.created',
                'Assignment',
                $assignment->id,
                null,
                $assignment->toArray(),
                $request
            );

            return $assignment->load(['class', 'subject', 'teacher', 'file', 'gradeComponent']);
        });
    }

    /**
     * BE-ACD-07: Detail tugas kelas.
     */
    public function getAssignmentDetail(string $id, Request $request): Assignment
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $student = Student::where('user_id', $currentUser->id)->first();
        $guardian = Guardian::where('user_id', $currentUser->id)->first();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        $assignment = Assignment::with(['class', 'subject', 'teacher', 'file', 'gradeComponent'])
            ->withCount('submissions')
            ->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);

        if (! $isAdmin) {
            if ($student) {
                $isEnrolled = ClassStudent::where('class_id', $assignment->class_id)
                    ->where('student_id', $student->id)
                    ->whereNull('left_at')
                    ->exists();
                if (! $isEnrolled) {
                    throw new HttpException(403, 'Anda tidak terdaftar pada kelas tugas ini.');
                }

                $mySubmission = AssignmentSubmission::with(['file'])
                    ->where('assignment_id', $assignment->id)
                    ->where('student_id', $student->id)
                    ->first();

                $assignment->setRelation('my_submission', $mySubmission);
            } elseif ($guardian) {
                $childIds = $guardian->students()->pluck('students.id');
                $isChildEnrolled = ClassStudent::where('class_id', $assignment->class_id)
                    ->whereIn('student_id', $childIds)
                    ->whereNull('left_at')
                    ->exists();
                if (! $isChildEnrolled) {
                    throw new HttpException(403, 'Tugas ini bukan milik kelas anak asuh Anda.');
                }
            } elseif ($teacher) {
                if (! $this->teacherCanAccessClassAndSubject($teacher, (string) $assignment->class_id, (string) $assignment->subject_id, (string) $assignment->teacher_id)) {
                    throw new HttpException(403, 'Anda tidak memiliki hak akses ke detail tugas kelas ini.');
                }
            } else {
                throw new HttpException(403, 'Anda tidak memiliki hak akses ke detail tugas ini.');
            }
        }

        return $assignment;
    }

    /**
     * BE-ACD-07: Perbarui tugas kelas.
     */
    public function updateAssignment(string $id, array $data, Request $request): Assignment
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $assignment = Assignment::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $assignment->teacher_id)) {
            throw new HttpException(403, 'Anda tidak memiliki hak akses untuk mengubah tugas ini.');
        }

        $fileId = $assignment->file_id;
        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("assignments/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $currentUser->school_id,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'assignments',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif (array_key_exists('file_id', $data)) {
            if (! empty($data['file_id']) && (string) $data['file_id'] !== (string) $assignment->file_id) {
                $this->authorizeFileAttachmentOwnership((string) $data['file_id'], $currentUser);
            }
            $fileId = $data['file_id'];
        }

        return DB::transaction(function () use ($assignment, $data, $fileId, $currentUser, $request) {
            $oldData = $assignment->toArray();

            if (isset($data['title'])) {
                $assignment->title = trim($data['title']);
            }
            if (array_key_exists('description', $data)) {
                $assignment->description = $data['description'] !== null ? trim($data['description']) : null;
            }
            if (isset($data['due_at'])) {
                $assignment->due_at = $data['due_at'];
            }
            if (isset($data['max_score'])) {
                $assignment->max_score = $data['max_score'];
            }
            if (array_key_exists('grade_component_id', $data)) {
                $assignment->grade_component_id = $data['grade_component_id'];
            }
            if (array_key_exists('allowed_methods', $data)) {
                $assignment->allowed_methods = $data['allowed_methods'];
            }
            if (array_key_exists('learning_goal', $data)) {
                $assignment->learning_goal = $data['learning_goal'] !== null ? trim((string) $data['learning_goal']) : null;
            }
            if (array_key_exists('rubric', $data)) {
                $assignment->rubric = $data['rubric'];
            }
            if (array_key_exists('weight', $data)) {
                $assignment->weight = $data['weight'] !== null ? trim((string) $data['weight']) : null;
            }
            if (array_key_exists('allow_resubmit', $data) && $data['allow_resubmit'] !== null) {
                $assignment->allow_resubmit = (bool) $data['allow_resubmit'];
            }
            if (array_key_exists('is_locked', $data) && $data['is_locked'] !== null) {
                $assignment->is_locked = (bool) $data['is_locked'];
            }
            $assignment->file_id = $fileId;
            $assignment->save();

            $this->logAudit(
                $currentUser->id,
                'assignment.updated',
                'Assignment',
                $assignment->id,
                $oldData,
                $assignment->toArray(),
                $request
            );

            return $assignment->load(['class', 'subject', 'teacher', 'file', 'gradeComponent']);
        });
    }

    /**
     * BE-ACD-07: Hapus tugas kelas.
     */
    public function deleteAssignment(string $id, Request $request): bool
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $assignment = Assignment::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($id);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $assignment->teacher_id)) {
            throw new HttpException(403, 'Anda tidak memiliki hak akses untuk menghapus tugas ini.');
        }

        return DB::transaction(function () use ($assignment, $currentUser, $request) {
            $oldData = $assignment->toArray();

            $assignment->delete();

            $this->logAudit(
                $currentUser->id,
                'assignment.deleted',
                'Assignment',
                $assignment->id,
                $oldData,
                null,
                $request
            );

            return true;
        });
    }

    // =========================================================================
    // 3. Submissions & Grading (Pengumpulan & Penilaian Tugas)
    // =========================================================================

    /**
     * BE-ACD-07: Daftar pengumpulan tugas (Guru melihat seluruh siswa kelas, siswa hanya miliknya).
     */
    public function listSubmissions(string $assignmentId, Request $request): Collection
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $assignment = Assignment::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($assignmentId);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);
        $student = Student::where('user_id', $currentUser->id)->first();
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        $query = AssignmentSubmission::with(['student', 'file'])
            ->where('assignment_id', $assignment->id)
            ->where('is_draft', false)
            ->orderBy('submitted_at', 'desc');

        if (! $isAdmin) {
            if ($student) {
                // Siswa hanya melihat submission miliknya
                $query->where('student_id', $student->id);
            } elseif ($teacher) {
                // Guru pembuat tugas atau guru kelas
                if ($teacher->id !== $assignment->teacher_id) {
                    throw new HttpException(403, 'Anda bukan guru penugasan dari tugas ini.');
                }
            } else {
                throw new HttpException(403, 'Akses ditolak.');
            }
        }

        return $query->get();
    }

    /**
     * BE-ACD-07: Siswa mengumpulkan tugas.
     */
    public function submitAssignment(string $assignmentId, array $data, Request $request): AssignmentSubmission
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $student = Student::where('user_id', $currentUser->id)->first();

        if (! $student) {
            throw new HttpException(403, 'Hanya siswa terdaftar yang dapat mengumpulkan tugas.');
        }

        $assignment = Assignment::with(['class:id,school_id', 'subject:id,school_id'])->findOrFail($assignmentId);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject);
        $this->assertSameSchool($currentUser, $student->school_id);

        if ($assignment->is_locked) {
            throw new HttpException(422, 'Pengumpulan tugas ini telah dikunci oleh guru.');
        }

        // Verifikasi siswa benar-benar terdaftar aktif di kelas tugas ini
        $isEnrolled = ClassStudent::where('class_id', $assignment->class_id)
            ->where('student_id', $student->id)
            ->whereNull('left_at')
            ->exists();

        if (! $isEnrolled) {
            throw new HttpException(403, 'Anda tidak terdaftar di kelas tugas ini.');
        }

        // Simpan berkas pengumpulan (tunggal maupun multi-file proyek)
        $fileId = $data['file_id'] ?? null;
        $uploadedFileIds = [];
        $uploadedFileNames = [];
        $filesToProcess = [];
        if ($request->hasFile('file')) {
            $filesToProcess[] = $request->file('file');
        }
        if ($request->hasFile('files')) {
            foreach ((array) $request->file('files') as $extraFile) {
                if ($extraFile) {
                    $filesToProcess[] = $extraFile;
                }
            }
        }

        foreach ($filesToProcess as $uploaded) {
            $storagePath = $uploaded->store("assignment-submissions/{$assignment->id}/{$student->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $currentUser->school_id,
                'owner_id' => $student->id,
                'owner_type' => 'Student',
                'bucket' => 'assignment-submissions',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $uploadedFileIds[] = $fileRecord->id;
            $uploadedFileNames[] = $uploaded->getClientOriginalName();
            if (! $fileId) {
                $fileId = $fileRecord->id;
            }
        }

        if (empty($filesToProcess) && ! empty($fileId)) {
            $this->authorizeFileAttachmentOwnership((string) $fileId, $currentUser, $student);
        }

        $method = $data['method'] ?? ($fileId ? 'file' : (! empty($data['drive_link']) ? 'link' : (! empty($data['text_answer']) ? 'text' : (! empty($data['quiz_answer']) ? 'quiz' : 'file'))));

        if (! $fileId && empty($data['drive_link']) && empty($data['notes']) && empty($data['file_name']) && empty($data['text_answer']) && empty($data['quiz_answer'])) {
            throw new HttpException(422, 'Berkas pengerjaan, tautan berkas/drive, atau jawaban tugas wajib disertakan.');
        }

        $submission = DB::transaction(function () use ($assignment, $student, $fileId, $uploadedFileIds, $uploadedFileNames, $method, $data, $currentUser, $request) {
            $existing = AssignmentSubmission::where('assignment_id', $assignment->id)
                ->where('student_id', $student->id)
                ->lockForUpdate()
                ->first();

            if ($existing && $existing->score !== null) {
                throw new HttpException(422, 'Tugas ini sudah dinilai oleh guru dan tidak dapat diubah kembali.');
            }

            if ($existing && ! $existing->is_draft && $assignment->allow_resubmit === false) {
                throw new HttpException(422, 'Tugas ini hanya mengizinkan 1 kali pengumpulan dan sudah dikunci.');
            }

            $nextVersion = $existing && ! $existing->is_draft ? ((int) ($existing->version ?? 1) + 1) : 1;
            $receiptCode = 'SUB-'.now()->format('Ymd').'-'.strtoupper(Str::random(4));

            $submission = $existing ?? new AssignmentSubmission([
                'assignment_id' => $assignment->id,
                'student_id' => $student->id,
            ]);

            $submission->file_id = $fileId;
            $submission->version = $nextVersion;
            $submission->is_draft = false;
            $submission->submission_method = $method;
            $submission->text_answer = $data['text_answer'] ?? ($data['quiz_answer'] ?? null);
            $submission->draft_payload = null;
            $submission->receipt_code = $receiptCode;

            $combinedNotes = $data['notes'] ?? '';
            if (! empty($data['drive_link'])) {
                $linkPrefix = '[Tautan Berkas/Drive]: '.$data['drive_link'];
                $combinedNotes = $combinedNotes ? ($combinedNotes."\n".$linkPrefix) : $linkPrefix;
            }
            if (! empty($data['file_name']) && ! empty($data['drive_link'])) {
                $namePrefix = '[Nama Berkas]: '.$data['file_name'];
                $combinedNotes = $namePrefix."\n".$combinedNotes;
            }
            if (! empty($data['quiz_answer'])) {
                $quizPrefix = '[Jawaban Kuis]: '.$data['quiz_answer'];
                $combinedNotes = $combinedNotes ? ($quizPrefix."\n".$combinedNotes) : $quizPrefix;
            }
            if ($combinedNotes) {
                $submission->notes = trim($combinedNotes);
            }
            $submission->submitted_at = Carbon::now();
            $submission->save();

            $summaryText = match ($method) {
                'text' => Str::limit((string) ($data['text_answer'] ?? 'Jawaban teks'), 120),
                'link' => (string) ($data['drive_link'] ?? 'Tautan URL'),
                'quiz' => 'Jawaban kuis: '.($data['quiz_answer'] ?? '-'),
                default => ! empty($uploadedFileNames)
                    ? implode(', ', $uploadedFileNames)
                    : ($data['file_name'] ?? 'Berkas Terlampir'),
            };

            AssignmentSubmissionVersion::create([
                'submission_id' => $submission->id,
                'assignment_id' => $assignment->id,
                'student_id' => $student->id,
                'version' => $nextVersion,
                'receipt_code' => $receiptCode,
                'method' => $method,
                'summary' => $summaryText,
                'file_id' => $fileId,
                'text_answer' => $submission->text_answer,
                'drive_link' => $data['drive_link'] ?? null,
                'payload' => ['file_ids' => $uploadedFileIds],
                'submitted_at' => $submission->submitted_at,
            ]);

            $this->logAudit(
                $currentUser->id,
                'assignment.submitted',
                'AssignmentSubmission',
                $submission->id,
                null,
                $submission->toArray(),
                $request
            );

            return $submission->load(['assignment', 'student', 'file', 'versions']);
        });

        try {
            $assignment->loadMissing('teacher');
            $teacherUserId = $assignment->teacher?->user_id;
            if (! empty($teacherUserId) && $teacherUserId !== $currentUser->id) {
                Notification::create([
                    'user_id' => $teacherUserId,
                    'notif_type' => 'assignment_submissions',
                    'title' => "Tugas Dikumpulkan: {$assignment->title}",
                    'body' => "Siswa {$student->full_name} telah mengumpulkan tugas '{$assignment->title}'.",
                    'data' => [
                        'assignment_id' => $assignment->id,
                        'submission_id' => $submission->id,
                        'target_url' => "/portal/guru/tugas/{$assignment->id}/penilaian",
                    ],
                ]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return $submission;
    }

    /**
     * BE-ACD-07: Guru memberi nilai & umpan balik tugas (sinkronisasi ke komponen nilai).
     */
    public function gradeSubmission(string $assignmentId, string $submissionId, array $data, Request $request): AssignmentSubmission
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $assignment = Assignment::with(['gradeComponent', 'class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($assignmentId);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);
        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $assignment->teacher_id)) {
            throw new HttpException(403, 'Hanya guru penugasan yang dapat menilai hasil tugas ini.');
        }

        // Komponen nilai wajib: tanpa komponen, nilai tugas tidak punya tujuan
        // di buku nilai. Data lama tanpa komponen harus ditautkan lebih dulu.
        if (! $assignment->grade_component_id) {
            throw new HttpException(422, 'Tugas ini belum ditautkan ke komponen nilai. Tautkan komponen terlebih dahulu sebelum menilai.');
        }

        $submission = AssignmentSubmission::with('student:id,school_id')->where('assignment_id', $assignment->id)->findOrFail($submissionId);
        if ($submission->is_draft) {
            throw new HttpException(422, 'Pengumpulan masih berstatus draf siswa dan belum dikirim untuk dinilai.');
        }
        $this->assertSameSchool($currentUser, $submission->student?->school_id);

        return DB::transaction(function () use ($submission, $assignment, $data, $currentUser, $request) {
            $oldData = $submission->toArray();

            $submission->score = $data['score'];
            if (isset($data['feedback'])) {
                $submission->feedback = trim($data['feedback']);
            }
            $submission->save();

            // Masuk komponen nilai (tabel grades) bila assignment ditautkan ke grade_component_id
            if ($assignment->grade_component_id) {
                $semesterId = $assignment->gradeComponent?->semester_id;
                if ($semesterId) {
                    // Penentuan periode nilai tugas:
                    //   1. period_id eksplisit dari pemanggil (mis. guru sedang membuka periode 8)
                    //   2. periode yang cocok dengan BULAN TENGGAT tugas
                    //   3. periode terbuka paling awal (perilaku lama, tetap kompatibel)
                    //   4. buat periode bulan berjalan bila belum ada
                    $period = null;

                    $periodId = $request->input('period_id') ?? $request->input('periodId');
                    if ($periodId) {
                        $period = GradePeriod::where('semester_id', $semesterId)->find($periodId);
                        if (! $period) {
                            throw new HttpException(422, 'Periode penilaian tidak ditemukan pada semester tugas ini.');
                        }
                    }

                    if (! $period && $assignment->due_at) {
                        $period = GradePeriod::where('semester_id', $semesterId)
                            ->where('month', (int) $assignment->due_at->format('m'))
                            ->first();
                    }

                    if (! $period) {
                        $period = GradePeriod::where('semester_id', $semesterId)
                            ->where('status', 'open')
                            ->orderBy('month')
                            ->first();
                    }

                    if (! $period) {
                        $currentMonth = (int) Carbon::now()->format('m');
                        $period = GradePeriod::create([
                            'semester_id' => $semesterId,
                            'month' => $currentMonth,
                            'status' => 'open',
                        ]);
                    }

                    if ($period->status === 'locked') {
                        throw new HttpException(422, 'Periode penilaian telah dikunci. Penilaian tugas tidak dapat dimasukkan ke buku nilai tanpa pembukaan kunci.');
                    }

                    // Skor tugas diskalakan ke skala 100 sesuai nilai maksimal tugas.
                    $maxScore = (float) ($assignment->max_score ?? 100);
                    $nilai = $maxScore > 0 && $maxScore !== 100.0
                        ? round(((float) $data['score'] / $maxScore) * 100, 2)
                        : (float) $data['score'];

                    // Jaga skala 0-100 walau guru mengisi skor melebihi nilai maksimal tugas.
                    $nilai = max(0.0, min(100.0, $nilai));

                    // Nilai otomatis: dipakai hanya bila lebih tinggi dari nilai manual.
                    app(GradeRecorder::class)->recordAuto(
                        studentId: $submission->student_id,
                        componentId: $assignment->grade_component_id,
                        periodId: $period->id,
                        value: $nilai,
                        changeSource: GradeRecorder::SOURCE_ASSIGNMENT,
                        changedBy: $currentUser->id,
                        note: 'Nilai tugas: '.$assignment->title,
                    );
                }
            }

            // P0-19 & 09_SECURITY_PRIVACY §6.7: Beri tahu siswa bahwa tugasnya sudah dinilai
            // tanpa memuat angka nilai maupun catatan/feedback sensitif pada body/payload notifikasi.
            $siswa = Student::find($submission->student_id);
            if ($siswa?->user_id) {
                Notification::create([
                    'user_id' => $siswa->user_id,
                    'notif_type' => 'assignment.graded',
                    'title' => 'Tugas dinilai: '.$assignment->title,
                    'body' => 'Tugas Anda telah dinilai oleh guru. Silakan buka portal siswa untuk melihat hasil dan catatan penilaian.',
                    'data' => [
                        'assignment_id' => $assignment->id,
                        'submission_id' => $submission->id,
                        'target_url' => '/portal/siswa/nilai',
                    ],
                ]);
            }

            $this->logAudit(
                $currentUser->id,
                'assignment.graded',
                'AssignmentSubmission',
                $submission->id,
                $oldData,
                $submission->toArray(),
                $request
            );

            return $submission->load(['assignment', 'student', 'file']);
        });
    }

    /**
     * BE-ACD-07: Kunci atau buka kunci pengumpulan tugas kelas oleh guru/admin.
     */
    public function toggleAssignmentLock(string $assignmentId, ?bool $isLocked, Request $request): Assignment
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        $assignment = Assignment::with(['class:id,school_id', 'subject:id,school_id', 'teacher:id,school_id'])->findOrFail($assignmentId);
        $this->assertLearningRecordSchoolScope($currentUser, $assignment->class, $assignment->subject, $assignment->teacher);

        $teacher = Teacher::where('user_id', $currentUser->id)->first();
        $isAdmin = $this->checkIsAdmin($currentUser);

        if (! $isAdmin && (! $teacher || $teacher->id !== $assignment->teacher_id)) {
            throw new HttpException(403, 'Hanya guru pemilik tugas atau admin yang dapat mengunci atau membuka tugas ini.');
        }

        return DB::transaction(function () use ($assignment, $isLocked, $currentUser, $request) {
            $oldLocked = (bool) $assignment->is_locked;
            $nextLocked = $isLocked ?? ! $oldLocked;
            $assignment->is_locked = $nextLocked;
            $assignment->save();

            $this->logAudit(
                $currentUser->id,
                $nextLocked ? 'assignment.locked' : 'assignment.unlocked',
                'Assignment',
                $assignment->id,
                ['is_locked' => $oldLocked],
                ['is_locked' => $nextLocked],
                $request
            );

            return $assignment->fresh(['class', 'subject', 'gradeComponent']);
        });
    }

    /**
     * Cek apakah user adalah administrator atau kepala sekolah.
     */
    protected function checkIsAdmin(User $user): bool
    {
        return $user->hasRole('super_admin')
            || $user->hasRole('admin_tu')
            || $user->hasRole('principal')
            || $user->hasPermission('academic.schedule.manage')
            || $user->roles()->where('code', 'like', 'admin%')->exists();
    }

    protected function assertSameSchool(User $user, ?string $recordSchoolId): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }

        if (! empty($recordSchoolId) && (string) $user->school_id !== (string) $recordSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Data pembelajaran berada di luar sekolah Anda.');
        }
    }

    protected function assertLearningRecordSchoolScope(
        User $user,
        ?SchoolClass $class,
        ?Subject $subject = null,
        ?Teacher $teacher = null
    ): void {
        if ($user->hasRole('super_admin')) {
            return;
        }

        $schoolIds = array_values(array_unique(array_filter([
            $class?->school_id,
            $subject?->school_id,
            $teacher?->school_id,
        ], fn ($v) => ! empty($v))));

        if (count($schoolIds) > 1) {
            throw new HttpException(403, 'Akses ditolak: Relasi sekolah pada kelas, mata pelajaran, atau guru tidak konsisten.');
        }

        if (! empty($schoolIds)) {
            $this->assertSameSchool($user, $schoolIds[0]);
        }
    }

    protected function applyTeacherSubjectClassScope($query, Teacher $teacher): void
    {
        $homeroomClassIds = SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->all();
        $teachingPairs = TeachingAssignment::where('teacher_id', $teacher->id)->get(['class_id', 'subject_id']);
        $schedulePairs = Schedule::where('teacher_id', $teacher->id)->get(['class_id', 'subject_id']);
        $allPairs = $teachingPairs->concat($schedulePairs);

        $query->where(function ($q) use ($teacher, $homeroomClassIds, $allPairs) {
            $q->where('teacher_id', $teacher->id);
            if (! empty($homeroomClassIds)) {
                $q->orWhereIn('class_id', $homeroomClassIds);
            }
            foreach ($allPairs as $pair) {
                $q->orWhere(function ($pq) use ($pair) {
                    $pq->where('class_id', $pair->class_id)
                        ->where('subject_id', $pair->subject_id);
                });
            }
        });
    }

    protected function teacherCanAccessClassAndSubject(
        Teacher $teacher,
        string $classId,
        string $subjectId,
        ?string $ownerTeacherId = null
    ): bool {
        if ($ownerTeacherId !== null && (string) $teacher->id === (string) $ownerTeacherId) {
            return true;
        }

        if (SchoolClass::where('id', $classId)->where('homeroom_teacher_id', $teacher->id)->exists()) {
            return true;
        }

        return TeachingAssignment::where('teacher_id', $teacher->id)
            ->where('class_id', $classId)
            ->where('subject_id', $subjectId)
            ->exists()
            || Schedule::where('teacher_id', $teacher->id)
                ->where('class_id', $classId)
                ->where('subject_id', $subjectId)
                ->exists();
    }

    /**
     * Daftar ID kelas yang diajar atau diwalikelasi oleh guru.
     *
     * @return array<int, string>
     */
    protected function getTeacherAccessibleClassIds(Teacher $teacher): array
    {
        $homeroomIds = SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->all();
        $teachingIds = TeachingAssignment::where('teacher_id', $teacher->id)->pluck('class_id')->all();
        $scheduleIds = Schedule::where('teacher_id', $teacher->id)->pluck('class_id')->all();

        return array_values(array_unique(array_map('strval', array_merge($homeroomIds, $teachingIds, $scheduleIds))));
    }

    protected function authorizeTeacherClassAccess(Teacher $teacher, SchoolClass $class, ?string $subjectId = null): void
    {
        // Wali kelas berhak penuh pada kelas perwaliannya
        if ((string) $class->homeroom_teacher_id === (string) $teacher->id) {
            return;
        }

        if (! empty($subjectId)) {
            $teachesSubjectInClass = TeachingAssignment::where('teacher_id', $teacher->id)
                ->where('class_id', $class->id)
                ->where('subject_id', $subjectId)
                ->exists()
                || Schedule::where('teacher_id', $teacher->id)
                    ->where('class_id', $class->id)
                    ->where('subject_id', $subjectId)
                    ->exists();

            if (! $teachesSubjectInClass) {
                throw new HttpException(403, 'Anda tidak ditugaskan mengampu mata pelajaran ini pada kelas tersebut.');
            }

            return;
        }

        $teachesInClass = TeachingAssignment::where('teacher_id', $teacher->id)
            ->where('class_id', $class->id)
            ->exists()
            || Schedule::where('teacher_id', $teacher->id)
                ->where('class_id', $class->id)
                ->exists();

        if (! $teachesInClass) {
            throw new HttpException(403, 'Anda tidak terdaftar sebagai pengajar atau wali kelas pada kelas ini.');
        }
    }

    protected function authorizeFileAttachmentOwnership(string $fileId, User $user, ?Student $student = null): void
    {
        $file = File::findOrFail($fileId);
        if (empty($file->object_key)) {
            throw new HttpException(404, 'Berkas tidak ditemukan atau tidak tersedia.');
        }

        $this->assertSameSchool($user, $file->school_id);

        if ($student === null && app(FileStorageService::class)->isSensitiveDomainFile($file)) {
            throw new HttpException(403, 'Akses ditolak: Berkas modul sensitif tidak dapat ditautkan melalui jalur ini.');
        }

        if ($student !== null && in_array($file->owner_type, ['complaint', 'complaint_pending', 'Applicant', 'Teacher', 'Guest', 'question_import'], true)) {
            throw new HttpException(403, 'Akses ditolak: Berkas modul sensitif tidak dapat ditautkan melalui jalur ini.');
        }

        if ($this->checkIsAdmin($user)) {
            return;
        }

        $allowedOwnerIds = [(string) $user->id];
        if ($student) {
            $allowedOwnerIds[] = (string) $student->id;
        }

        if (empty($file->owner_id) || ! in_array((string) $file->owner_id, $allowedOwnerIds, true)) {
            throw new HttpException(403, 'Akses ditolak: Anda hanya dapat menautkan berkas milik Anda sendiri.');
        }
    }

    /**
     * Catat log audit keamanan.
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
