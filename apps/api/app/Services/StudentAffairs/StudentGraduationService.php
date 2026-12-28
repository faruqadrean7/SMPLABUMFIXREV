<?php

namespace App\Services\StudentAffairs;

use App\Models\Alumni;
use App\Models\ClassStudent;
use App\Models\Student;
use App\Models\StudentStatusHistory;
use App\Models\User;
use Illuminate\Support\Carbon;

class StudentGraduationService
{
    public const DEFAULT_ALUMNI_STATUS = Alumni::DEFAULT_CURRENT_STATUS;

    /**
     * Satukan aturan kelulusan untuk jalur massal (PromotionService) dan individual (KesiswaanService).
     * Tidak mengasumsikan tujuan lulusan (default: 'lainnya') dan tidak menimpa data alumni yang sudah tercatat.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function graduate(Student $student, string $effectiveDate, array $attributes = []): Alumni
    {
        $gradYear = isset($attributes['graduation_year'])
            ? (int) $attributes['graduation_year']
            : Carbon::parse($effectiveDate)->year;

        $studentUpdates = [
            'status' => 'lulus',
            'graduated_at' => $effectiveDate,
            'graduation_year' => $gradYear,
        ];

        if (! empty($attributes['next_institution'])) {
            $studentUpdates['graduation_destination'] = $attributes['next_institution'];
        }

        if (! empty($attributes['ijazah_number'])) {
            $studentUpdates['ijazah_number'] = $attributes['ijazah_number'];
        }

        $previousStatus = $student->status;
        $student->update($studentUpdates);

        ClassStudent::where('student_id', $student->id)
            ->whereNull('left_at')
            ->update(['left_at' => $effectiveDate]);

        if ($student->user_id && ($attributes['deactivate_user'] ?? true)) {
            User::where('id', $student->user_id)->update(['status' => 'inactive']);
        }

        $historyReason = ! empty($attributes['reason'])
            ? (string) $attributes['reason']
            : 'Kelulusan tahun '.$gradYear;

        $alreadyRecordedSameDay = $previousStatus === 'lulus'
            && StudentStatusHistory::where('student_id', $student->id)
                ->where('status', 'lulus')
                ->whereDate('effective_date', $effectiveDate)
                ->exists();

        if (! $alreadyRecordedSameDay) {
            StudentStatusHistory::create([
                'student_id' => $student->id,
                'status' => 'lulus',
                'reason' => $historyReason,
                'effective_date' => $effectiveDate,
            ]);
        }

        $existingAlumni = Alumni::where('student_id', $student->id)->first();

        if ($existingAlumni) {
            $alumniUpdates = [];

            if (isset($attributes['graduation_year'])) {
                $alumniUpdates['graduation_year'] = $gradYear;
            }
            if (! empty($attributes['current_status'])) {
                $alumniUpdates['current_status'] = $attributes['current_status'];
            }
            if (! empty($attributes['next_institution'])) {
                $alumniUpdates['next_institution'] = $attributes['next_institution'];
            }
            if (! empty($attributes['study_program'])) {
                $alumniUpdates['study_program'] = $attributes['study_program'];
            }
            if ($existingAlumni->phone === null && ($student->whatsapp_number ?? $student->phone)) {
                $alumniUpdates['phone'] = $student->whatsapp_number ?? $student->phone;
            }
            if ($existingAlumni->address === null && $student->address) {
                $alumniUpdates['address'] = $student->address;
            }

            if ($alumniUpdates !== []) {
                $existingAlumni->update($alumniUpdates);
            }

            return $existingAlumni->fresh();
        }

        return Alumni::create([
            'student_id' => $student->id,
            'graduation_year' => $gradYear,
            'current_status' => ! empty($attributes['current_status'])
                ? $attributes['current_status']
                : self::DEFAULT_ALUMNI_STATUS,
            'next_institution' => $attributes['next_institution'] ?? null,
            'study_program' => $attributes['study_program'] ?? null,
            'phone' => $student->whatsapp_number ?? $student->phone,
            'address' => $student->address,
            'is_public' => false,
        ]);
    }
}
