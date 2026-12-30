<?php

namespace Tests\Unit\Ppdb;

use App\Services\PPDBScheduleService;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class OperationalHoursEvaluationTest extends TestCase
{
    public function test_spmb_operational_hours_allow_weekday_and_saturday_window_and_block_night_or_sunday(): void
    {
        $service = new PPDBScheduleService;

        // Rabu 09:00 WIB -> buka
        $weekdayOpen = $service->evaluateOperationalHours([], Carbon::parse('2026-12-30 09:00:00', 'Asia/Jakarta'));
        $this->assertTrue($weekdayOpen['is_open']);

        // Rabu 15:31 WIB -> tutup
        $weekdayLate = $service->evaluateOperationalHours([], Carbon::parse('2026-12-30 15:31:00', 'Asia/Jakarta'));
        $this->assertFalse($weekdayLate['is_open']);

        // Rabu 06:59 WIB -> tutup
        $weekdayEarly = $service->evaluateOperationalHours([], Carbon::parse('2026-12-30 06:59:00', 'Asia/Jakarta'));
        $this->assertFalse($weekdayEarly['is_open']);

        // Sabtu 08:00 WIB -> buka
        $saturdayOpen = $service->evaluateOperationalHours([], Carbon::parse('2027-01-02 08:00:00', 'Asia/Jakarta'));
        $this->assertTrue($saturdayOpen['is_open']);

        // Sabtu 12:01 WIB -> tutup
        $saturdayClosed = $service->evaluateOperationalHours([], Carbon::parse('2027-01-02 12:01:00', 'Asia/Jakarta'));
        $this->assertFalse($saturdayClosed['is_open']);

        // Minggu 10:00 WIB -> tutup
        $sundayClosed = $service->evaluateOperationalHours([], Carbon::parse('2027-01-03 10:00:00', 'Asia/Jakarta'));
        $this->assertFalse($sundayClosed['is_open']);

        // Pembatasan dimatikan panitia -> selalu buka
        $disabled = $service->evaluateOperationalHours(
            ['operational_hours_enabled' => false],
            Carbon::parse('2027-01-03 23:00:00', 'Asia/Jakarta')
        );
        $this->assertTrue($disabled['is_open']);
        $this->assertFalse($disabled['enabled']);
    }
}
