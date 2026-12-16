<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\LmsDiscussion;
use App\Models\LmsDiscussionReply;
use App\Models\LmsDiscussionReport;
use App\Models\PortalDirectMessage;
use App\Models\PortalDirectThread;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\VirtualClass;
use App\Services\AuditLogService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TeacherPortalInteractionController extends Controller
{
    use ApiResponse;
    use TeacherPortalContextTrait;

    private function isCrossSchoolAdmin($user, ?string $entitySchoolId): bool
    {
        if ($user->hasRole('super_admin')) {
            return false;
        }

        return ! empty($entitySchoolId) && (empty($user->school_id) || (string) $entitySchoolId !== (string) $user->school_id);
    }

    /**
     * GET /api/v1/me/teacher/discussions & GET /api/v1/discussion-reports
     */
    public function discussions(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang berwenang.', 'FORBIDDEN', 403);
        }

        $query = LmsDiscussion::with([
            'subject:id,name',
            'schoolClass:id,name,school_id',
            'creator.teacher:id,user_id,full_name',
            'creator.student:id,user_id,full_name',
            'replies.user.teacher:id,user_id,full_name',
            'replies.user.student:id,user_id,full_name',
            'reports',
        ])->latest('updated_at');

        if (! $isAdmin && $teacher) {
            $classIds = $this->getTeacherClassIds($teacher);
            $teacherSchoolId = $teacher->school_id ?? $user->school_id;
            if (! empty($teacherSchoolId)) {
                $query->where('school_id', $teacherSchoolId);
            }
            $query->where(function ($q) use ($classIds, $user) {
                $q->where('created_by', $user->id);
                if (! empty($classIds)) {
                    $q->orWhereIn('class_id', $classIds);
                }
            });
        } elseif (! $user->hasRole('super_admin')) {
            if (empty($user->school_id)) {
                return $this->successResponse([]);
            }
            $query->where('school_id', $user->school_id);
        }

        $threads = $query->limit(60)->get()->map(function (LmsDiscussion $d) {
            $openReports = $d->reports->where('status', 'terbuka')->values();

            return [
                'id' => (string) $d->id,
                'subject' => $d->subject?->name ?? $d->subject_name ?? 'Forum Kelas',
                'subject_id' => $d->subject_id,
                'class_id' => $d->class_id,
                'class_name' => $d->schoolClass?->name ?? '-',
                'title' => $d->topic,
                'body' => $d->message_body,
                'author' => $d->creator?->name ?? 'Pengguna',
                'is_pinned' => (bool) $d->is_pinned,
                'is_locked' => (bool) $d->is_locked,
                'status' => $d->status,
                'open_reports_count' => $openReports->count(),
                'reports' => $openReports->map(fn (LmsDiscussionReport $r) => [
                    'id' => (string) $r->id,
                    'reason' => $r->reason,
                    'status' => $r->status,
                    'created_at' => $r->created_at?->toIso8601String(),
                ])->all(),
                'replies' => $d->replies->map(fn (LmsDiscussionReply $rep) => [
                    'id' => (string) $rep->id,
                    'author' => $rep->user?->name ?? 'Pengguna',
                    'is_official' => (bool) $rep->is_official,
                    'body' => $rep->body,
                    'created_at' => $rep->created_at?->toIso8601String(),
                ])->all(),
            ];
        })->values()->all();

        return $this->successResponse($threads);
    }

    /**
     * POST /api/v1/me/teacher/discussions
     * Guru membuka topik forum diskusi resmi untuk kelas ajar/perwalian (tampil di Portal Siswa).
     */
    public function storeDiscussion(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang dapat membuka topik forum.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'class_id' => ['required', 'uuid', 'exists:classes,id'],
            'subject_id' => ['nullable', 'uuid', 'exists:subjects,id'],
            'title' => ['required', 'string', 'min:3', 'max:200'],
            'body' => ['required', 'string', 'min:3', 'max:4000'],
            'is_pinned' => ['nullable', 'boolean'],
        ]);

        if (! $isAdmin && $teacher && ! $this->verifyClassAccess($teacher, $validated['class_id'])) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas tersebut.', 'FORBIDDEN', 403);
        }

        $schoolClass = SchoolClass::findOrFail($validated['class_id']);
        if ($this->isCrossSchoolAdmin($user, $schoolClass->school_id ? (string) $schoolClass->school_id : null)) {
            return $this->errorResponse('Akses ditolak: Kelas berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }
        $subject = ! empty($validated['subject_id']) ? Subject::find($validated['subject_id']) : null;
        if ($subject && $subject->school_id && $schoolClass->school_id && (string) $subject->school_id !== (string) $schoolClass->school_id) {
            return $this->errorResponse('Mata pelajaran berada di luar sekolah kelas terkait.', 'VALIDATION_ERROR', 422);
        }

        $discussion = LmsDiscussion::create([
            'school_id' => $schoolClass->school_id ?? $user->school_id,
            'class_id' => $schoolClass->id,
            'subject_id' => $subject?->id,
            'subject_name' => $subject?->name ?? 'Forum Kelas',
            'topic' => trim($validated['title']),
            'audience_role' => 'siswa',
            'message_body' => trim($validated['body']),
            'status' => 'aktif',
            'is_pinned' => (bool) ($validated['is_pinned'] ?? false),
            'is_locked' => false,
            'created_by' => $user->id,
        ]);

        return $this->successResponse([
            'id' => (string) $discussion->id,
            'title' => $discussion->topic,
            'class_id' => (string) $discussion->class_id,
            'class_name' => $schoolClass->name,
            'subject' => $subject?->name ?? 'Forum Kelas',
            'body' => $discussion->message_body,
            'author' => $user->name,
            'is_pinned' => (bool) $discussion->is_pinned,
            'is_locked' => false,
            'status' => 'aktif',
            'open_reports_count' => 0,
            'reports' => [],
            'replies' => [],
        ], 201);
    }

    /**
     * POST /api/v1/me/teacher/discussions/{id}/replies
     */
    public function replyDiscussion(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID diskusi tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang dapat mengirim jawaban resmi.', 'FORBIDDEN', 403);
        }

        $thread = LmsDiscussion::findOrFail($id);
        if ($this->isCrossSchoolAdmin($user, $thread->school_id ? (string) $thread->school_id : null)) {
            return $this->errorResponse('Akses ditolak: Diskusi berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }
        if (! $isAdmin && $teacher) {
            if ($thread->class_id && ! $this->verifyClassAccess($teacher, (string) $thread->class_id)) {
                return $this->errorResponse('Akses ditolak: Diskusi berada di luar kelas binaan Anda.', 'FORBIDDEN', 403);
            }
            if (! $thread->class_id && (string) $thread->created_by !== (string) $user->id && $teacher->school_id && $thread->school_id && (string) $thread->school_id !== (string) $teacher->school_id) {
                return $this->errorResponse('Akses ditolak: Diskusi berada di luar cakupan sekolah Anda.', 'FORBIDDEN', 403);
            }
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'min:2', 'max:4000'],
        ]);

        $reply = DB::transaction(function () use ($thread, $user, $validated) {
            $rep = LmsDiscussionReply::create([
                'discussion_id' => $thread->id,
                'user_id' => $user->id,
                'body' => trim($validated['body']),
                'is_official' => true,
            ]);
            $thread->touch();

            return $rep->load('user:id,username');
        });

        app(AuditLogService::class)->record(
            action: 'lms.discussion.teacher_replied',
            entity: 'LmsDiscussionReply',
            entityId: $reply->id,
            newValues: ['discussion_id' => $thread->id],
            request: $request,
            isAuthoritative: true
        );

        return $this->successResponse([
            'id' => (string) $reply->id,
            'author' => $reply->user?->username ?? $user->username,
            'is_official' => true,
            'body' => $reply->body,
            'created_at' => $reply->created_at?->toIso8601String(),
        ], 201);
    }

    /**
     * PATCH /api/v1/me/teacher/discussions/{id}/moderate & PATCH /api/v1/discussions/{id}/moderate
     */
    public function moderateDiscussion(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID diskusi tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang berwenang memoderasi.', 'FORBIDDEN', 403);
        }

        $thread = LmsDiscussion::findOrFail($id);
        if ($this->isCrossSchoolAdmin($user, $thread->school_id ? (string) $thread->school_id : null)) {
            return $this->errorResponse('Akses ditolak: Diskusi berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }
        if (! $isAdmin && $teacher) {
            if ($thread->class_id && ! $this->verifyClassAccess($teacher, (string) $thread->class_id)) {
                return $this->errorResponse('Akses ditolak: Diskusi berada di luar kelas binaan Anda.', 'FORBIDDEN', 403);
            }
            if (! $thread->class_id && (string) $thread->created_by !== (string) $user->id) {
                return $this->errorResponse('Akses ditolak: Hanya pembuat topik atau admin sekolah yang dapat memoderasi forum umum.', 'FORBIDDEN', 403);
            }
        }

        $validated = $request->validate([
            'is_pinned' => ['nullable', 'boolean'],
            'is_locked' => ['nullable', 'boolean'],
            'resolve_reports' => ['nullable', 'boolean'],
        ]);

        if (array_key_exists('is_pinned', $validated) && $validated['is_pinned'] !== null) {
            $thread->is_pinned = (bool) $validated['is_pinned'];
        }
        if (array_key_exists('is_locked', $validated) && $validated['is_locked'] !== null) {
            $thread->is_locked = (bool) $validated['is_locked'];
        }
        $thread->save();

        if (! empty($validated['resolve_reports'])) {
            LmsDiscussionReport::where('discussion_id', $thread->id)
                ->where('status', 'terbuka')
                ->update(['status' => 'selesai']);
        }

        app(AuditLogService::class)->record(
            action: 'lms.discussion.moderated',
            entity: 'LmsDiscussion',
            entityId: $thread->id,
            newValues: $validated,
            request: $request,
            isAuthoritative: true
        );

        return $this->successResponse($thread);
    }

    /**
     * GET /api/v1/me/teacher/messages
     */
    public function messages(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $isCounselor = $user->hasRole(['counselor', 'guru_bk']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $isCounselor && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru, konselor BK, atau administrator yang berwenang.', 'FORBIDDEN', 403);
        }

        $query = PortalDirectThread::with([
            'student.activeClasses:id,name',
            'staffUser.teacher:id,user_id,full_name',
            'messages.sender.teacher:id,user_id,full_name',
            'messages.sender.student:id,user_id,full_name',
        ])
            ->orderByDesc('updated_at');

        if (! $isAdmin) {
            $query->where('staff_user_id', $user->id);
        } elseif (! $user->hasRole('super_admin')) {
            if (empty($user->school_id)) {
                return $this->successResponse([]);
            }
            $query->where('school_id', $user->school_id);
        }

        $threads = $query->get()->map(fn (PortalDirectThread $t) => [
            'id' => (string) $t->id,
            'student_id' => (string) $t->student_id,
            'student_name' => $t->student?->full_name ?? 'Siswa',
            'student_nis' => $t->student?->nis ?? '-',
            'class_name' => $t->student?->activeClasses->first()?->name ?? '-',
            'staff_user_id' => (string) $t->staff_user_id,
            'staff_name' => $t->staffUser?->name ?? 'Guru',
            'subject' => $t->subject,
            'unread_by_staff' => (bool) $t->unread_by_staff,
            'messages' => $t->messages->map(fn (PortalDirectMessage $m) => [
                'id' => (string) $m->id,
                'sender_role' => $m->sender_role,
                'sender_name' => $m->sender?->name ?? 'Pengguna',
                'body' => $m->body,
                'created_at' => $m->created_at?->toIso8601String(),
            ])->values()->all(),
        ])->values()->all();

        return $this->successResponse($threads);
    }

    /**
     * GET /api/v1/me/teacher/message-recipients
     * Daftar siswa di kelas ajar/perwalian yang dapat dihubungi guru via pesan pribadi.
     */
    public function messageRecipients(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $classIds = $this->getTeacherClassIds($teacher);
        if (empty($classIds)) {
            return $this->successResponse([]);
        }

        $classes = SchoolClass::with(['activeStudents'])
            ->whereIn('id', $classIds)
            ->orderBy('name')
            ->get();

        $recipients = [];
        foreach ($classes as $cls) {
            foreach ($cls->activeStudents as $student) {
                $recipients[(string) $student->id] = [
                    'id' => (string) $student->id,
                    'name' => $student->full_name,
                    'nis' => $student->nis ?? '-',
                    'class_name' => $cls->name,
                ];
            }
        }

        return $this->successResponse(array_values($recipients));
    }

    /**
     * PATCH /api/v1/me/teacher/messages/{id}/read
     */
    public function markMessageRead(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID percakapan tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $isCounselor = $user->hasRole(['counselor', 'guru_bk']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $isCounselor && ! $teacher) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        $thread = PortalDirectThread::findOrFail($id);
        if ($isAdmin) {
            if ($this->isCrossSchoolAdmin($user, $thread->school_id ? (string) $thread->school_id : null)) {
                return $this->errorResponse('Akses ditolak: Percakapan berada di luar sekolah Anda.', 'FORBIDDEN', 403);
            }
        } elseif ((string) $thread->staff_user_id !== (string) $user->id) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        $thread->unread_by_staff = false;
        $thread->save();

        return $this->successResponse(['id' => (string) $thread->id, 'unread_by_staff' => false]);
    }

    /**
     * POST /api/v1/me/teacher/messages
     * Mendukung balasan ke thread yang ada (thread_id) maupun mulai pesan baru ke siswa (student_id).
     */
    public function replyMessage(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $isCounselor = $user->hasRole(['counselor', 'guru_bk']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $isCounselor && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru, konselor BK, atau administrator yang dapat mengirim pesan ini.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'thread_id' => ['nullable', 'uuid', 'exists:portal_direct_threads,id'],
            'student_id' => ['required_without:thread_id', 'nullable', 'uuid', 'exists:students,id'],
            'subject' => ['nullable', 'string', 'max:200'],
            'body' => ['required', 'string', 'min:1', 'max:3000'],
        ]);

        if (! empty($validated['thread_id'])) {
            $thread = PortalDirectThread::findOrFail($validated['thread_id']);
            if ($isAdmin) {
                if ($this->isCrossSchoolAdmin($user, $thread->school_id ? (string) $thread->school_id : null)) {
                    return $this->errorResponse('Akses ditolak: Percakapan berada di luar sekolah Anda.', 'FORBIDDEN', 403);
                }
            } elseif ((string) $thread->staff_user_id !== (string) $user->id) {
                return $this->errorResponse('Akses ditolak: Anda tidak berwenang membalas percakapan ini.', 'FORBIDDEN', 403);
            }
        } else {
            $student = Student::findOrFail($validated['student_id']);
            if ($this->isCrossSchoolAdmin($user, $student->school_id ? (string) $student->school_id : null)) {
                return $this->errorResponse('Akses ditolak: Siswa berada di luar sekolah Anda.', 'FORBIDDEN', 403);
            }
            if (! $isAdmin && ! $isCounselor && $teacher && ! $this->verifyStudentAccess($teacher, (string) $student->id)) {
                return $this->errorResponse('Akses ditolak: Siswa tidak termasuk dalam kelas ajar atau perwalian Anda.', 'FORBIDDEN', 403);
            }

            $thread = PortalDirectThread::create([
                'school_id' => $student->school_id ?? $teacher?->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'staff_user_id' => $user->id,
                'subject' => trim((string) ($validated['subject'] ?? 'Pesan dari Guru')),
                'unread_by_staff' => false,
                'unread_by_student' => true,
            ]);
        }

        $senderRole = $user->hasRole('counselor') ? 'bk' : 'teacher';

        $msg = DB::transaction(function () use ($thread, $user, $senderRole, $validated) {
            $m = PortalDirectMessage::create([
                'thread_id' => $thread->id,
                'sender_user_id' => $user->id,
                'sender_role' => $senderRole,
                'body' => trim($validated['body']),
            ]);
            $thread->unread_by_staff = false;
            $thread->unread_by_student = true;
            $thread->save();

            return $m;
        });

        app(AuditLogService::class)->record(
            action: 'portal.direct_message.staff_replied',
            entity: 'PortalDirectMessage',
            entityId: $msg->id,
            newValues: ['thread_id' => $thread->id, 'student_id' => $thread->student_id],
            request: $request,
            isAuthoritative: true
        );

        return $this->successResponse([
            'id' => (string) $msg->id,
            'thread_id' => (string) $thread->id,
            'sender_role' => $msg->sender_role,
            'body' => $msg->body,
            'created_at' => $msg->created_at?->toIso8601String(),
        ], 201);
    }

    /**
     * GET /api/v1/me/teacher/virtual-classes & GET /api/v1/virtual-classes
     */
    public function virtualClasses(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang berwenang.', 'FORBIDDEN', 403);
        }

        $query = VirtualClass::with(['subject:id,name', 'teacher:id,full_name', 'schoolClass:id,name'])
            ->latest('created_at');

        if (! $isAdmin && $teacher) {
            $query->where('teacher_id', $teacher->id);
        } elseif (! $user->hasRole('super_admin') && ! empty($user->school_id)) {
            $query->where(function ($q) use ($user) {
                $q->where('school_id', $user->school_id)->orWhereNull('school_id');
            });
        }

        return $this->successResponse($query->limit(100)->get());
    }

    /**
     * POST /api/v1/me/teacher/virtual-classes & POST /api/v1/virtual-classes
     */
    public function storeVirtualClass(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak: Hanya guru atau administrator yang dapat membuat kelas virtual.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'class_id' => ['required', 'uuid', 'exists:classes,id'],
            'subject_id' => ['required', 'uuid', 'exists:subjects,id'],
            'teacher_id' => ['nullable', 'uuid', 'exists:teachers,id'],
            'topic' => ['required', 'string', 'min:3', 'max:255'],
            'scheduled_label' => ['required', 'string', 'max:120'],
            'meeting_url' => ['nullable', 'url', 'max:500'],
            'recording_url' => ['nullable', 'url', 'max:500'],
            'material_name' => ['nullable', 'string', 'max:200'],
            'material_url' => ['nullable', 'url', 'max:500'],
            'status' => ['nullable', 'string', 'in:Terjadwal,Berlangsung,Selesai'],
        ]);

        $schoolClass = SchoolClass::findOrFail($validated['class_id']);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && (string) $schoolClass->school_id !== (string) $user->school_id) {
            return $this->errorResponse('Akses ditolak: Kelas berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }

        if (! $isAdmin && $teacher) {
            if (! $this->verifySubjectAccess($teacher, $validated['subject_id'], $validated['class_id'])) {
                return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini di kelas tersebut.', 'FORBIDDEN', 403);
            }
        }

        $teacherId = $teacher?->id
            ?? ($validated['teacher_id'] ?? null)
            ?? Teacher::when($schoolClass->school_id, fn ($q) => $q->where('school_id', $schoolClass->school_id))->first()?->id;

        $vc = VirtualClass::create([
            'school_id' => $schoolClass->school_id ?? $user->school_id,
            'class_id' => $validated['class_id'],
            'subject_id' => $validated['subject_id'],
            'teacher_id' => $teacherId,
            'topic' => trim($validated['topic']),
            'scheduled_label' => trim($validated['scheduled_label']),
            'meeting_url' => $validated['meeting_url'] ?? null,
            'recording_url' => $validated['recording_url'] ?? null,
            'material_name' => $validated['material_name'] ?? null,
            'material_url' => $validated['material_url'] ?? null,
            'status' => $validated['status'] ?? 'Terjadwal',
        ]);

        app(AuditLogService::class)->record(
            action: 'lms.virtual_class.created',
            entity: 'VirtualClass',
            entityId: $vc->id,
            newValues: $vc->toArray(),
            request: $request,
            isAuthoritative: true
        );

        return $this->successResponse($vc->load(['subject:id,name', 'teacher:id,full_name', 'schoolClass:id,name']), 201);
    }

    /**
     * PATCH /api/v1/me/teacher/virtual-classes/{id} & PATCH /api/v1/virtual-classes/{id}
     */
    public function updateVirtualClass(string $id, Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        $vc = VirtualClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($vc->school_id) && (string) $vc->school_id !== (string) $user->school_id) {
            return $this->errorResponse('Akses ditolak: Kelas virtual berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }
        if (! $isAdmin && $teacher && (string) $vc->teacher_id !== (string) $teacher->id) {
            return $this->errorResponse('Akses ditolak: Hanya guru pengampu yang dapat mengubah kelas virtual ini.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'topic' => ['sometimes', 'string', 'min:3', 'max:255'],
            'scheduled_label' => ['sometimes', 'string', 'max:120'],
            'meeting_url' => ['nullable', 'url', 'max:500'],
            'recording_url' => ['nullable', 'url', 'max:500'],
            'material_name' => ['nullable', 'string', 'max:200'],
            'material_url' => ['nullable', 'url', 'max:500'],
            'status' => ['sometimes', 'string', 'in:Terjadwal,Berlangsung,Selesai'],
        ]);

        $vc->fill($validated);
        $vc->save();

        return $this->successResponse($vc->load(['subject:id,name', 'teacher:id,full_name', 'schoolClass:id,name']));
    }

    /**
     * DELETE /api/v1/me/teacher/virtual-classes/{id} & DELETE /api/v1/virtual-classes/{id}
     */
    public function destroyVirtualClass(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID kelas virtual tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $user = $request->user();
        $isAdmin = $user->hasRole(['super_admin', 'admin']);
        $teacher = $this->getTeacher($request);

        if (! $isAdmin && ! $teacher) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        $vc = VirtualClass::findOrFail($id);
        if ($this->isCrossSchoolAdmin($user, $vc->school_id ? (string) $vc->school_id : null)) {
            return $this->errorResponse('Akses ditolak: Kelas virtual berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }
        if (! $isAdmin && $teacher && (string) $vc->teacher_id !== (string) $teacher->id) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        $vc->delete();

        return $this->successResponse(['deleted' => true]);
    }
}
