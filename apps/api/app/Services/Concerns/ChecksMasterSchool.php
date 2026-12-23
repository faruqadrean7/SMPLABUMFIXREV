<?php

namespace App\Services\Concerns;

use App\Models\User;
use Symfony\Component\HttpKernel\Exception\HttpException;

trait ChecksMasterSchool
{
    use ChecksSchoolAccess;

    private function checkPortalAccount(User $account, ?string $schoolId, string $role): void
    {
        if ($account->school_id !== $schoolId || ! $account->hasRole($role)
            || $account->roles()->where('code', '!=', $role)->exists()) {
            throw new HttpException(403, 'Akun ini harus dikelola melalui manajemen pengguna.');
        }
    }
}
