import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ApplicantDashboardPage from '@/app/(ppdb)/ppdb/dashboard/page';
import { tokenStorage } from '@/lib/auth/token-storage';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

function buildPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 'app-1',
    registration_no: '3599-27-01-010',
    full_name: 'Nadia Zahra',
    nis: '20270010',
    nisn: '0123456789',
    gender: 'P',
    origin_school: 'SDN Percobaan 1 Malang',
    program_choice: 'reguler',
    program_label: 'Reguler',
    whatsapp_number: '081234567890',
    status: 'selected',
    payment_status: 'verified',
    selection_status: 'scheduled',
    exam_schedule_at: '2027-02-01T08:00:00+07:00',
    exam_location: 'Gedung A',
    interview_schedule_at: '2027-02-02T09:00:00+07:00',
    interview_location: 'Ruang Wawancara',
    exam_score: 88,
    interview_score: 90,
    program_test_score: 92,
    final_selection_score: 90,
    selection_notes: null,
    can_re_register: false,
    step_data: {},
    parents: [],
    documents: [],
    re_registration: null,
    student: null,
    schedule: null,
    ...overrides,
  };
}

function mockFetch(payload: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: payload }),
    })
  );
}

describe('SPMB Applicant Dashboard Program-Specific Experience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('mock-token');
  });

  it('merender tema & panduan khusus Program Tahfiz saat program_choice = tahfidz', async () => {
    mockFetch(
      buildPayload({
        program_choice: 'tahfidz',
        program_label: 'Tahfiz',
      })
    );

    render(<ApplicantDashboardPage />);

    const hero = await screen.findByTestId('program-dashboard-hero');
    expect(hero).toHaveAttribute('data-program', 'tahfiz');
    expect(screen.getByText(/Jalur Program Tahfiz • Metode UMMI & Adab/i)).toBeInTheDocument();
    expect(screen.getByText(/Panduan & Keunggulan Program Tahfiz/i)).toBeInTheDocument();
    expect(screen.getByText('Metode UMMI Terpadu')).toBeInTheDocument();
    expect(screen.getByText('Pondok Tahfiz')).toBeInTheDocument();
    expect(screen.queryByText(/Hasil Penilaian Seleksi/i)).toBeNull();
    expect(screen.queryByText('Nilai Akhir Seleksi')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Fokus Seleksi & Materi Tes/i }));
    expect(await screen.findByText(/Tes Program Tahfiz \(Praktik Al-Qur'an\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Persiapan Calon Murid/i }));
    expect(await screen.findByText(/Lakukan murajaah surah-surah pilihan/i)).toBeInTheDocument();
  });

  it('merender tema & panduan khusus Program ICP saat program_choice = icp', async () => {
    mockFetch(
      buildPayload({
        program_choice: 'icp',
        program_label: 'ICP (International Class Program)',
      })
    );

    render(<ApplicantDashboardPage />);

    const hero = await screen.findByTestId('program-dashboard-hero');
    expect(hero).toHaveAttribute('data-program', 'icp');
    expect(screen.getByText(/Jalur Program ICP • Cambridge Lower Secondary/i)).toBeInTheDocument();
    expect(screen.getByText('Program LABEL & IPT')).toBeInTheDocument();
    expect(screen.getByText('English Fun Adventure (EFA)')).toBeInTheDocument();
    expect(screen.queryByText(/Hasil Penilaian Seleksi/i)).toBeNull();
  });

  it('merender tema & catatan PPI khusus Program Inklusi saat program_choice = inklusi dan lulus', async () => {
    mockFetch(
      buildPayload({
        program_choice: 'inklusi',
        program_label: 'Inklusi',
        selection_status: 'passed',
        can_re_register: true,
      })
    );

    render(<ApplicantDashboardPage />);

    const hero = await screen.findByTestId('program-dashboard-hero');
    expect(hero).toHaveAttribute('data-program', 'inklusi');
    expect(screen.getByText(/Jalur Program Inklusi • Binaan Khusus P2LP UM/i)).toBeInTheDocument();
    expect(screen.getByText('Program Pembelajaran Individual (PPI)')).toBeInTheDocument();
    expect(screen.getByText('Guru Pendamping Khusus (GPK)')).toBeInTheDocument();
    expect(screen.getByText(/Selamat! Ananda Dinyatakan Lulus & Diterima di Program Inklusi/i)).toBeInTheDocument();
    expect(screen.getByText(/Catatan Program Inklusi:/i)).toBeInTheDocument();
  });

  it('menampilkan status Tidak Diterima pada Program tanpa menampilkan angka nilai saat gagal', async () => {
    mockFetch(
      buildPayload({
        program_choice: 'tahfidz',
        program_label: 'Tahfiz',
        selection_status: 'failed',
        can_re_register: false,
      })
    );

    render(<ApplicantDashboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Tidak Diterima pada Program Tahfiz/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Nilai Ujian')).toBeNull();
    expect(screen.queryByText('Nilai Wawancara')).toBeNull();
    expect(screen.queryByText('Nilai Akhir Seleksi')).toBeNull();
  });

  it('merender tema & panduan khusus Program Reguler saat program_choice = reguler', async () => {
    mockFetch(
      buildPayload({
        program_choice: 'reguler',
        program_label: 'Reguler',
      })
    );

    render(<ApplicantDashboardPage />);

    const hero = await screen.findByTestId('program-dashboard-hero');
    expect(hero).toHaveAttribute('data-program', 'reguler');
    expect(screen.getByText(/Jalur Program Reguler • Kurikulum Merdeka SNP/i)).toBeInTheDocument();
    expect(screen.getByText(/EDUI \(Edukasi Dunia Usaha & Industri\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rincian Reguler/i })).toHaveAttribute('href', '/akademik/reguler');

    await waitFor(() => {
      expect(screen.getByText(/Model Riset & Lesson Study UM/i)).toBeInTheDocument();
    });
  });
});
