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
use App\Models\User;
use Illuminate\Http\Request;

class CurriculumWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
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

    public function listTeachingAssignments(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Schedule::with(['teacher:id,full_name', 'subject:id,name', 'class:id,name'])
            ->whereHas('class', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->limit(100)
            ->get();
    }

    public function listHomerooms(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return SchoolClass::with(['homeroomTeacher:id,full_name', 'academicYear:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('name')
            ->get();
    }

    public function listCurriculums(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicCurriculum::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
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

    public function listLearningOutcomes(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicLearningOutcome::with('subject:id,name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('code')
            ->get();
    }

    public function createLearningOutcome(User $user, array $data, Request $request): AcademicLearningOutcome
    {
        $item = AcademicLearningOutcome::create([
            'school_id' => $user->school_id,
            'curriculum_id' => $data['curriculum_id'] ?? null,
            'subject_id' => $data['subject_id'] ?? null,
            'code' => $data['code'],
            'phase' => $data['phase'] ?? 'Fase D',
            'description' => $data['description'],
            'status' => $data['status'] ?? 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.learning_outcome.created', 'AcademicLearningOutcome', $item->id, null, $item->toArray(), $request);

        return $item->load('subject:id,name');
    }

    public function listCalendarEvents(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicCalendarEvent::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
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

    public function listLessonModules(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicLessonModule::with(['subject:id,name', 'teacher:id,full_name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->get();
    }

    public function createLessonModule(User $user, array $data, Request $request): AcademicLessonModule
    {
        $item = AcademicLessonModule::create([
            'school_id' => $user->school_id,
            'subject_id' => $data['subject_id'] ?? null,
            'teacher_id' => $data['teacher_id'] ?? null,
            'title' => $data['title'],
            'grade_level' => $data['grade_level'] ?? 'Kelas 7',
            'semester_label' => $data['semester_label'] ?? 'Ganjil',
            'status' => $data['status'] ?? 'disetujui',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.lesson_module.created', 'AcademicLessonModule', $item->id, null, $item->toArray(), $request);

        return $item->load(['subject:id,name', 'teacher:id,full_name']);
    }

    public function listAssessments(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AcademicAssessment::with(['subject:id,name', 'schoolClass:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('assessment_date')
            ->get();
    }

    public function createAssessment(User $user, array $data, Request $request): AcademicAssessment
    {
        $item = AcademicAssessment::create([
            'school_id' => $user->school_id,
            'subject_id' => $data['subject_id'] ?? null,
            'class_id' => $data['class_id'] ?? null,
            'title' => $data['title'],
            'assessment_type' => $data['assessment_type'] ?? 'uts',
            'assessment_date' => $data['assessment_date'],
            'weight_percent' => $data['weight_percent'] ?? 30,
            'status' => $data['status'] ?? 'terjadwal',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'academic.assessment.created', 'AcademicAssessment', $item->id, null, $item->toArray(), $request);

        return $item->load(['subject:id,name', 'schoolClass:id,name']);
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
