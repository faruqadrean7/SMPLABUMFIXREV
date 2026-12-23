<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class CbtThrottle
{
    public function handle(Request $request, Closure $next, int $maxAttempts = 60, int $decaySeconds = 60)
    {
        $identity = $request->user()?->getAuthIdentifier()
            ?? $request->route('sessionId')
            ?? $request->route('id')
            ?? $request->ip();
        $key = 'cbt:'.$request->route()?->getName().':'.$identity;

        if (RateLimiter::tooManyAttempts($key, $maxAttempts)) {
            $retryAfter = RateLimiter::availableIn($key);

            return response()->json([
                'error' => [
                    'code' => 'CBT_RATE_LIMITED',
                    'message' => 'Terlalu banyak permintaan dari sesi CBT ini. Silakan tunggu sebentar.',
                    'retry_after' => $retryAfter,
                ],
            ], 429, ['Retry-After' => (string) $retryAfter]);
        }

        RateLimiter::hit($key, $decaySeconds);

        return $next($request);
    }
}
