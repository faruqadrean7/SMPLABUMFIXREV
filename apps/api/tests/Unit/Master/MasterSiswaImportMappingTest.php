<?php

namespace Tests\Unit\Master;

use App\Console\Commands\ImportMasterSiswaSheetCommand;
use PHPUnit\Framework\TestCase;
use ReflectionMethod;

class MasterSiswaImportMappingTest extends TestCase
{
    public function test_be_mst_02_composes_only_valid_source_dates(): void
    {
        $command = new ImportMasterSiswaSheetCommand;

        self::assertSame('2026-07-10', $this->invoke($command, 'composeDate', ['10', '7', '2026']));
        self::assertNull($this->invoke($command, 'composeDate', ['-', '-', '-']));
        self::assertNull($this->invoke($command, 'composeDate', ['31', '2', '2026']));
    }

    public function test_be_mst_02_keeps_transport_duration_empty_when_source_is_empty(): void
    {
        $command = new ImportMasterSiswaSheetCommand;

        self::assertSame(95, $this->invoke($command, 'travelTimeMinutes', ['1', '35']));
        self::assertNull($this->invoke($command, 'travelTimeMinutes', ['', '']));
    }

    public function test_be_mst_02_does_not_turn_unknown_boolean_values_into_data(): void
    {
        $command = new ImportMasterSiswaSheetCommand;

        self::assertTrue($this->invoke($command, 'toNullableBoolean', ['Ya']));
        self::assertFalse($this->invoke($command, 'toNullableBoolean', ['Tidak']));
        self::assertNull($this->invoke($command, 'toNullableBoolean', ['Tidak tahu']));
    }

    private function invoke(object $object, string $method, array $arguments): mixed
    {
        $reflection = new ReflectionMethod($object, $method);

        return $reflection->invokeArgs($object, $arguments);
    }
}
