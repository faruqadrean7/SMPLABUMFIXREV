<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AcademicCalendarEvent;
use App\Models\SchoolEvent;
use App\Models\TuAgenda;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UnifiedCalendarController extends Controller
{
    use ApiResponse;

    /**
     * EXT-03: Tampilan kalender gabungan (read-only) dengan referensi sumber.
     * Perubahan tetap dilakukan pada modul sumber masing-masing.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'category' => ['nullable', 'string', 'max:50'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        $user = $request->user();
        $schoolId = $user && ! $user->hasRole('super_admin') ? $user->school_id : null;
        $rangeStart = ! empty($validated['start_date'])
            ? Carbon::parse($validated['start_date'])->startOfDay()
            : now()->startOfDay();
        $rangeEnd = ! empty($validated['end_date'])
            ? Carbon::parse($validated['end_date'])->endOfDay()
            : null;
        $rangeStartDate = $rangeStart->toDateString();
        $rangeEndDate = $rangeEnd?->toDateString();
        $category = ! empty($validated['category']) ? mb_strtolower(trim($validated['category'])) : null;
        $limit = (int) ($validated['limit'] ?? 100);

        $items = collect();

        $academicCal = AcademicCalendarEvent::query()
            ->when($schoolId, fn ($q) => $q->where(fn ($s) => $s->where('school_id', $schoolId)->orWhereNull('school_id')))
            ->where(function ($q) use ($rangeStartDate) {
                $q->whereDate('end_date', '>=', $rangeStartDate)
                    ->orWhere(fn ($s) => $s->whereNull('end_date')->whereDate('start_date', '>=', $rangeStartDate));
            })
            ->when($rangeEndDate, fn ($q) => $q->whereDate('start_date', '<=', $rangeEndDate))
            ->when($category, fn ($q) => $q->whereRaw('LOWER(category) = ?', [$category]))
            ->orderBy('start_date')
            ->limit($limit)
            ->get();

        foreach ($academicCal as $ev) {
            $items->push([
                'source_type' => 'academic_calendar',
                'source_id' => $ev->id,
                'title' => $ev->title,
                'category' => $ev->category ?: 'kegiatan',
                'start_date' => $ev->start_date?->toDateString(),
                'end_date' => $ev->end_date?->toDateString() ?? $ev->start_date?->toDateString(),
                'status' => 'terjadwal',
                'location' => null,
            ]);
        }

        $schoolEvents = SchoolEvent::query()
            ->when($schoolId, fn ($q) => $q->where(fn ($s) => $s->where('school_id', $schoolId)->orWhereNull('school_id')))
            ->where(function ($q) use ($rangeStart) {
                $q->where('end_at', '>=', $rangeStart)
                    ->orWhere(fn ($s) => $s->whereNull('end_at')->where('start_at', '>=', $rangeStart));
            })
            ->when($rangeEnd, fn ($q) => $q->where('start_at', '<=', $rangeEnd))
            ->when($category, fn ($q) => $q->whereRaw('LOWER(category) = ?', [$category]))
            ->orderBy('start_at')
            ->limit($limit)
            ->get();

        foreach ($schoolEvents as $se) {
            $items->push([
                'source_type' => 'school_event',
                'source_id' => $se->id,
                'title' => $se->title,
                'category' => $se->category ?: 'kegiatan',
                'start_date' => $se->start_at?->toDateString(),
                'end_date' => $se->end_at?->toDateString() ?? $se->start_at?->toDateString(),
                'status' => 'terjadwal',
                'location' => null,
            ]);
        }

        $tuAgendas = TuAgenda::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->whereDate('event_date', '>=', $rangeStartDate)
            ->when($rangeEndDate, fn ($q) => $q->whereDate('event_date', '<=', $rangeEndDate))
            ->when($category, fn ($q) => $q->whereRaw('LOWER(category) = ?', [$category]))
            ->orderBy('event_date')
            ->limit($limit)
            ->get();

        foreach ($tuAgendas as $agenda) {
            $items->push([
                'source_type' => 'tu_agenda',
                'source_id' => $agenda->id,
                'title' => $agenda->title,
                'category' => $agenda->category ?: 'kegiatan',
                'start_date' => $agenda->event_date?->toDateString(),
                'end_date' => $agenda->event_date?->toDateString(),
                'status' => $agenda->status ?: 'terjadwal',
                'location' => $agenda->location,
            ]);
        }

        $sorted = $items
            ->sortBy('start_date')
            ->take($limit)
            ->values()
            ->all();

        return $this->successResponse($sorted);
    }
}
