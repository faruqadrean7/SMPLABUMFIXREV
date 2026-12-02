<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Jadwal PPDB global (satu jadwal per sekolah/tenant).
 *
 * Disimpan di site_settings dengan key `ppdb.schedule` supaya bisa dibaca
 * publik tanpa tabel tambahan. Jadwal ini yang tampil di landing page PPDB,
 * dashboard calon siswa, dan digunakan admin sebagai acuan operasional
 * (pendaftaran, ujian, wawancara, pengumuman, daftar ulang).
 */
class PPDBScheduleService
{
    public const SETTING_KEY = 'ppdb.schedule';

    /**
     * Struktur default. Semua nilai string supaya form bisa langsung di-bind
     * dan tidak ada konversi tanggal yang tidak diharapkan.
     */
    public const DEFAULT_SCHEDULE = [
        'academic_year' => '',
        'registration_start' => '',
        'registration_end' => '',
        'exam_date' => '',
        'exam_time' => '',
        'exam_location' => '',
        'interview_date' => '',
        'interview_time' => '',
        'interview_location' => '',
        'announcement_date' => '',
        're_registration_start' => '',
        're_registration_end' => '',
        'registration_fee_note' => '',
        'notes' => '',
        'is_published' => false,
    ];

    public function get(): array
    {
        $setting = SiteSetting::where('setting_key', self::SETTING_KEY)->first();
        $stored = is_array($setting?->setting_value) ? $setting->setting_value : [];

        $merged = array_merge(self::DEFAULT_SCHEDULE, array_intersect_key($stored, self::DEFAULT_SCHEDULE));
        $merged['is_published'] = (bool) ($stored['is_published'] ?? false);
        $merged['has_schedule'] = $this->hasAnyDate($merged);

        return $merged;
    }

    public function update(array $data, ?User $actor, Request $request): array
    {
        $setting = SiteSetting::where('setting_key', self::SETTING_KEY)->first();
        $old = is_array($setting?->setting_value) ? $setting->setting_value : [];

        $payload = array_merge(self::DEFAULT_SCHEDULE, array_intersect_key($data, self::DEFAULT_SCHEDULE));
        $payload['is_published'] = (bool) ($data['is_published'] ?? false);

        // Normalisasi tanggal agar JSON selalu konsisten (Y-m-d) atau kosong.
        foreach ([
            'registration_start', 'registration_end', 'exam_date',
            'interview_date', 'announcement_date',
            're_registration_start', 're_registration_end',
        ] as $dateField) {
            $value = trim((string) ($payload[$dateField] ?? ''));
            $payload[$dateField] = $value === '' ? '' : substr($value, 0, 10);
        }

        foreach (['exam_time', 'interview_time'] as $timeField) {
            $value = trim((string) ($payload[$timeField] ?? ''));
            $payload[$timeField] = $value === '' ? '' : substr($value, 0, 5);
        }

        SiteSetting::updateOrCreate(
            ['setting_key' => self::SETTING_KEY],
            [
                'setting_value' => $payload,
                'school_id' => $setting?->school_id ?? $actor?->school_id,
            ]
        );

        try {
            AuditLog::create([
                'actor_id' => $actor?->id,
                'action' => 'ppdb_schedule.updated',
                'entity' => 'ppdb_schedule',
                'entity_id' => null,
                'old_value' => $old,
                'new_value' => $payload,
                'ip' => $request->ip(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }

        $payload['has_schedule'] = $this->hasAnyDate($payload);

        return $payload;
    }

    protected function hasAnyDate(array $schedule): bool
    {
        foreach (['registration_start', 'registration_end', 'exam_date', 'interview_date', 'announcement_date', 're_registration_start', 're_registration_end'] as $key) {
            if (! empty($schedule[$key])) {
                return true;
            }
        }

        return false;
    }
}
