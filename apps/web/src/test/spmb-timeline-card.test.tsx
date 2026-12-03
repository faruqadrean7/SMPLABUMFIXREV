import React from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  resolveRegistrationCountdown,
  SpmbTimelineCard,
  type PublicSpmbSchedule,
} from '@/features/ppdb/public/spmb-timeline-card';
import { SpmbFlowSection, SpmbTracksSection } from '@/features/ppdb/public/spmb-flow-tracks-sections';
import { CopyableVaBox } from '@/features/ppdb/public/copyable-va-box';

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
      takeRecords: vi.fn(() => []),
      root: null,
      rootMargin: '',
      thresholds: [],
    })) as unknown as typeof IntersectionObserver;
  }
});

describe('SPMB Timeline, Countdown & Remaining Quota (SpmbTimelineCard)', () => {
  it('menampilkan countdown menuju hari masa pendaftaran saat tanggal sekarang sebelum tanggal buka', () => {
    const nowMs = Date.parse('2026-04-28T10:00:00+07:00');
    const state = resolveRegistrationCountdown('2026-05-01', '2026-05-30', nowMs);

    expect(state.phase).toBe('upcoming');
    expect(state.badgeLabel).toBe('Pendaftaran Segera Dibuka');
    expect(state.headline).toBe('Hitung Mundur Menuju Hari Masa Pendaftaran');
    expect(state.countdown).toEqual({
      days: 2,
      hours: 14,
      minutes: 0,
      seconds: 0,
    });
  });

  it('menampilkan countdown menuju akhir pendaftaran saat berada di dalam masa pendaftaran', () => {
    const nowMs = Date.parse('2026-05-15T12:30:00+07:00');
    const state = resolveRegistrationCountdown('2026-05-01', '2026-05-30', nowMs);

    expect(state.phase).toBe('open');
    expect(state.badgeLabel).toBe('Pendaftaran Sedang Dibuka');
    expect(state.headline).toBe('Hitung Mundur Menuju Akhir Pendaftaran');
    expect(state.countdown).toEqual({
      days: 15,
      hours: 11,
      minutes: 29,
      seconds: 59,
    });
  });

  it('merender tanggal timeline dari Admin Timeline SPMB beserta sisa kuota penerimaan', () => {
    const schedule: PublicSpmbSchedule = {
      academic_year: '2026/2027',
      wave_name: 'Gelombang 1 - Reguler & Prestasi',
      registration_start: '2026-05-01',
      registration_end: '2026-05-30',
      verification_start: '2026-06-01',
      verification_end: '2026-06-03',
      announcement_date: '2026-06-05',
      re_registration_start: '2026-06-08',
      re_registration_end: '2026-06-12',
      is_published: true,
      has_schedule: true,
      server_now: '2026-05-10T08:00:00+07:00',
      quota_summary: {
        total_quota: 120,
        track_quota_total: 120,
        system_filled_quota: 35,
        offline_filled_quota: 5,
        filled_quota: 40,
        remaining_quota: 80,
        source: 'timeline_setting',
      },
    };

    render(<SpmbTimelineCard schedule={schedule} activeWave={null} />);

    expect(screen.getByText('Gelombang 1 - Reguler & Prestasi')).toBeInTheDocument();
    expect(screen.getByText('Pendaftaran Sedang Dibuka')).toBeInTheDocument();
    expect(screen.getByText('Hitung Mundur Menuju Akhir Pendaftaran')).toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText(/Kursi Tersisa/i)).toBeInTheDocument();
    expect(screen.getByText(/Terisi/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Mei 2026 – 30 Mei 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Juni 2026 – 3 Juni 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/5 Juni 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/8 Juni 2026 – 12 Juni 2026/i)).toBeInTheDocument();
  });

  it('menampilkan status Kuota Penuh saat remaining_quota = 0 dan Masa Pendaftaran Ditutup saat melewati batas akhir', () => {
    const schedule: PublicSpmbSchedule = {
      wave_name: 'Gelombang Khusus',
      registration_start: '2026-05-01',
      registration_end: '2026-05-10',
      is_published: true,
      has_schedule: true,
      server_now: '2026-05-12T08:00:00+07:00',
      quota_summary: {
        total_quota: 50,
        track_quota_total: 50,
        system_filled_quota: 50,
        offline_filled_quota: 0,
        filled_quota: 50,
        remaining_quota: 0,
        source: 'timeline_setting',
      },
    };

    render(<SpmbTimelineCard schedule={schedule} activeWave={null} />);

    expect(screen.getByText('Masa Pendaftaran Ditutup')).toBeInTheDocument();
    expect(screen.getByText('Kuota Penuh')).toBeInTheDocument();
  });

  it('merender alur pendaftaran dan jalur bergambar sesuai pengaturan admin Timeline SPMB', () => {
    const customSchedule: PublicSpmbSchedule = {
      flow_title: 'Alur Pendaftaran — 3 Langkah',
      flow_subtitle: 'Alur khusus gelombang akselerasi.',
      flow_steps: [
        { step: '01', icon: 'FileText', title: 'Registrasi Daring', desc: 'Isi biodata' },
        { step: '02', icon: 'Users', title: 'Wawancara', desc: 'Sesi tatap muka' },
        { step: '03', icon: 'GraduationCap', title: 'Daftar Ulang', desc: 'Verifikasi final' },
      ],
      track_cards: [
        {
          code: 'ICP',
          title: 'Jalur ICP Khusus',
          quota_label: 'Kuota 32 Kursi',
          description: 'Kelas internasional Cambridge.',
          highlights: ['Bilingual Class', 'Sertifikasi Cambridge'],
          image_url: '/images/news-lesson-study.jpg',
          accent: 'teal',
          cta_label: 'Daftar ICP',
        },
      ],
    };

    render(
      <>
        <SpmbFlowSection schedule={customSchedule} />
        <SpmbTracksSection schedule={customSchedule} />
      </>
    );

    expect(screen.getByText('Alur Pendaftaran — 3 Langkah')).toBeInTheDocument();
    expect(screen.getByText('Registrasi Daring')).toBeInTheDocument();
    expect(screen.getByText('Jalur ICP Khusus')).toBeInTheDocument();
    expect(screen.getByText('Kuota 32 Kursi')).toBeInTheDocument();
    expect(screen.getByText('Bilingual Class')).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Jalur ICP Khusus' });
    expect(img).toHaveAttribute('src', '/images/news-lesson-study.jpg');
  });

  it('menampilkan rincian kuota tiap program lengkap dengan jumlah siswa dan kelas rombel', () => {
    const scheduleWithPrograms: PublicSpmbSchedule = {
      wave_name: 'Gelombang 1 - Reguler & Program Khusus',
      registration_start: '2026-05-01',
      registration_end: '2026-05-30',
      is_published: true,
      has_schedule: true,
      server_now: '2026-05-10T08:00:00+07:00',
      quota_summary: {
        total_quota: 168,
        total_rombel: 6,
        track_quota_total: 168,
        system_filled_quota: 2,
        offline_filled_quota: 0,
        filled_quota: 2,
        remaining_quota: 166,
        source: 'program_quotas',
      },
      program_quotas_summary: [
        {
          code: 'reguler',
          label: 'Reguler',
          rombel_count: 4,
          student_quota: 120,
          system_filled_quota: 1,
          offline_filled_quota: 0,
          filled_quota: 1,
          remaining_quota: 119,
        },
        {
          code: 'icp',
          label: 'ICP (International Class Program)',
          rombel_count: 2,
          student_quota: 48,
          system_filled_quota: 1,
          offline_filled_quota: 0,
          filled_quota: 1,
          remaining_quota: 47,
        },
      ],
    };

    render(<SpmbTimelineCard schedule={scheduleWithPrograms} activeWave={null} />);

    expect(screen.getByText('Total 6 Kelas Rombel')).toBeInTheDocument();
    expect(screen.getByText('4 Rombel')).toBeInTheDocument();
    expect(screen.getByText('2 Rombel')).toBeInTheDocument();
    expect(screen.getByText(/119/)).toBeInTheDocument();
    expect(screen.getByText(/47/)).toBeInTheDocument();
  });

  it('menampilkan kolom nomor Virtual Account yang dapat disalin ke clipboard', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(
      <CopyableVaBox
        bankName="Bank Jatim Virtual Account"
        vaNumber="88100020260001"
        accountName="SMP Laboratorium UM"
        feeNote="Rp 150.000"
      />
    );

    expect(screen.getByDisplayValue('88100020260001')).toBeInTheDocument();
    expect(screen.getByText('Bank Jatim Virtual Account')).toBeInTheDocument();
    expect(screen.getByText('SMP Laboratorium UM')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Salin Nomor/i }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('88100020260001');
      expect(screen.getByText('Tersalin')).toBeInTheDocument();
    });
  });
});
