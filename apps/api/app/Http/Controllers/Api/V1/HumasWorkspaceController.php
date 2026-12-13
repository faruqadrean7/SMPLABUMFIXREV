<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PublicRelations\HumasWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HumasWorkspaceController extends Controller
{
    public function __construct(private readonly HumasWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getSummary($request->user())]);
    }

    public function indexSocialPosts(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listSocialPosts(
                $request->user(),
                $request->query('search'),
                $request->query('platform'),
                $request->query('status')
            )
        );
    }

    public function storeSocialPost(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'platform' => ['nullable', 'in:instagram,youtube,tiktok,facebook,website'],
            'title' => ['required', 'string', 'max:200'],
            'caption' => ['nullable', 'string', 'max:5000'],
            'post_url' => ['nullable', 'string', 'max:500'],
            'scheduled_date' => ['required', 'date'],
            'status' => ['nullable', 'in:draf,terjadwal,dipublikasikan'],
        ]);

        return response()->json([
            'message' => 'Konten media sosial berhasil disimpan.',
            'data' => $this->service->createSocialPost($request->user(), $validated, $request),
        ], 201);
    }

    public function updateSocialPost(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'platform' => ['sometimes', 'in:instagram,youtube,tiktok,facebook,website'],
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'caption' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'post_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'scheduled_date' => ['sometimes', 'date'],
            'status' => ['sometimes', 'in:draf,terjadwal,dipublikasikan'],
        ]);

        return response()->json([
            'message' => 'Konten media sosial berhasil diperbarui.',
            'data' => $this->service->updateSocialPost($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroySocialPost(Request $request, string $id): JsonResponse
    {
        $this->service->deleteSocialPost($request->user(), $id, $request);

        return response()->json([
            'message' => 'Konten media sosial berhasil dihapus.',
        ]);
    }

    public function indexActivityDocs(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listActivityDocs(
                $request->user(),
                $request->query('search'),
                $request->query('status')
            )
        );
    }

    public function storeActivityDoc(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'activity_name' => ['required', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:80'],
            'activity_date' => ['required', 'date'],
            'location' => ['nullable', 'string', 'max:180'],
            'summary' => ['nullable', 'string', 'max:5000'],
            'media_url' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:arsip,dipublikasikan'],
        ]);

        return response()->json([
            'message' => 'Dokumentasi kegiatan berhasil disimpan.',
            'data' => $this->service->createActivityDoc($request->user(), $validated, $request),
        ], 201);
    }

    public function updateActivityDoc(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'activity_name' => ['sometimes', 'required', 'string', 'max:200'],
            'category' => ['sometimes', 'string', 'max:80'],
            'activity_date' => ['sometimes', 'date'],
            'location' => ['sometimes', 'nullable', 'string', 'max:180'],
            'summary' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'media_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:arsip,dipublikasikan'],
        ]);

        return response()->json([
            'message' => 'Dokumentasi kegiatan berhasil diperbarui.',
            'data' => $this->service->updateActivityDoc($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyActivityDoc(Request $request, string $id): JsonResponse
    {
        $this->service->deleteActivityDoc($request->user(), $id, $request);

        return response()->json([
            'message' => 'Dokumentasi kegiatan berhasil dihapus.',
        ]);
    }

    public function indexParentBroadcasts(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listParentBroadcasts(
                $request->user(),
                $request->query('search'),
                $request->query('channel'),
                $request->query('status')
            )
        );
    }

    public function storeParentBroadcast(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'channel' => ['nullable', 'in:portal_wali,whatsapp,surat_edaran'],
            'target_audience' => ['nullable', 'string', 'max:100'],
            'message_body' => ['required', 'string', 'max:5000'],
            'sent_date' => ['required', 'date'],
            'status' => ['nullable', 'in:draf,terkirim'],
        ]);

        return response()->json([
            'message' => 'Siaran komunikasi orang tua berhasil disimpan.',
            'data' => $this->service->createParentBroadcast($request->user(), $validated, $request),
        ], 201);
    }

    public function updateParentBroadcast(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'channel' => ['sometimes', 'in:portal_wali,whatsapp,surat_edaran'],
            'target_audience' => ['sometimes', 'string', 'max:100'],
            'message_body' => ['sometimes', 'required', 'string', 'max:5000'],
            'sent_date' => ['sometimes', 'date'],
            'status' => ['sometimes', 'in:draf,terkirim'],
        ]);

        return response()->json([
            'message' => 'Siaran komunikasi orang tua berhasil diperbarui.',
            'data' => $this->service->updateParentBroadcast($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyParentBroadcast(Request $request, string $id): JsonResponse
    {
        $this->service->deleteParentBroadcast($request->user(), $id, $request);

        return response()->json([
            'message' => 'Siaran komunikasi orang tua berhasil dihapus.',
        ]);
    }

    public function indexPartnerships(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listPartnerships(
                $request->user(),
                $request->query('search'),
                $request->query('status'),
                (bool) $request->boolean('expiring_soon')
            )
        );
    }

    public function storePartnership(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'partner_name' => ['required', 'string', 'max:200'],
            'mou_number' => ['nullable', 'string', 'max:100'],
            'partner_type' => ['nullable', 'string', 'max:60'],
            'contact_person' => ['nullable', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'scope' => ['nullable', 'string', 'max:500'],
            'valid_from' => ['nullable', 'date'],
            'valid_until' => ['nullable', 'date'],
            'status' => ['nullable', 'in:active,expired,terminated'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Data mitra & kerja sama berhasil disimpan.',
            'data' => $this->service->createPartnership($request->user(), $validated, $request),
        ], 201);
    }

    public function updatePartnership(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'partner_name' => ['sometimes', 'required', 'string', 'max:200'],
            'mou_number' => ['sometimes', 'nullable', 'string', 'max:100'],
            'partner_type' => ['sometimes', 'string', 'max:60'],
            'contact_person' => ['sometimes', 'nullable', 'string', 'max:150'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'email' => ['sometimes', 'nullable', 'email', 'max:150'],
            'scope' => ['sometimes', 'nullable', 'string', 'max:500'],
            'valid_from' => ['sometimes', 'date'],
            'valid_until' => ['sometimes', 'date'],
            'status' => ['sometimes', 'in:active,expired,terminated'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Data mitra & kerja sama berhasil diperbarui.',
            'data' => $this->service->updatePartnership($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyPartnership(Request $request, string $id): JsonResponse
    {
        $this->service->deletePartnership($request->user(), $id, $request);

        return response()->json([
            'message' => 'Data mitra & kerja sama berhasil dihapus.',
        ]);
    }
}
