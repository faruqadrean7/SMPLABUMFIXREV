<?php

namespace App\Services\Academic;

use App\Models\AcademicAssessment;
use App\Models\AcademicCalendarEvent;
use App\Models\AcademicCurriculum;
use App\Models\AcademicLearningOutcome;
use App\Models\AcademicLessonModule;
use App\Models\AuditLog;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CurriculumWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $curriculumQuery = AcademicCurriculum::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $moduleQuery = AcademicLessonModule::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        return [
            'active_curriculums' => (clone $curriculumQuery)->where('is_active', true)->count(),
            'total_curriculums' => (clone $curriculumQuery)->count(),
            'total_subjects' => Subject::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'total_teaching_assignments' => TeachingAssignment::query()
                ->whereHas('class', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
                ->count(),
            'homeroom_classes' => SchoolClass::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'assigned_homerooms' => SchoolClass::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->whereNotNull('homeroom_teacher_id')
                ->count(),
            'learning_outcomes_count' => AcademicLearningOutcome::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->count(),
            'calendar_events_count' => AcademicCalendarEvent::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->count(),
            'approved_modules_count' => (clone $moduleQuery)->where('status', 'disetujui')->count(),
            'draft_modules_count' => (clone $moduleQuery)->where('status', 'draft')->count(),
            'scheduled_assessments_count' => AcademicAssessment::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'terjadwal')
                ->count(),
        ];
    }

    public function listSubjectsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Subject::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(['id', 'code', 'name'])
            ->orderBy('name')
            ->get();
    }

    public function listTeachersLookup(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return Teacher::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]);
            })
            ->select(['id', 'full_name', 'nip', 'status'])
            ->orderBy('full_name')
            ->limit(150)
            ->get();
    }

    public function listClassesLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SchoolClass::with(['academicYear:id,name', 'gradeLevel:id,name', 'homeroomTeacher:id,full_name'])
            ->withCount('activeStudents')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->select(['id', 'name', 'grade_level_id', 'academic_year_id', 'homeroom_teacher_id', 'capacity'])
            ->orderBy('name')
            ->get();
    }

    public function listTeachingAssignments(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        $assignments = TeachingAssignment::with([
            'teacher:id,full_name,nip',
            'subject:id,code,name',
            'class:id,name,academic_year_id',
            'class.academicYear:id,name',
            'semester:id,name',
        ])
            ->whereHas('class', fn ($q) => $q->when($schoolId, fn ($sq) => $sq->where('school_id', $schoolId)))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereHas('teacher', fn ($tq) => $tq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('subject', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('class', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->limit(150)
            ->get();

        if ($assignments->isNotEmpty()) {
            return $assignments;
        }

        // Fallback dari Schedule yang terpasang bila guru belum diisikan melalui master TeachingAssignment
        return Schedule::with(['teacher:id,full_name', 'subject:id,code,name', 'class:id,name'])
            ->whereHas('class', fn ($q) => $q->when($schoolId, fn ($sq) => $sq->where('school_id', $schoolId)))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereHas('teacher', fn ($tq) => $tq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('subject', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('class', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->limit(100)
            ->get()
            ->unique(fn (Schedule $row) => $row->class_id.'|'.$row->subject_id.'|'.$row->teacher_id)
            ->map(function (Schedule $row) {
                $row->setAttribute('hours_per_week', 2);
                $row->setAttribute('status', 'aktif');

                return $row;
            })
            ->values();
    }

    public function listHomerooms(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);
        $s = $search ? mb_strtolower(trim($search)) : null;

        return SchoolClass::with([
            'homeroomTeacher:id,full_name,nip',
            'academicYear:id,name',
            'gradeLevel:id,name',
        ])
            ->withCount('activeStudents')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($s, function ($q) use ($s) {
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('homeroomTeacher', fn ($tq) => $tq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderBy('name')
            ->get();
    }

    public function assignHomeroom(User $user, string $classId, ?string $homeroomTeacherId, Request $request): SchoolClass
    {
        /** @var SchoolClass $schoolClass */
        $schoolClass = $this->findScoped(SchoolClass::class, $classId, $user);

        if ($homeroomTeacherId) {
            /** @var Teacher $teacher */
            $teacher = $this->findScoped(Teacher::class, $homeroomTeacherId, $user);
            if ($schoolClass->school_id && $teacher->school_id && (string) $schoolClass->school_id !== (string) $teacher->school_id) {
                throw new HttpException(403, 'Akses ditolak: Guru wali kelas berada di luar sekolah kelas tersebut.');
            }
        }

        $old = ['homeroom_teacher_id' => $schoolClass->homeroom_teacher_id];
        $schoolClass->update(['homeroom_teacher_id' => $homeroomTeacherId]);

        $fresh = $schoolClass->fresh(['homeroomTeacher:id,full_name,nip', 'academicYear:id,name', 'gradeLevel:id,name'])->loadCount('activeStudents');
        $this->logAudit($user->id, 'academic.homeroom.updated', 'SchoolClass', $schoolClass->id, $old, [
            'homeroom_teacher_id' => $homeroomTeacherId,
        ], $request);

        return $fresh;
    }

    // -------------------------------------------------------------------------
    // KURIKULUM
    // -------------------------------------------------------------------------

    public function listCurriculums(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicCurriculum::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(code) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(name) LIKE ?', ["%{$s}%"]);
                });
            })
            ->orderByDesc('created_at')
            ->get();
    }

    public function createCurriculum(User $user, array $data, Request $request): AcademicCurriculum
    {
        $item = AcademicCurriculum::create([
            'school_id' => $user->school_id,
            'code' => $data['code'],
            'name' => $data['name'],
            'effective_year' => $data['effective_year'] ?? '2026/2027',
            'is_active' => $data['is_active'] ?? true,
            'description' => $data['description'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.curriculum.created', 'AcademicCurriculum', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateCurriculum(User $user, string $id, array $data, Request $request): AcademicCurriculum
    {
        /** @var AcademicCurriculum $item */
        $item = $this->findScoped(AcademicCurriculum::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only(['code', 'name', 'effective_year', 'is_active', 'description'])->all());

        $fresh = $item->fresh();
        $this->logAudit($user->id, 'academic.curriculum.updated', 'AcademicCurriculum', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteCurriculum(User $user, string $id, Request $request): void
    {
        /** @var AcademicCurriculum $item */
        $item = $this->findScoped(AcademicCurriculum::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'academic.curriculum.deleted', 'AcademicCurriculum', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // CAPAIAN PEMBELAJARAN (CP & TP)
    // -------------------------------------------------------------------------

    public function listLearningOutcomes(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicLearningOutcome::with(['subject:id,code,name', 'curriculum:id,code,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(code) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(description) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('subject', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderBy('code')
            ->get();
    }

    public function createLearningOutcome(User $user, array $data, Request $request): AcademicLearningOutcome
    {
        $curriculum = $this->assertEntitySchool(AcademicCurriculum::class, $data['curriculum_id'] ?? null, $user, 'Kurikulum');
        $subject = $this->assertEntitySchool(Subject::class, $data['subject_id'] ?? null, $user, 'Mata pelajaran');
        $schoolId = $user->school_id ?? $subject?->school_id ?? $curriculum?->school_id;

        $item = AcademicLearningOutcome::create([
            'school_id' => $schoolId,
            'curriculum_id' => $curriculum?->id,
            'subject_id' => $subject?->id,
            'code' => $data['code'],
            'phase' => $data['phase'] ?? 'Fase D',
            'description' => $data['description'],
            'status' => $data['status'] ?? 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.learning_outcome.created', 'AcademicLearningOutcome', $item->id, null, $item->toArray(), $request);

        return $item->load(['subject:id,code,name', 'curriculum:id,code,name']);
    }

    public function updateLearningOutcome(User $user, string $id, array $data, Request $request): AcademicLearningOutcome
    {
        /** @var AcademicLearningOutcome $item */
        $item = $this->findScoped(AcademicLearningOutcome::class, $id, $user);
        $old = $item->toArray();

        if (array_key_exists('curriculum_id', $data)) {
            $this->assertEntitySchool(AcademicCurriculum::class, $data['curriculum_id'], $user, 'Kurikulum');
        }
        if (array_key_exists('subject_id', $data)) {
            $this->assertEntitySchool(Subject::class, $data['subject_id'], $user, 'Mata pelajaran');
        }

        $item->update(collect($data)->only(['curriculum_id', 'subject_id', 'code', 'phase', 'description', 'status'])->all());

        $fresh = $item->fresh()->load(['subject:id,code,name', 'curriculum:id,code,name']);
        $this->logAudit($user->id, 'academic.learning_outcome.updated', 'AcademicLearningOutcome', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteLearningOutcome(User $user, string $id, Request $request): void
    {
        /** @var AcademicLearningOutcome $item */
        $item = $this->findScoped(AcademicLearningOutcome::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'academic.learning_outcome.deleted', 'AcademicLearningOutcome', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // KALENDER AKADEMIK
    // -------------------------------------------------------------------------

    public function listCalendarEvents(User $user, ?string $search = null, ?string $category = null)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicCalendarEvent::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($category, fn ($q) => $q->where('category', $category))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(title) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(semester_label) LIKE ?', ["%{$s}%"]);
                });
            })
            ->orderBy('start_date')
            ->get();
    }

    public function createCalendarEvent(User $user, array $data, Request $request): AcademicCalendarEvent
    {
        $item = AcademicCalendarEvent::create([
            'school_id' => $user->school_id,
            'title' => $data['title'],
            'category' => $data['category'] ?? 'efektif',
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'] ?? null,
            'semester_label' => $data['semester_label'] ?? 'Ganjil 2026/2027',
            'description' => $data['description'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.calendar_event.created', 'AcademicCalendarEvent', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateCalendarEvent(User $user, string $id, array $data, Request $request): AcademicCalendarEvent
    {
        /** @var AcademicCalendarEvent $item */
        $item = $this->findScoped(AcademicCalendarEvent::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only(['title', 'category', 'start_date', 'end_date', 'semester_label', 'description'])->all());

        $fresh = $item->fresh();
        $this->logAudit($user->id, 'academic.calendar_event.updated', 'AcademicCalendarEvent', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteCalendarEvent(User $user, string $id, Request $request): void
    {
        /** @var AcademicCalendarEvent $item */
        $item = $this->findScoped(AcademicCalendarEvent::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'academic.calendar_event.deleted', 'AcademicCalendarEvent', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // MODUL AJAR & RPP
    // -------------------------------------------------------------------------

    public function listLessonModules(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicLessonModule::with(['subject:id,code,name', 'teacher:id,full_name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(title) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('subject', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('teacher', fn ($tq) => $tq->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderByDesc('created_at')
            ->get();
    }

    public function createLessonModule(User $user, array $data, Request $request): AcademicLessonModule
    {
        $subject = $this->assertEntitySchool(Subject::class, $data['subject_id'] ?? null, $user, 'Mata pelajaran');
        $teacher = $this->assertEntitySchool(Teacher::class, $data['teacher_id'] ?? null, $user, 'Guru penyusun');
        $schoolId = $user->school_id ?? $subject?->school_id ?? $teacher?->school_id;

        $item = AcademicLessonModule::create([
            'school_id' => $schoolId,
            'subject_id' => $subject?->id,
            'teacher_id' => $teacher?->id,
            'title' => $data['title'],
            'grade_level' => $data['grade_level'] ?? 'Kelas 7',
            'semester_label' => $data['semester_label'] ?? 'Ganjil',
            'status' => $data['status'] ?? 'disetujui',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.lesson_module.created', 'AcademicLessonModule', $item->id, null, $item->toArray(), $request);

        return $item->load(['subject:id,code,name', 'teacher:id,full_name']);
    }

    public function updateLessonModule(User $user, string $id, array $data, Request $request): AcademicLessonModule
    {
        /** @var AcademicLessonModule $item */
        $item = $this->findScoped(AcademicLessonModule::class, $id, $user);
        $old = $item->toArray();

        if (array_key_exists('subject_id', $data)) {
            $this->assertEntitySchool(Subject::class, $data['subject_id'], $user, 'Mata pelajaran');
        }
        if (array_key_exists('teacher_id', $data)) {
            $this->assertEntitySchool(Teacher::class, $data['teacher_id'], $user, 'Guru penyusun');
        }

        $item->update(collect($data)->only(['subject_id', 'teacher_id', 'title', 'grade_level', 'semester_label', 'status', 'notes'])->all());

        $fresh = $item->fresh()->load(['subject:id,code,name', 'teacher:id,full_name']);
        $this->logAudit($user->id, 'academic.lesson_module.updated', 'AcademicLessonModule', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteLessonModule(User $user, string $id, Request $request): void
    {
        /** @var AcademicLessonModule $item */
        $item = $this->findScoped(AcademicLessonModule::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'academic.lesson_module.deleted', 'AcademicLessonModule', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // UTS / UAS & ASESMEN SUMATIF
    // -------------------------------------------------------------------------

    public function listAssessments(User $user, ?string $search = null, ?string $assessmentType = null)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicAssessment::with(['subject:id,code,name', 'schoolClass:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($assessmentType, fn ($q) => $q->where('assessment_type', $assessmentType))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(title) LIKE ?', ["%{$s}%"])
                        ->orWhereHas('subject', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]))
                        ->orWhereHas('schoolClass', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', ["%{$s}%"]));
                });
            })
            ->orderByDesc('assessment_date')
            ->get();
    }

    public function createAssessment(User $user, array $data, Request $request): AcademicAssessment
    {
        $subject = $this->assertEntitySchool(Subject::class, $data['subject_id'] ?? null, $user, 'Mata pelajaran');
        $schoolClass = $this->assertEntitySchool(SchoolClass::class, $data['class_id'] ?? null, $user, 'Kelas target');
        $schoolId = $user->school_id ?? $subject?->school_id ?? $schoolClass?->school_id;

        $item = AcademicAssessment::create([
            'school_id' => $schoolId,
            'subject_id' => $subject?->id,
            'class_id' => $schoolClass?->id,
            'title' => $data['title'],
            'assessment_type' => $data['assessment_type'] ?? 'uts',
            'assessment_date' => $data['assessment_date'],
            'weight_percent' => $data['weight_percent'] ?? 30,
            'status' => $data['status'] ?? 'terjadwal',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.assessment.created', 'AcademicAssessment', $item->id, null, $item->toArray(), $request);

        return $item->load(['subject:id,code,name', 'schoolClass:id,name']);
    }

    public function updateAssessment(User $user, string $id, array $data, Request $request): AcademicAssessment
    {
        /** @var AcademicAssessment $item */
        $item = $this->findScoped(AcademicAssessment::class, $id, $user);
        $old = $item->toArray();

        if (array_key_exists('subject_id', $data)) {
            $this->assertEntitySchool(Subject::class, $data['subject_id'], $user, 'Mata pelajaran');
        }
        if (array_key_exists('class_id', $data)) {
            $this->assertEntitySchool(SchoolClass::class, $data['class_id'], $user, 'Kelas target');
        }

        $item->update(collect($data)->only(['subject_id', 'class_id', 'title', 'assessment_type', 'assessment_date', 'weight_percent', 'status'])->all());

        $fresh = $item->fresh()->load(['subject:id,code,name', 'schoolClass:id,name']);
        $this->logAudit($user->id, 'academic.assessment.updated', 'AcademicAssessment', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteAssessment(User $user, string $id, Request $request): void
    {
        /** @var AcademicAssessment $item */
        $item = $this->findScoped(AcademicAssessment::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'academic.assessment.deleted', 'AcademicAssessment', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // SCOPING & AUDIT HELPERS
    // -------------------------------------------------------------------------

    private function assertEntitySchool(string $modelClass, ?string $id, User $user, string $label): ?Model
    {
        if (empty($id)) {
            return null;
        }

        $entity = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($entity->getAttribute('school_id')) && (string) $entity->getAttribute('school_id') !== (string) $user->school_id) {
            throw new HttpException(403, "Akses ditolak: {$label} berada di luar sekolah penugasan Anda.");
        }

        return $entity;
    }

    private function findScoped(string $modelClass, string $id, User $user): Model
    {
        $record = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($record->getAttribute('school_id')) && (string) $record->getAttribute('school_id') !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data akademik berada di luar sekolah penugasan Anda.');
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
