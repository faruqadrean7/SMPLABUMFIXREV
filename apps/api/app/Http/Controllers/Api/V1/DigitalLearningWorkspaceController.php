<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\DigitalLearning\DigitalLearningWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DigitalLearningWorkspaceController extends Controller
{
    public function __construct(private readonly DigitalLearningWorkspaceService $service) {}

    public function indexVideos(Request $request): JsonResponse
    {
        return response()->json($this->service->listVideos($request->user()));
    }

    public function storeVideo(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'subject_name' => ['nullable', 'string', 'max:120'],
            'grade_level' => ['nullable', 'string', 'max:30'],
            'video_url' => ['required', 'string', 'max:500'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
            'description' => ['nullable', 'string', 'max:3000'],
            'status' => ['nullable', 'in:draf,dipublikasikan'],
        ]);

        return response()->json([
            'message' => 'Video pembelajaran berhasil disimpan.',
            'data' => $this->service->createVideo($request->user(), $validated, $request),
        ], 201);
    }

    public function portalSummary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getPortalSummary($request->user())]);
    }

    public function indexDiscussions(Request $request): JsonResponse
    {
        return response()->json($this->service->listDiscussions($request->user()));
    }

    public function storeDiscussion(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'topic' => ['required', 'string', 'max:200'],
            'subject_name' => ['nullable', 'string', 'max:120'],
            'audience_role' => ['nullable', 'in:semua,siswa,orang_tua,guru'],
            'message_body' => ['required', 'string', 'max:5000'],
            'status' => ['nullable', 'in:aktif,ditutup'],
        ]);

        return response()->json([
            'message' => 'Topik diskusi portal pembelajaran berhasil diterbitkan.',
            'data' => $this->service->createDiscussion($request->user(), $validated, $request),
        ], 201);
    }
}
