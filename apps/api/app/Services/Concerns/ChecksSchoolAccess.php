<?php

namespace App\Services\Concerns;

use App\Models\User;
use Symfony\Component\HttpKernel\Exception\HttpException;

trait ChecksSchoolAccess
{
    private function schoolScope(?User $actor): ?string
    {
        if (! $actor) {
            throw new HttpException(401, 'Silakan masuk kembali.');
        }
        if ($actor->hasRole('super_admin')) {
            return null;
        }
        if (! $actor->school_id) {
            throw new HttpException(403, 'Akun belum terhubung dengan sekolah.');
        }

        return $actor->school_id;
    }

    private function checkSchoolAccess(?User $actor, ?string $schoolId): void
    {
        $scope = $this->schoolScope($actor);
        if ($scope !== null && $scope !== $schoolId) {
            throw new HttpException(403, 'Data berada di luar sekolah penugasan Anda.');
        }
    }
}
