<?php

namespace Tests\Unit\Ppdb;

use App\Services\PPDBInitialFlowService;
use ReflectionMethod;
use Tests\TestCase;

class PPDBDataPreservationTest extends TestCase
{
    public function test_be_ppdb_09_partial_registration_data_keeps_previous_values(): void
    {
        $service = new PPDBInitialFlowService();
        $method = new ReflectionMethod($service, 'mergeNonDestructive');
        $method->setAccessible(true);

        $merged = $method->invoke($service, [
            'full_name' => 'Nama Siswa',
            'city' => 'Malang',
            'child_order' => 2,
            'domicile_same_as_ktp' => true,
        ], [
            'full_name' => '',
            'city' => null,
            'child_order' => 0,
            'domicile_same_as_ktp' => false,
        ]);

        $this->assertSame('Nama Siswa', $merged['full_name']);
        $this->assertSame('Malang', $merged['city']);
        $this->assertSame(0, $merged['child_order']);
        $this->assertFalse($merged['domicile_same_as_ktp']);
    }

    public function test_be_ppdb_09_nested_parent_snapshot_is_merged_without_erasing_fields(): void
    {
        $service = new PPDBInitialFlowService();
        $method = new ReflectionMethod($service, 'mergeNonDestructive');
        $method->setAccessible(true);

        $merged = $method->invoke($service, [
            'name' => 'Orang Tua',
            'occupation' => 'Guru',
            'address' => ['city' => 'Malang', 'postal_code' => '65115'],
        ], [
            'occupation' => '',
            'address' => ['city' => 'Batu', 'postal_code' => null],
        ]);

        $this->assertSame('Orang Tua', $merged['name']);
        $this->assertSame('Guru', $merged['occupation']);
        $this->assertSame('Batu', $merged['address']['city']);
        $this->assertSame('65115', $merged['address']['postal_code']);
    }
}
