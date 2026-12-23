<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps compatibility aliases observable while clients migrate to the
 * canonical endpoint. It does not change the response body or authorization.
 */
class DeprecatedRoute
{
    public function handle(Request $request, Closure $next, string $sunset = '2027-06-30'): Response
    {
        $response = $next($request);
        $response->headers->set('Deprecation', 'true');
        $response->headers->set('Sunset', gmdate('D, d M Y H:i:s', strtotime($sunset)).' GMT');
        $response->headers->set('Link', '</api/v1/cbt>; rel="successor-version"');

        return $response;
    }
}
