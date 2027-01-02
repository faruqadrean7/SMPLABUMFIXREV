<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\AuditLog;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Jadwal & Timeline SPMB global (satu konfigurasi per sekolah/tenant).
 *
 * Disimpan di site_settings dengan key `ppdb.schedule` supaya bisa dibaca
 * publik tanpa tabel tambahan. Jadwal & kuota ini tampil di landing page SPMB,
 * dashboard calon siswa, dan digunakan admin sebagai acuan operasional
 * (pendaftaran, verifikasi berkas, ujian, wawancara, pengumuman, daftar ulang).
 */
class PPDBScheduleService
{
    public const SETTING_KEY = 'ppdb.schedule';

    /**
     * Struktur default. Nilai tanggal berupa string YYYY-MM-DD supaya form
     * dapat langsung di-bind tanpa konversi zona waktu yang keliru.
     */
    public const DEFAULT_SCHEDULE = [
        'academic_year' => '',
        'wave_name' => '',
        'registration_start' => '',
        'registration_end' => '',
        'verification_start' => '',
        'verification_end' => '',
        'exam_date' => '',
        'exam_time' => '',
        'exam_location' => '',
        'interview_date' => '',
        'interview_time' => '',
        'interview_location' => '',
        'announcement_date' => '',
        're_registration_start' => '',
        're_registration_end' => '',
        'total_quota' => null,
        'offline_filled_quota' => 0,
        'payment_bank_name' => 'Bank BNI',
        'payment_va_number' => '9888855521030001',
        'payment_account_name' => 'SMP LAB UM MALANG',
        'registration_fee_note' => '',
        'dpp_va_portal_url' => '',
        'dpp_fee_note' => '',
        'uniform_bank_name' => '',
        'uniform_account_number' => '',
        'uniform_account_name' => '',
        'uniform_fee_note' => '',
        // Pembayaran & ukuran seragam aktif secara default agar 2 kwitansi (DPP & Seragam) dapat terbit pada daftar ulang.
        'uniform_enabled' => true,
        'operational_hours_enabled' => true,
        'operational_weekday_start' => '07:00',
        'operational_weekday_end' => '15:30',
        'operational_saturday_enabled' => true,
        'operational_saturday_start' => '07:30',
        'operational_saturday_end' => '12:00',
        'notes' => '',
        'is_published' => false,
        'flow_title' => '',
        'flow_subtitle' => '',
        'flow_steps' => [],
        'track_cards' => [],
        'program_quotas' => [],
    ];

    public function get(): array
    {
        $setting = SiteSetting::where('setting_key', self::SETTING_KEY)->first();
        $stored = is_array($setting?->setting_value) ? $setting->setting_value : [];

        $merged = array_merge(self::DEFAULT_SCHEDULE, array_intersect_key($stored, self::DEFAULT_SCHEDULE));
        $merged['is_published'] = (bool) ($stored['is_published'] ?? false);
        $merged['total_quota'] = isset($stored['total_quota']) && $stored['total_quota'] !== '' && $stored['total_quota'] !== null
            ? max(0, (int) $stored['total_quota'])
            : null;
        $merged['offline_filled_quota'] = max(0, (int) ($stored['offline_filled_quota'] ?? 0));
        $merged['flow_steps'] = is_array($stored['flow_steps'] ?? null) ? array_values($stored['flow_steps']) : [];
        $merged['track_cards'] = is_array($stored['track_cards'] ?? null) ? array_values($stored['track_cards']) : [];
        $merged['program_quotas'] = $this->normalizeProgramQuotas($stored['program_quotas'] ?? []);
        $merged['operational_hours_enabled'] = array_key_exists('operational_hours_enabled', $stored)
            ? (bool) $stored['operational_hours_enabled']
            : true;
        $merged['operational_saturday_enabled'] = array_key_exists('operational_saturday_enabled', $stored)
            ? (bool) $stored['operational_saturday_enabled']
            : true;
        $merged['uniform_enabled'] = array_key_exists('uniform_enabled', $stored)
            ? (bool) $stored['uniform_enabled']
            : true;
        $merged['has_schedule'] = $this->hasAnyDate($merged);

        return $this->enrichWithQuotaAndStatus($merged);
    }

    public function update(array $data, ?User $actor, Request $request): array
    {
        $setting = SiteSetting::where('setting_key', self::SETTING_KEY)->first();
        $old = is_array($setting?->setting_value) ? $setting->setting_value : [];

        $payload = array_merge(self::DEFAULT_SCHEDULE, array_intersect_key($data, self::DEFAULT_SCHEDULE));
        $payload['is_published'] = (bool) ($data['is_published'] ?? false);
        $payload['wave_name'] = trim((string) ($payload['wave_name'] ?? ''));
        $payload['payment_bank_name'] = trim((string) ($payload['payment_bank_name'] ?? ''));
        $payload['payment_va_number'] = trim((string) ($payload['payment_va_number'] ?? ''));
        $payload['payment_account_name'] = trim((string) ($payload['payment_account_name'] ?? ''));
        $payload['dpp_va_portal_url'] = trim((string) ($payload['dpp_va_portal_url'] ?? ''));
        $payload['dpp_fee_note'] = trim((string) ($payload['dpp_fee_note'] ?? ''));
        $payload['uniform_bank_name'] = trim((string) ($payload['uniform_bank_name'] ?? ''));
        $payload['uniform_account_number'] = trim((string) ($payload['uniform_account_number'] ?? ''));
        $payload['uniform_account_name'] = trim((string) ($payload['uniform_account_name'] ?? ''));
        $payload['uniform_fee_note'] = trim((string) ($payload['uniform_fee_note'] ?? ''));
        $payload['uniform_enabled'] = array_key_exists('uniform_enabled', $data)
            ? (bool) $data['uniform_enabled']
            : (array_key_exists('uniform_enabled', $old) ? (bool) $old['uniform_enabled'] : true);
        $payload['operational_hours_enabled'] = array_key_exists('operational_hours_enabled', $data)
            ? (bool) $data['operational_hours_enabled']
            : (array_key_exists('operational_hours_enabled', $old) ? (bool) $old['operational_hours_enabled'] : true);
        $payload['operational_saturday_enabled'] = array_key_exists('operational_saturday_enabled', $data)
            ? (bool) $data['operational_saturday_enabled']
            : (array_key_exists('operational_saturday_enabled', $old) ? (bool) $old['operational_saturday_enabled'] : true);
        $payload['flow_title'] = trim((string) ($payload['flow_title'] ?? ''));
        $payload['flow_subtitle'] = trim((string) ($payload['flow_subtitle'] ?? ''));

        // Normalisasi kuota agar konsisten (null = ikuti total kuota per program atau jalur gelombang aktif).
        $rawTotalQuota = $data['total_quota'] ?? null;
        $payload['total_quota'] = ($rawTotalQuota !== null && $rawTotalQuota !== '')
            ? max(0, (int) $rawTotalQuota)
            : null;
        $payload['offline_filled_quota'] = max(0, (int) ($data['offline_filled_quota'] ?? 0));

        // Normalisasi langkah Alur Pendaftaran bila dikirim oleh admin.
        $payload['flow_steps'] = $this->normalizeFlowSteps($data['flow_steps'] ?? ($old['flow_steps'] ?? []));
        // Normalisasi kartu Jalur Pendaftaran bila dikirim oleh admin.
        $payload['track_cards'] = $this->normalizeTrackCards($data['track_cards'] ?? ($old['track_cards'] ?? []));
        // Normalisasi kuota per program (jumlah siswa & kelas rombel).
        $payload['program_quotas'] = $this->normalizeProgramQuotas($data['program_quotas'] ?? ($old['program_quotas'] ?? []));

        // Normalisasi tanggal agar JSON selalu konsisten (Y-m-d) atau kosong.
        foreach ([
            'registration_start', 'registration_end',
            'verification_start', 'verification_end',
            'exam_date', 'interview_date', 'announcement_date',
            're_registration_start', 're_registration_end',
        ] as $dateField) {
            $value = trim((string) ($payload[$dateField] ?? ''));
            $payload[$dateField] = $value === '' ? '' : substr($value, 0, 10);
        }

        foreach (['exam_time', 'interview_time'] as $timeField) {
            $value = trim((string) ($payload[$timeField] ?? ''));
            $payload[$timeField] = $value === '' ? '' : substr($value, 0, 5);
        }

        foreach ([
            'operational_weekday_start',
            'operational_weekday_end',
            'operational_saturday_start',
            'operational_saturday_end',
        ] as $opTimeField) {
            $value = trim((string) ($payload[$opTimeField] ?? ''));
            $fallback = self::DEFAULT_SCHEDULE[$opTimeField];
            $payload[$opTimeField] = preg_match('/^\d{2}:\d{2}/', $value) ? substr($value, 0, 5) : $fallback;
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

        return $this->enrichWithQuotaAndStatus($payload);
    }

    /**
     * Hitung sisa kuota penerimaan secara real-time berdasarkan pengaturan Timeline SPMB
     * atau total kuota jalur pada gelombang aktif dikurangi jumlah pendaftar aktif.
     */
    protected function enrichWithQuotaAndStatus(array $schedule): array
    {
        $activeWave = PPDBWave::where('status', 'aktif')
            ->with('tracks')
            ->orderByDesc('open_at')
            ->first();

        $trackQuotaTotal = $activeWave
            ? (int) $activeWave->tracks->sum('quota')
            : (int) PPDBTrack::sum('quota');

        $systemFilledQuery = Applicant::whereNotIn('status', ['draft', 'rejected', 'cancelled']);
        if ($activeWave) {
            $systemFilledQuery->where('wave_id', $activeWave->id);
        }
        $activeApplicants = $systemFilledQuery->get(['program_choice']);
        $systemFilled = $activeApplicants->count();

        $countsByProgram = [];
        foreach (array_keys(PPDBInitialFlowService::FIXED_PROGRAMS) as $progCode) {
            $countsByProgram[$progCode] = 0;
        }
        foreach ($activeApplicants as $row) {
            $normalizedProg = PPDBInitialFlowService::normalizeProgramChoice($row->program_choice);
            $countsByProgram[$normalizedProg] = ($countsByProgram[$normalizedProg] ?? 0) + 1;
        }

        $normalizedProgramQuotas = $this->normalizeProgramQuotas($schedule['program_quotas'] ?? []);
        $programQuotasSummary = [];
        $programQuotaTotal = 0;
        $programRombelTotal = 0;
        $programOfflineTotal = 0;

        foreach ($normalizedProgramQuotas as $progItem) {
            $progCode = $progItem['code'];
            $studentQuota = $progItem['student_quota'];
            $rombelCount = $progItem['rombel_count'];
            $progOffline = $progItem['offline_filled_quota'];
            $progSystemFilled = $countsByProgram[$progCode] ?? 0;
            $progFilled = $progSystemFilled + $progOffline;
            $progRemaining = $studentQuota > 0 ? max(0, $studentQuota - $progFilled) : null;

            $programQuotaTotal += $studentQuota;
            $programRombelTotal += $rombelCount;
            $programOfflineTotal += $progOffline;

            $programQuotasSummary[] = [
                'code' => $progCode,
                'label' => $progItem['label'],
                'rombel_count' => $rombelCount,
                'student_quota' => $studentQuota,
                'system_filled_quota' => $progSystemFilled,
                'offline_filled_quota' => $progOffline,
                'filled_quota' => $progFilled,
                'remaining_quota' => $progRemaining,
            ];
        }

        $timelineQuota = $schedule['total_quota'] ?? null;
        $hasTimelineQuota = $timelineQuota !== null && (int) $timelineQuota > 0;
        if ($hasTimelineQuota) {
            $effectiveTotalQuota = (int) $timelineQuota;
            $quotaSource = 'timeline_setting';
        } elseif ($programQuotaTotal > 0) {
            $effectiveTotalQuota = $programQuotaTotal;
            $quotaSource = 'program_quotas';
        } else {
            $effectiveTotalQuota = $trackQuotaTotal;
            $quotaSource = 'wave_tracks';
        }

        $globalOfflineFilled = max(0, (int) ($schedule['offline_filled_quota'] ?? 0));
        $offlineFilled = $globalOfflineFilled > 0 ? $globalOfflineFilled : $programOfflineTotal;
        $filledQuota = $systemFilled + $offlineFilled;
        $remainingQuota = $effectiveTotalQuota > 0
            ? max(0, $effectiveTotalQuota - $filledQuota)
            : null;

        $schedule['quota_summary'] = [
            'total_quota' => $effectiveTotalQuota,
            'total_rombel' => $programRombelTotal,
            'program_quota_total' => $programQuotaTotal,
            'track_quota_total' => $trackQuotaTotal,
            'system_filled_quota' => $systemFilled,
            'offline_filled_quota' => $offlineFilled,
            'filled_quota' => $filledQuota,
            'remaining_quota' => $remainingQuota,
            'source' => $quotaSource,
        ];
        $schedule['program_quotas_summary'] = $programQuotasSummary;

        $schedule['active_wave'] = $activeWave ? [
            'id' => $activeWave->id,
            'name' => $activeWave->name,
            'open_at' => $activeWave->open_at?->toIso8601String(),
            'close_at' => $activeWave->close_at?->toIso8601String(),
            'result_publish_at' => $activeWave->result_publish_at?->toIso8601String(),
            'status' => $activeWave->status,
        ] : null;

        $schedule['server_now'] = Carbon::now('Asia/Jakarta')->toIso8601String();
        $schedule['operational_hours_status'] = $this->evaluateOperationalHours($schedule);

        return $schedule;
    }

    /**
     * Evaluasi apakah waktu saat ini (WIB) berada dalam jam operasional pelayanan SPMB.
     *
     * @return array{enabled: bool, is_open: bool, timezone: string, current_time: string, schedule_label: string, message: string}
     */
    public function evaluateOperationalHours(?array $schedule = null, ?Carbon $now = null): array
    {
        $config = $schedule ?? $this->get();
        $nowWib = ($now ?? Carbon::now('Asia/Jakarta'))->copy()->timezone('Asia/Jakarta');

        $enabled = array_key_exists('operational_hours_enabled', $config)
            ? (bool) $config['operational_hours_enabled']
            : true;
        $weekdayStart = $this->normalizeTime((string) ($config['operational_weekday_start'] ?? ''), '07:00');
        $weekdayEnd = $this->normalizeTime((string) ($config['operational_weekday_end'] ?? ''), '15:30');
        $saturdayEnabled = array_key_exists('operational_saturday_enabled', $config)
            ? (bool) $config['operational_saturday_enabled']
            : true;
        $saturdayStart = $this->normalizeTime((string) ($config['operational_saturday_start'] ?? ''), '07:30');
        $saturdayEnd = $this->normalizeTime((string) ($config['operational_saturday_end'] ?? ''), '12:00');

        $scheduleLabel = "Senin–Jumat {$weekdayStart}–{$weekdayEnd} WIB"
            .($saturdayEnabled ? ", Sabtu {$saturdayStart}–{$saturdayEnd} WIB, Minggu Tutup" : ', Sabtu–Minggu Tutup');

        if (! $enabled) {
            return [
                'enabled' => false,
                'is_open' => true,
                'timezone' => 'Asia/Jakarta',
                'current_time' => $nowWib->format('H:i'),
                'schedule_label' => $scheduleLabel,
                'message' => 'Pendaftaran online dibuka sepanjang waktu (pembatasan jam operasional dinonaktifkan panitia).',
            ];
        }

        $dayIso = $nowWib->dayOfWeekIso; // 1 = Senin .. 7 = Minggu
        $hhmm = $nowWib->format('H:i');

        $isOpen = false;
        if ($dayIso >= 1 && $dayIso <= 5) {
            $isOpen = $hhmm >= $weekdayStart && $hhmm <= $weekdayEnd;
        } elseif ($dayIso === 6 && $saturdayEnabled) {
            $isOpen = $hhmm >= $saturdayStart && $hhmm <= $saturdayEnd;
        }

        $message = $isOpen
            ? "Pendaftaran SPMB online sedang dibuka ({$scheduleLabel})."
            : "Pendaftaran SPMB online hanya dibuka pada jam operasional pelayanan ({$scheduleLabel}). Silakan mendaftar kembali pada jam layanan tersebut agar berkas dapat langsung ditindaklanjuti panitia.";

        return [
            'enabled' => true,
            'is_open' => $isOpen,
            'timezone' => 'Asia/Jakarta',
            'current_time' => $hhmm,
            'schedule_label' => $scheduleLabel,
            'message' => $message,
        ];
    }

    protected function normalizeTime(string $value, string $fallback): string
    {
        $trimmed = trim($value);

        return preg_match('/^\d{2}:\d{2}/', $trimmed) ? substr($trimmed, 0, 5) : $fallback;
    }

    protected function normalizeFlowSteps(mixed $steps): array
    {
        if (! is_array($steps)) {
            return [];
        }

        $normalized = [];
        foreach ($steps as $idx => $item) {
            if (! is_array($item)) {
                continue;
            }
            $title = trim((string) ($item['title'] ?? ''));
            if ($title === '') {
                continue;
            }
            $stepNo = trim((string) ($item['step'] ?? ''));
            $normalized[] = [
                'step' => $stepNo !== '' ? $stepNo : str_pad((string) ($idx + 1), 2, '0', STR_PAD_LEFT),
                'icon' => trim((string) ($item['icon'] ?? 'FileText')) ?: 'FileText',
                'title' => $title,
                'desc' => trim((string) ($item['desc'] ?? '')),
            ];
        }

        return $normalized;
    }

    protected function normalizeTrackCards(mixed $cards): array
    {
        if (! is_array($cards)) {
            return [];
        }

        $allowedAccents = ['navy', 'gold', 'green', 'purple', 'teal'];
        $normalized = [];

        foreach ($cards as $item) {
            if (! is_array($item)) {
                continue;
            }
            $title = trim((string) ($item['title'] ?? ''));
            if ($title === '') {
                continue;
            }
            $accent = trim((string) ($item['accent'] ?? 'navy'));
            if (! in_array($accent, $allowedAccents, true)) {
                $accent = 'navy';
            }

            $highlights = [];
            if (is_array($item['highlights'] ?? null)) {
                foreach ($item['highlights'] as $h) {
                    $hTrim = trim((string) $h);
                    if ($hTrim !== '') {
                        $highlights[] = $hTrim;
                    }
                }
            }

            $normalized[] = [
                'code' => trim((string) ($item['code'] ?? '')),
                'title' => $title,
                'quota_label' => trim((string) ($item['quota_label'] ?? '')),
                'description' => trim((string) ($item['description'] ?? '')),
                'highlights' => $highlights,
                'image_url' => trim((string) ($item['image_url'] ?? '')),
                'accent' => $accent,
                'cta_label' => trim((string) ($item['cta_label'] ?? 'Daftar Jalur')) ?: 'Daftar Jalur',
            ];
        }

        return $normalized;
    }

    protected function normalizeProgramQuotas(mixed $items): array
    {
        $byCode = [];
        if (is_array($items)) {
            foreach ($items as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $code = PPDBInitialFlowService::normalizeProgramChoice((string) ($item['code'] ?? ''));
                $byCode[$code] = [
                    'rombel_count' => max(0, (int) ($item['rombel_count'] ?? 0)),
                    'student_quota' => max(0, (int) ($item['student_quota'] ?? 0)),
                    'offline_filled_quota' => max(0, (int) ($item['offline_filled_quota'] ?? 0)),
                ];
            }
        }

        $result = [];
        foreach (PPDBInitialFlowService::FIXED_PROGRAMS as $code => $label) {
            $entry = $byCode[$code] ?? ['rombel_count' => 0, 'student_quota' => 0, 'offline_filled_quota' => 0];
            $result[] = [
                'code' => $code,
                'label' => $label,
                'rombel_count' => $entry['rombel_count'],
                'student_quota' => $entry['student_quota'],
                'offline_filled_quota' => $entry['offline_filled_quota'],
            ];
        }

        return $result;
    }

    protected function hasAnyDate(array $schedule): bool
    {
        foreach ([
            'registration_start', 'registration_end',
            'verification_start', 'verification_end',
            'exam_date', 'interview_date', 'announcement_date',
            're_registration_start', 're_registration_end',
        ] as $key) {
            if (! empty($schedule[$key])) {
                return true;
            }
        }

        return false;
    }
}
