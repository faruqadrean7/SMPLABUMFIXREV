<?php

namespace Tests\Feature\Api;

use Tests\TestCase;

class DeprecatedRouteTest extends TestCase
{
    public function test_deprecation_middleware_is_registered_and_can_be_loaded(): void
    {
        $this->assertSame(
            \App\Http\Middleware\DeprecatedRoute::class,
            app('router')->getMiddleware()['deprecated.route']
        );
    }
}
