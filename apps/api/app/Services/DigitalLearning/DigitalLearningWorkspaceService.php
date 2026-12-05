<?php

namespace App\Services\DigitalLearning;

use App\Models\Assignment;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\LmsDiscussion;
use App\Models\LmsVideo;
use App\Models\QuestionBank;
use App\Models\TeachingMaterial;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DigitalLearningWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listVideos(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return LmsVideo::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->latest()
            ->paginate(20);
    }

    public function createVideo(User $user, array $data, Request $request): LmsVideo
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $video = LmsVideo::create([
                'school_id' => $user->school_id,
                'title' => $data['title'],
                'subject_name' => $data['subject_name'] ?? null,
                'grade_level' => $data['grade_level'] ?? 'Kelas VII',
                'video_url' => $data['video_url'],
                'duration_minutes' => $data['duration_minutes'] ?? 15,
                'description' => $data['description'] ?? null,
                'status' => $data['status'] ?? 'dipublikasikan',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'lms.video.created', 'LmsVideo', $video->id, $video->toArray(), $request);

            return $video;
        });
    }

    public function getPortalSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        return [
            'videos_count' => LmsVideo::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'discussions_count' => LmsDiscussion::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'materials_count' => TeachingMaterial::query()
                ->when($schoolId, fn ($q) => $q->whereHas('subject', fn ($sq) => $sq->where('school_id', $schoolId)))
                ->count(),
            'assignments_count' => Assignment::query()
                ->when($schoolId, fn ($q) => $q->whereHas('class', fn ($cq) => $cq->where('school_id', $schoolId)))
                ->count(),
            'question_banks_count' => QuestionBank::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'exams_count' => Exam::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
        ];
    }

    public function listDiscussions(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return LmsDiscussion::query()
            ->with('creator:id,username')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->latest()
            ->paginate(20);
    }

    public function createDiscussion(User $user, array $data, Request $request): LmsDiscussion
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $item = LmsDiscussion::create([
                'school_id' => $user->school_id,
                'topic' => $data['topic'],
                'subject_name' => $data['subject_name'] ?? null,
                'audience_role' => $data['audience_role'] ?? 'semua',
                'message_body' => $data['message_body'],
                'status' => $data['status'] ?? 'aktif',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'lms.discussion.created', 'LmsDiscussion', $item->id, $item->toArray(), $request);

            return $item->load('creator:id,username');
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
