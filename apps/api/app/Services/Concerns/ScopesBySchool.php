<?php

namespace App\Services\Concerns;

use App\Models\User;
use Symfony\Component\HttpKernel\Exception\HttpException;

trait ScopesBySchool
{
    protected function schoolScope(User $user): ?string
    {
        if ($user->hasRole('super_admin')) {
            return null;
        }

        if (! $user->school_id) {
            throw new HttpException(403, 'Akun belum memiliki penugasan sekolah.');
        }

        return $user->school_id;
    }
}

