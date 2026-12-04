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

describe('SPMB Wave Schedule, Quota & Program Cards', () => {
  it('tetap menyediakan helper resolveRegistrationCountdown untuk status badge gelombang', () => {
    const nowMs = Date.parse('2027-01-15T12:30:00+07:00');
    const state = resolveRegistrationCountdown('2027-01-01', '2027-02-28', nowMs);

    expect(state.phase).toBe('open');
    expect(state.badgeLabel).toBe('Pendaftaran Sedang Dibuka');
  });

  it('menampilkan ringkasan jadwal Gelombang 1 & 2 serta kuota default 256 siswa / 8 rombel tanpa countdown atau 4 kotak tanggal', () => {
    render(<SpmbTimelineCard schedule={null} activeWave={null} />);

    expect(screen.getByText('Pendaftaran SPMB 2027/2028')).toBeInTheDocument();
    expect(screen.getByText('Jadwal Pendaftaran PPDB 2027')).toBeInTheDocument();
    expect(screen.getByText('Januari – Februari 2027')).toBeInTheDocument();
    expect(screen.getByText('Maret 2027 – Kuota Terpenuhi')).toBeInTheDocument();
    expect(screen.getByText('256')).toBeInTheDocument();
    expect(screen.getByText('Total 8 Kelas Rombel')).toBeInTheDocument();
    expect(screen.getByText('4 Kelas')).toBeInTheDocument();
    expect(screen.getByText('Bagian dari kuota Reguler')).toBeInTheDocument();

    expect(screen.queryByTestId('spmb-countdown-panel')).not.toBeInTheDocument();
    expect(screen.queryByText(/Masa Pendaftaran/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Verifikasi Berkas/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pengumuman Kelulusan/i)).not.toBeInTheDocument();
  });

  it('merender kuota live dari Admin Timeline SPMB beserta status Kuota Penuh saat remaining_quota = 0', () => {
    const schedule: PublicSpmbSchedule = {
      wave_name: 'Gelombang Khusus',
      registration_start: '2027-01-01',
      registration_end: '2027-02-10',
      is_published: true,
      has_schedule: true,
      server_now: '2027-02-12T08:00:00+07:00',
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

  it('merender 6 tahap alur pendaftaran bawaan dan 4 program dengan tombol DAFTAR mengarah ke ?program=', () => {
    render(
      <>
        <SpmbFlowSection schedule={null} />
        <SpmbTracksSection schedule={null} />
      </>
    );

    expect(screen.getByText('Alur Pendaftaran — 6 Tahap')).toBeInTheDocument();
    expect(screen.getByText('Akun Pendaftaran')).toBeInTheDocument();
    expect(screen.getByText('Pengumpulan Berkas')).toBeInTheDocument();
    expect(screen.getByText('Pengambilan Seragam')).toBeInTheDocument();
    expect(screen.queryByText('Aktivasi Akun Resmi')).not.toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: 'Program' })).toBeInTheDocument();
    expect(screen.getByText('Pilih program yang sesuai dengan potensi dan prestasi terbaikmu.')).toBeInTheDocument();
    expect(screen.getByText('Program Reguler')).toBeInTheDocument();
    expect(screen.getByText('Program ICP')).toBeInTheDocument();
    expect(screen.getByText('Program Tahfiz')).toBeInTheDocument();
    expect(screen.getByText('Program Inklusi')).toBeInTheDocument();

    const daftarLinks = screen.getAllByRole('link', { name: 'DAFTAR' });
    expect(daftarLinks).toHaveLength(4);
    expect(daftarLinks[0]).toHaveAttribute('href', '/ppdb/daftar?program=reguler');
    expect(daftarLinks[1]).toHaveAttribute('href', '/ppdb/daftar?program=icp');
    expect(daftarLinks[2]).toHaveAttribute('href', '/ppdb/daftar?program=tahfidz');
    expect(daftarLinks[3]).toHaveAttribute('href', '/ppdb/daftar?program=inklusi');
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
        vaNumber="88100020270001"
        accountName="SMP Laboratorium UM"
        feeNote="Rp 150.000"
      />
    );

    expect(screen.getByDisplayValue('88100020270001')).toBeInTheDocument();
    expect(screen.getByText('Bank Jatim Virtual Account')).toBeInTheDocument();
    expect(screen.getByText('SMP Laboratorium UM')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Salin Nomor/i }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('88100020270001');
      expect(screen.getByText('Tersalin')).toBeInTheDocument();
    });
  });
});
