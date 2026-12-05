<?php

namespace App\Services\PublicRelations;

use App\Models\AuditLog;
use App\Models\HumasActivityDoc;
use App\Models\HumasParentBroadcast;
use App\Models\HumasSocialPost;
use App\Models\Partnership;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class HumasWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listSocialPosts(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HumasSocialPost::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('scheduled_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createSocialPost(User $user, array $data, Request $request): HumasSocialPost
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $post = HumasSocialPost::create([
                'school_id' => $user->school_id,
                'platform' => $data['platform'] ?? 'instagram',
                'title' => $data['title'],
                'caption' => $data['caption'] ?? null,
                'post_url' => $data['post_url'] ?? null,
                'scheduled_date' => $data['scheduled_date'],
                'status' => $data['status'] ?? 'terjadwal',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'humas.social_post.created', 'HumasSocialPost', $post->id, $post->toArray(), $request);

            return $post;
        });
    }

    public function listActivityDocs(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HumasActivityDoc::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('activity_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createActivityDoc(User $user, array $data, Request $request): HumasActivityDoc
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $doc = HumasActivityDoc::create([
                'school_id' => $user->school_id,
                'activity_name' => $data['activity_name'],
                'category' => $data['category'] ?? 'kegiatan_sekolah',
                'activity_date' => $data['activity_date'],
                'location' => $data['location'] ?? null,
                'summary' => $data['summary'] ?? null,
                'media_url' => $data['media_url'] ?? null,
                'status' => $data['status'] ?? 'dipublikasikan',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'humas.activity_doc.created', 'HumasActivityDoc', $doc->id, $doc->toArray(), $request);

            return $doc;
        });
    }

    public function listParentBroadcasts(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HumasParentBroadcast::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('sent_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createParentBroadcast(User $user, array $data, Request $request): HumasParentBroadcast
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $broadcast = HumasParentBroadcast::create([
                'school_id' => $user->school_id,
                'title' => $data['title'],
                'channel' => $data['channel'] ?? 'portal_wali',
                'target_audience' => $data['target_audience'] ?? 'Semua Orang Tua',
                'message_body' => $data['message_body'],
                'sent_date' => $data['sent_date'],
                'status' => $data['status'] ?? 'terkirim',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'humas.parent_broadcast.created', 'HumasParentBroadcast', $broadcast->id, $broadcast->toArray(), $request);

            return $broadcast;
        });
    }

    public function listPartnerships(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Partnership::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createPartnership(User $user, array $data, Request $request): Partnership
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $partner = Partnership::create([
                'school_id' => $user->school_id,
                'partner_name' => $data['partner_name'],
                'mou_number' => $data['mou_number'] ?? null,
                'partner_type' => $data['partner_type'] ?? 'industri',
                'contact_person' => $data['contact_person'] ?? null,
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'] ?? null,
                'scope' => $data['scope'] ?? 'Kerja Sama Sekolah',
                'valid_from' => $data['valid_from'] ?? now()->toDateString(),
                'valid_until' => $data['valid_until'] ?? now()->addYear()->toDateString(),
                'status' => $data['status'] ?? 'active',
                'notes' => $data['notes'] ?? null,
            ]);

            $this->logAudit($user, 'humas.partnership.created', 'Partnership', $partner->id, $partner->toArray(), $request);

            return $partner;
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
