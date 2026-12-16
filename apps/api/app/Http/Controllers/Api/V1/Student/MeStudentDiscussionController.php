<?php

namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\LmsDiscussion;
use App\Models\LmsDiscussionReply;
use App\Models\LmsDiscussionReport;
use App\Models\PortalDirectMessage;
use App\Models\PortalDirectThread;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Services\AuditLogService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MeStudentDiscussionController extends Controller
{
    use ApiResponse;

    /**
     * GET /api/v1/me/discussions
     */
    public function indexDiscussions(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing('activeClasses');
        $classIds = $student->activeClasses->pluck('id')->all();

        $threads = LmsDiscussion::with([
            'creator.teacher:id,user_id,full_name',
            'creator.student:id,user_id,full_name',
            'subject',
            'replies.user.teacher:id,user_id,full_name',
            'replies.user.student:id,user_id,full_name',
        ])
            ->when($student->school_id, fn ($q) => $q->where('school_id', $student->school_id))
            ->where(function ($q) use ($classIds) {
                $q->whereNull('class_id');
                if (! empty($classIds)) {
                    $q->orWhereIn('class_id', $classIds);
                }
            })
            ->whereIn('audience_role', ['semua', 'siswa'])
            ->orderByDesc('is_pinned')
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $data = $threads->map(function (LmsDiscussion $t) {
            return [
                'id' => (string) $t->id,
                'subjectId' => $t->subject_id ? (string) $t->subject_id : null,
                'subjectName' => $t->subject?->name ?? ($t->subject_name ?: 'Umum'),
                'title' => $t->topic,
                'author' => $t->creator?->name ?? 'Warga Sekolah',
                'time' => $t->created_at?->diffForHumans() ?? '-',
                'pinned' => (bool) $t->is_pinned,
                'locked' => (bool) $t->is_locked || $t->status === 'ditutup',
                'unread' => 0,
                'body' => $t->message_body,
                'replies' => $t->replies->map(fn (LmsDiscussionReply $r) => [
                    'id' => (string) $r->id,
                    'author' => $r->user?->name ?? 'Pengguna',
                    'role' => $r->is_official ? 'Guru' : 'Siswa',
                    'isOfficial' => (bool) $r->is_official,
                    'time' => $r->created_at?->diffForHumans() ?? '-',
                    'text' => $r->body,
                ])->values()->all(),
            ];
        })->values()->all();

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/discussions
     */
    public function storeDiscussion(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid', 'exists:subjects,id'],
            'subject_name' => ['nullable', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:4000'],
        ]);

        $subject = ! empty($validated['subject_id']) ? Subject::find($validated['subject_id']) : null;
        if ($subject && $student->school_id && $subject->school_id && (string) $subject->school_id !== (string) $student->school_id) {
            return $this->errorResponse('Mata pelajaran berada di luar cakupan sekolah Anda.', 'FORBIDDEN', 403);
        }
        $activeClass = $student->activeClasses()->first();

        $discussion = LmsDiscussion::create([
            'school_id' => $student->school_id,
            'class_id' => $activeClass?->id,
            'subject_id' => $subject?->id,
            'subject_name' => $subject?->name ?? ($validated['subject_name'] ?? 'Umum'),
            'topic' => trim($validated['title']),
            'audience_role' => 'siswa',
            'message_body' => trim($validated['body']),
            'status' => 'aktif',
            'is_pinned' => false,
            'is_locked' => false,
            'created_by' => $request->user()->id,
        ]);

        return $this->successResponse([
            'id' => (string) $discussion->id,
            'subjectId' => $discussion->subject_id,
            'subjectName' => $discussion->subject_name,
            'title' => $discussion->topic,
            'author' => $student->full_name,
            'time' => 'Baru saja',
            'pinned' => false,
            'locked' => false,
            'unread' => 0,
            'body' => $discussion->message_body,
            'replies' => [],
        ], 201);
    }

    /**
     * POST /api/v1/me/discussions/{id}/replies
     */
    public function storeReply(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID diskusi tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $discussion = LmsDiscussion::find($id);
        if (! $discussion) {
            return $this->errorResponse('Topik diskusi tidak ditemukan.', 'NOT_FOUND', 404);
        }

        if ($discussion->school_id && $student->school_id && (string) $discussion->school_id !== (string) $student->school_id) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        if (! in_array($discussion->audience_role, ['semua', 'siswa', null], true)) {
            return $this->errorResponse('Akses ditolak: Forum diskusi bukan untuk siswa.', 'FORBIDDEN', 403);
        }

        if ($discussion->class_id) {
            $classIds = $student->activeClasses()->pluck('classes.id')->map(fn ($cid) => (string) $cid)->all();
            if (! in_array((string) $discussion->class_id, $classIds, true)) {
                return $this->errorResponse('Akses ditolak: Anda tidak terdaftar pada kelas forum diskusi ini.', 'FORBIDDEN', 403);
            }
        }

        if ($discussion->is_locked || $discussion->status === 'ditutup') {
            return $this->errorResponse('Diskusi ini telah dikunci oleh guru.', 'DISCUSSION_LOCKED', 422);
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:3000'],
        ]);

        $reply = LmsDiscussionReply::create([
            'discussion_id' => $discussion->id,
            'user_id' => $request->user()->id,
            'body' => trim($validated['body']),
            'is_official' => false,
        ]);

        return $this->successResponse([
            'id' => (string) $reply->id,
            'author' => $student->full_name,
            'role' => 'Siswa',
            'isOfficial' => false,
            'time' => 'Baru saja',
            'text' => $reply->body,
        ], 201);
    }

    /**
     * POST /api/v1/me/discussions/{id}/report
     */
    public function reportDiscussion(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID diskusi tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $discussion = LmsDiscussion::find($id);
        if (! $discussion) {
            return $this->errorResponse('Topik diskusi tidak ditemukan.', 'NOT_FOUND', 404);
        }

        if ($discussion->school_id && $student->school_id && (string) $discussion->school_id !== (string) $student->school_id) {
            return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
        }

        if ($discussion->class_id) {
            $classIds = $student->activeClasses()->pluck('classes.id')->map(fn ($cid) => (string) $cid)->all();
            if (! in_array((string) $discussion->class_id, $classIds, true)) {
                return $this->errorResponse('Akses ditolak.', 'FORBIDDEN', 403);
            }
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $report = LmsDiscussionReport::create([
            'discussion_id' => $discussion->id,
            'reporter_user_id' => $request->user()->id,
            'reason' => trim($validated['reason']),
            'status' => 'terbuka',
        ]);

        app(AuditLogService::class)->record(
            action: 'lms.discussion.reported',
            entity: 'LmsDiscussionReport',
            entityId: $report->id,
            newValues: ['discussion_id' => $discussion->id],
            request: $request,
            isAuthoritative: true
        );

        return $this->successResponse(['message' => 'Laporan konten diteruskan ke moderator guru.'], 201);
    }

    /**
     * GET /api/v1/me/messages
     * Pesan pribadi terbatas siswa <-> guru/wali kelas/guru BK.
     */
    public function indexMessages(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $threads = PortalDirectThread::with(['staffUser.teacher:id,user_id,full_name', 'messages'])
            ->where('student_id', $student->id)
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn (PortalDirectThread $t) => [
                'id' => (string) $t->id,
                'recipientId' => (string) $t->staff_user_id,
                'recipient' => $t->staffUser?->name ?? 'Guru / Konselor',
                'recipientRole' => 'Guru / Staf Berwenang',
                'subject' => $t->subject,
                'unread' => (bool) $t->unread_by_student,
                'messages' => $t->messages->map(fn (PortalDirectMessage $m) => [
                    'id' => (string) $m->id,
                    'from' => $m->sender_role === 'student' ? 'student' : 'teacher',
                    'time' => $m->created_at?->format('d M H:i') ?? '-',
                    'text' => $m->body,
                ])->values()->all(),
            ])->values()->all();

        $recipients = User::with('teacher:id,user_id,full_name')
            ->where('status', 'active')
            ->whereHas('roles', fn ($q) => $q->whereIn('code', ['teacher', 'homeroom', 'guru_bk', 'counselor']))
            ->when($student->school_id, fn ($q) => $q->where('school_id', $student->school_id))
            ->limit(40)
            ->get()
            ->map(fn (User $u) => [
                'id' => (string) $u->id,
                'name' => $u->teacher?->full_name ?? $u->username,
                'roleLabel' => 'Guru / Pembimbing',
            ])->values()->all();

        return $this->successResponse([
            'threads' => $threads,
            'recipients' => $recipients,
        ]);
    }

    /**
     * POST /api/v1/me/messages
     * Kirim pesan pribadi (dibatasi hanya ke guru/wali kelas/BK, dilarang antarsiswa).
     */
    public function sendMessage(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'thread_id' => ['nullable', 'uuid'],
            'recipient_id' => ['required_without:thread_id', 'nullable', 'uuid', 'exists:users,id'],
            'subject' => ['nullable', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:3000'],
        ]);

        if (! empty($validated['thread_id'])) {
            $thread = PortalDirectThread::where('id', $validated['thread_id'])
                ->where('student_id', $student->id)
                ->first();
            if (! $thread) {
                return $this->errorResponse('Percakapan tidak ditemukan atau bukan milik Anda.', 'FORBIDDEN', 403);
            }
        } else {
            $recipient = User::with('roles')->find($validated['recipient_id']);
            if (! $recipient) {
                return $this->errorResponse('Penerima tidak ditemukan.', 'NOT_FOUND', 404);
            }
            if ($student->school_id && (empty($recipient->school_id) || (string) $student->school_id !== (string) $recipient->school_id)) {
                return $this->errorResponse('Penerima berada di luar cakupan sekolah Anda.', 'FORBIDDEN', 403);
            }

            // Kebijakan Keamanan SMP: siswa dilarang berkirim pesan bebas ke sesama siswa atau akun tanpa peran guru/BK
            $isAllowedStaff = $recipient->roles->pluck('code')->intersect(['teacher', 'homeroom', 'guru_bk', 'counselor', 'principal'])->isNotEmpty();
            if (! $isAllowedStaff || Student::where('user_id', $recipient->id)->exists()) {
                return $this->errorResponse('Pesan pribadi siswa hanya diizinkan kepada guru, wali kelas, atau guru BK.', 'FORBIDDEN', 403);
            }

            $thread = PortalDirectThread::create([
                'school_id' => $student->school_id,
                'student_id' => $student->id,
                'staff_user_id' => $recipient->id,
                'subject' => trim((string) ($validated['subject'] ?? 'Konsultasi Belajar')),
                'unread_by_student' => false,
                'unread_by_staff' => true,
            ]);
        }

        $msg = PortalDirectMessage::create([
            'thread_id' => $thread->id,
            'sender_user_id' => $request->user()->id,
            'sender_role' => 'student',
            'body' => trim($validated['body']),
        ]);

        $thread->update([
            'unread_by_staff' => true,
            'unread_by_student' => false,
        ]);

        app(AuditLogService::class)->record(
            action: 'portal.direct_message.sent',
            entity: 'PortalDirectMessage',
            entityId: $msg->id,
            newValues: ['thread_id' => $thread->id, 'staff_user_id' => $thread->staff_user_id],
            request: $request,
            isAuthoritative: true
        );

        $thread->load(['staffUser', 'messages']);

        return $this->successResponse([
            'id' => (string) $thread->id,
            'recipientId' => (string) $thread->staff_user_id,
            'recipient' => $thread->staffUser?->username ?? 'Guru',
            'recipientRole' => 'Guru / Staf Berwenang',
            'subject' => $thread->subject,
            'unread' => false,
            'messages' => $thread->messages->map(fn (PortalDirectMessage $m) => [
                'id' => (string) $m->id,
                'from' => $m->sender_role === 'student' ? 'student' : 'teacher',
                'time' => $m->created_at?->format('d M H:i') ?? '-',
                'text' => $m->body,
            ])->values()->all(),
        ], 201);
    }
}
