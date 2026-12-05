<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PublicRelations\HumasWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HumasWorkspaceController extends Controller
{
    public function __construct(private readonly HumasWorkspaceService $service) {}

    public function indexSocialPosts(Request $request): JsonResponse
    {
        return response()->json($this->service->listSocialPosts($request->user()));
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

    public function indexActivityDocs(Request $request): JsonResponse
    {
        return response()->json($this->service->listActivityDocs($request->user()));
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

    public function indexParentBroadcasts(Request $request): JsonResponse
    {
        return response()->json($this->service->listParentBroadcasts($request->user()));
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

    public function indexPartnerships(Request $request): JsonResponse
    {
        return response()->json($this->service->listPartnerships($request->user()));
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
}
