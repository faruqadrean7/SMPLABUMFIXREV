<?php

namespace App\Services\Integration;

use App\Models\LibraryMember;
use App\Models\Student;
use App\Models\UksHealthProfile;
use App\Models\User;

class StudentLifecycleSyncService
{
    /**
     * Sinkronisasi non-destruktif setelah siswa resmi aktif/enrolled dari SPMB/Buku Induk.
     * Tidak mengubah kolom apa pun pada tabel students.
     */
    public function syncAfterStudentEnrolled(Student $student, ?User $actor = null): array
    {
        $uksProfile = UksHealthProfile::firstOrCreate(
            ['student_id' => $student->id],
            [
                'school_id' => $student->school_id,
                'blood_type' => $student->blood_type,
                'height_cm' => $student->height_cm,
                'weight_kg' => $student->weight_kg,
                'medical_history_enc' => $student->medical_history,
                'emergency_contact' => $student->whatsapp_number ?: $student->phone,
                'created_by' => $actor?->id,
            ]
        );

        $memberNo = 'LIB-'.($student->nis ?: substr((string) $student->id, 0, 8));
        $libraryMember = LibraryMember::firstOrCreate(
            ['student_id' => $student->id],
            [
                'school_id' => $student->school_id,
                'member_no' => $memberNo,
                'full_name' => $student->full_name,
                'member_type' => 'siswa',
                'status' => 'aktif',
                'created_by' => $actor?->id,
            ]
        );

        return [
            'student_id' => $student->id,
            'uks_health_profile_id' => $uksProfile->id,
            'library_member_id' => $libraryMember->id,
        ];
    }
}
