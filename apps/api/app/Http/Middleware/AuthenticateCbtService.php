<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateCbtService
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = trim((string) config('services.cbt.rust_service_token'));
        $provided = trim((string) $request->bearerToken());

        abort_if($expected === '' || $provided === '' || ! hash_equals($expected, $provided), 401, 'Kredensial layanan CBT tidak valid.');

        return $next($request);
    }
}
