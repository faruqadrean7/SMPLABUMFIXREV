<?php

namespace App\Policies;

use App\Models\Student;
use App\Models\User;

class GuardianChildPolicy
{
    /**
     * Determine whether the user can access the child's data.
     */
    public function viewChild(User $user, string|Student $child): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        $guardian = $user->guardian;
        if (! $guardian) {
            return false;
        }

        if (! empty($guardian->school_id) && ! empty($user->school_id) && (string) $guardian->school_id !== (string) $user->school_id) {
            return false;
        }

        $childId = $child instanceof Student ? $child->id : $child;
        $student = $child instanceof Student ? $child : Student::with('user')->find($childId);
        if (! $student) {
            return false;
        }

        if (! empty($student->school_id) && (string) $student->school_id !== (string) $user->school_id) {
            return false;
        }

        if (! empty($student->user?->school_id) && (string) $student->user->school_id !== (string) $user->school_id) {
            return false;
        }

        return $guardian->students()
            ->where('students.id', $student->id)
            ->exists();
    }
}
