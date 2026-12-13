<?php

namespace App\Services\PublicRelations;

use App\Models\AuditLog;
use App\Models\HumasActivityDoc;
use App\Models\HumasParentBroadcast;
use App\Models\HumasSocialPost;
use App\Models\Notification;
use App\Models\Partnership;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class HumasWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data Humas tidak ditemukan untuk sekolah Anda.');
        }
    }

    private function assertSafeUrl(?string $url, string $fieldLabel): void
    {
        if ($url === null || trim($url) === '') {
            return;
        }

        if (! preg_match('/^(https?:\/\/|\/)/i', trim($url))) {
            throw new HttpException(422, "{$fieldLabel} harus berupa tautan https://, http://, atau path lokal /.");
        }
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $socialBase = HumasSocialPost::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $docsBase = HumasActivityDoc::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $broadcastBase = HumasParentBroadcast::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $partnerBase = Partnership::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        $today = Carbon::today()->toDateString();
        $soonThreshold = Carbon::today()->addDays(60)->toDateString();

        return [
            'social_posts_total' => (clone $socialBase)->count(),
            'social_posts_published' => (clone $socialBase)->where('status', 'dipublikasikan')->count(),
            'social_posts_scheduled' => (clone $socialBase)->where('status', 'terjadwal')->count(),
            'activity_docs_total' => (clone $docsBase)->count(),
            'broadcasts_sent' => (clone $broadcastBase)->where('status', 'terkirim')->count(),
            'partnerships_active' => (clone $partnerBase)->where('status', 'active')->count(),
            'partnerships_expiring_soon' => (clone $partnerBase)
                ->where('status', 'active')
                ->whereNotNull('valid_until')
                ->whereDate('valid_until', '>=', $today)
                ->whereDate('valid_until', '<=', $soonThreshold)
                ->count(),
            'partnerships_expired' => (clone $partnerBase)
                ->where(function ($q) use ($today) {
                    $q->where('status', 'expired')
                        ->orWhere(function ($sub) use ($today) {
                            $sub->whereNotNull('valid_until')->whereDate('valid_until', '<', $today);
                        });
                })
                ->count(),
        ];
    }

    public function listSocialPosts(User $user, ?string $search = null, ?string $platform = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return HumasSocialPost::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($platform, fn ($q, string $p) => $q->where('platform', $p))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(title) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(caption, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('scheduled_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createSocialPost(User $user, array $data, Request $request): HumasSocialPost
    {
        $this->assertSafeUrl($data['post_url'] ?? null, 'URL Konten');

        return DB::transaction(function () use ($user, $data, $request) {
            $post = HumasSocialPost::create([
                'school_id' => $user->school_id,
                'platform' => $data['platform'] ?? 'instagram',
                'title' => trim($data['title']),
                'caption' => $data['caption'] ?? null,
                'post_url' => $data['post_url'] ?? null,
                'scheduled_date' => $data['scheduled_date'],
                'status' => $data['status'] ?? 'terjadwal',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'humas.social_post.created', 'HumasSocialPost', $post->id, null, $post->toArray(), $request);

            return $post;
        });
    }

    public function updateSocialPost(User $user, string $id, array $data, Request $request): HumasSocialPost
    {
        $post = HumasSocialPost::findOrFail($id);
        $this->assertSameSchool($user, $post->school_id);

        if (array_key_exists('post_url', $data)) {
            $this->assertSafeUrl($data['post_url'], 'URL Konten');
        }

        $old = $post->toArray();
        $post->update([
            'platform' => $data['platform'] ?? $post->platform,
            'title' => isset($data['title']) ? trim($data['title']) : $post->title,
            'caption' => array_key_exists('caption', $data) ? $data['caption'] : $post->caption,
            'post_url' => array_key_exists('post_url', $data) ? $data['post_url'] : $post->post_url,
            'scheduled_date' => $data['scheduled_date'] ?? $post->scheduled_date,
            'status' => $data['status'] ?? $post->status,
        ]);

        $fresh = $post->fresh();
        $this->logAudit($user, 'humas.social_post.updated', 'HumasSocialPost', $post->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteSocialPost(User $user, string $id, Request $request): void
    {
        $post = HumasSocialPost::findOrFail($id);
        $this->assertSameSchool($user, $post->school_id);

        $old = $post->toArray();
        $post->delete();
        $this->logAudit($user, 'humas.social_post.deleted', 'HumasSocialPost', $id, $old, null, $request);
    }

    public function listActivityDocs(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return HumasActivityDoc::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(activity_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(category) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(location, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('activity_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createActivityDoc(User $user, array $data, Request $request): HumasActivityDoc
    {
        $this->assertSafeUrl($data['media_url'] ?? null, 'URL Dokumentasi');

        return DB::transaction(function () use ($user, $data, $request) {
            $doc = HumasActivityDoc::create([
                'school_id' => $user->school_id,
                'activity_name' => trim($data['activity_name']),
                'category' => $data['category'] ?? 'kegiatan_sekolah',
                'activity_date' => $data['activity_date'],
                'location' => $data['location'] ?? null,
                'summary' => $data['summary'] ?? null,
                'media_url' => $data['media_url'] ?? null,
                'status' => $data['status'] ?? 'dipublikasikan',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'humas.activity_doc.created', 'HumasActivityDoc', $doc->id, null, $doc->toArray(), $request);

            return $doc;
        });
    }

    public function updateActivityDoc(User $user, string $id, array $data, Request $request): HumasActivityDoc
    {
        $doc = HumasActivityDoc::findOrFail($id);
        $this->assertSameSchool($user, $doc->school_id);

        if (array_key_exists('media_url', $data)) {
            $this->assertSafeUrl($data['media_url'], 'URL Dokumentasi');
        }

        $old = $doc->toArray();
        $doc->update([
            'activity_name' => isset($data['activity_name']) ? trim($data['activity_name']) : $doc->activity_name,
            'category' => $data['category'] ?? $doc->category,
            'activity_date' => $data['activity_date'] ?? $doc->activity_date,
            'location' => array_key_exists('location', $data) ? $data['location'] : $doc->location,
            'summary' => array_key_exists('summary', $data) ? $data['summary'] : $doc->summary,
            'media_url' => array_key_exists('media_url', $data) ? $data['media_url'] : $doc->media_url,
            'status' => $data['status'] ?? $doc->status,
        ]);

        $fresh = $doc->fresh();
        $this->logAudit($user, 'humas.activity_doc.updated', 'HumasActivityDoc', $doc->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteActivityDoc(User $user, string $id, Request $request): void
    {
        $doc = HumasActivityDoc::findOrFail($id);
        $this->assertSameSchool($user, $doc->school_id);

        $old = $doc->toArray();
        $doc->delete();
        $this->logAudit($user, 'humas.activity_doc.deleted', 'HumasActivityDoc', $id, $old, null, $request);
    }

    public function listParentBroadcasts(User $user, ?string $search = null, ?string $channel = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return HumasParentBroadcast::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($channel, fn ($q, string $ch) => $q->where('channel', $ch))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(title) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(target_audience) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(message_body) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('sent_date')
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createParentBroadcast(User $user, array $data, Request $request): HumasParentBroadcast
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $status = $data['status'] ?? 'terkirim';
            $channel = $data['channel'] ?? 'portal_wali';

            $broadcast = HumasParentBroadcast::create([
                'school_id' => $user->school_id,
                'title' => trim($data['title']),
                'channel' => $channel,
                'target_audience' => $data['target_audience'] ?? 'Semua Orang Tua',
                'message_body' => $data['message_body'],
                'sent_date' => $data['sent_date'],
                'status' => $status,
                'created_by' => $user->id,
            ]);

            $recipientCount = 0;
            if ($status === 'terkirim' && $channel === 'portal_wali') {
                $recipientCount = $this->dispatchGuardianPortalNotifications($user->school_id, $broadcast);
            }

            $broadcast->setAttribute('dispatched_recipients_count', $recipientCount);
            $this->logAudit($user, 'humas.parent_broadcast.created', 'HumasParentBroadcast', $broadcast->id, null, $broadcast->toArray(), $request);

            return $broadcast;
        });
    }

    public function updateParentBroadcast(User $user, string $id, array $data, Request $request): HumasParentBroadcast
    {
        return DB::transaction(function () use ($user, $id, $data, $request) {
            $broadcast = HumasParentBroadcast::findOrFail($id);
            $this->assertSameSchool($user, $broadcast->school_id);

            $oldStatus = $broadcast->status;
            $old = $broadcast->toArray();

            $broadcast->update([
                'title' => isset($data['title']) ? trim($data['title']) : $broadcast->title,
                'channel' => $data['channel'] ?? $broadcast->channel,
                'target_audience' => $data['target_audience'] ?? $broadcast->target_audience,
                'message_body' => $data['message_body'] ?? $broadcast->message_body,
                'sent_date' => $data['sent_date'] ?? $broadcast->sent_date,
                'status' => $data['status'] ?? $broadcast->status,
            ]);

            $fresh = $broadcast->fresh();
            if ($oldStatus !== 'terkirim' && $fresh?->status === 'terkirim' && $fresh->channel === 'portal_wali') {
                $count = $this->dispatchGuardianPortalNotifications($fresh->school_id, $fresh);
                $fresh->setAttribute('dispatched_recipients_count', $count);
            }

            $this->logAudit($user, 'humas.parent_broadcast.updated', 'HumasParentBroadcast', $broadcast->id, $old, $fresh?->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteParentBroadcast(User $user, string $id, Request $request): void
    {
        $broadcast = HumasParentBroadcast::findOrFail($id);
        $this->assertSameSchool($user, $broadcast->school_id);

        $old = $broadcast->toArray();
        $broadcast->delete();
        $this->logAudit($user, 'humas.parent_broadcast.deleted', 'HumasParentBroadcast', $id, $old, null, $request);
    }

    public function listPartnerships(User $user, ?string $search = null, ?string $status = null, bool $expiringSoon = false)
    {
        $schoolId = $this->schoolScope($user);
        $today = Carbon::today()->toDateString();
        $soonThreshold = Carbon::today()->addDays(60)->toDateString();

        return Partnership::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($expiringSoon, function ($q) use ($today, $soonThreshold) {
                $q->where('status', 'active')
                    ->whereNotNull('valid_until')
                    ->whereDate('valid_until', '>=', $today)
                    ->whereDate('valid_until', '<=', $soonThreshold);
            })
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(partner_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(mou_number, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(contact_person, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createPartnership(User $user, array $data, Request $request): Partnership
    {
        $validFrom = $data['valid_from'] ?? now()->toDateString();
        $validUntil = $data['valid_until'] ?? Carbon::parse($validFrom)->addYear()->toDateString();
        if (Carbon::parse($validUntil)->lt(Carbon::parse($validFrom))) {
            throw new HttpException(422, 'Tanggal berakhir MoU tidak boleh lebih awal dari tanggal mulai.');
        }

        return DB::transaction(function () use ($user, $data, $validFrom, $validUntil, $request) {
            $partner = Partnership::create([
                'school_id' => $user->school_id,
                'partner_name' => trim($data['partner_name']),
                'mou_number' => $data['mou_number'] ?? null,
                'partner_type' => $data['partner_type'] ?? 'industri',
                'contact_person' => $data['contact_person'] ?? null,
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'] ?? null,
                'scope' => $data['scope'] ?? 'Kerja Sama Sekolah',
                'valid_from' => $validFrom,
                'valid_until' => $validUntil,
                'status' => $data['status'] ?? 'active',
                'notes' => $data['notes'] ?? null,
            ]);

            $this->logAudit($user, 'humas.partnership.created', 'Partnership', $partner->id, null, $partner->toArray(), $request);

            return $partner;
        });
    }

    public function updatePartnership(User $user, string $id, array $data, Request $request): Partnership
    {
        $partner = Partnership::findOrFail($id);
        $this->assertSameSchool($user, $partner->school_id);

        $validFrom = $data['valid_from'] ?? ($partner->valid_from?->format('Y-m-d') ?? now()->toDateString());
        $validUntil = $data['valid_until'] ?? ($partner->valid_until?->format('Y-m-d') ?? $validFrom);
        if (Carbon::parse($validUntil)->lt(Carbon::parse($validFrom))) {
            throw new HttpException(422, 'Tanggal berakhir MoU tidak boleh lebih awal dari tanggal mulai.');
        }

        $old = $partner->toArray();
        $partner->update([
            'partner_name' => isset($data['partner_name']) ? trim($data['partner_name']) : $partner->partner_name,
            'mou_number' => array_key_exists('mou_number', $data) ? $data['mou_number'] : $partner->mou_number,
            'partner_type' => $data['partner_type'] ?? $partner->partner_type,
            'contact_person' => array_key_exists('contact_person', $data) ? $data['contact_person'] : $partner->contact_person,
            'phone' => array_key_exists('phone', $data) ? $data['phone'] : $partner->phone,
            'email' => array_key_exists('email', $data) ? $data['email'] : $partner->email,
            'scope' => array_key_exists('scope', $data) ? $data['scope'] : $partner->scope,
            'valid_from' => $validFrom,
            'valid_until' => $validUntil,
            'status' => $data['status'] ?? $partner->status,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $partner->notes,
        ]);

        $fresh = $partner->fresh();
        $this->logAudit($user, 'humas.partnership.updated', 'Partnership', $partner->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deletePartnership(User $user, string $id, Request $request): void
    {
        $partner = Partnership::findOrFail($id);
        $this->assertSameSchool($user, $partner->school_id);

        $old = $partner->toArray();
        $partner->delete();
        $this->logAudit($user, 'humas.partnership.deleted', 'Partnership', $id, $old, null, $request);
    }

    private function dispatchGuardianPortalNotifications(?string $schoolId, HumasParentBroadcast $broadcast): int
    {
        $guardianUserIds = User::query()
            ->whereHas('guardian', fn ($gq) => $gq->when($schoolId, fn ($q) => $q->where('school_id', $schoolId)))
            ->where('status', 'active')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->pluck('id');

        if ($guardianUserIds->isEmpty()) {
            return 0;
        }

        $now = now();
        $rows = [];
        foreach ($guardianUserIds as $uid) {
            $rows[] = [
                'id' => (string) Str::uuid(),
                'user_id' => $uid,
                'notif_type' => 'humas_broadcast',
                'title' => $broadcast->title,
                'body' => $broadcast->message_body,
                'data' => json_encode([
                    'broadcast_id' => $broadcast->id,
                    'target_audience' => $broadcast->target_audience,
                    'sent_date' => $broadcast->sent_date?->format('Y-m-d'),
                ]),
                'read_at' => null,
                'created_at' => $now,
            ];
        }

        foreach (array_chunk($rows, 200) as $chunk) {
            Notification::insert($chunk);
        }

        return count($rows);
    }

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'school_id' => $user->school_id,
                'actor_id' => $user->id,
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
