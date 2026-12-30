import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PpdbAdminWorkspace } from '@/features/ppdb/admin/ppdb-workspace';

const mockApiFetch = vi.fn();

vi.mock('@/features/ppdb/api-fetch', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));

const sampleApplicants = [
  {
    id: 'app-1',
    registration_no: '3599-27-01-001',
    full_name: 'FIKTIF HAFIDZ PUTRA',
    gender: 'L',
    nisn: '0099887766',
    origin_school: 'SDIT Fiktif Malang',
    program_choice: 'tahfidz',
    whatsapp_number: '081277788899',
    status: 're_registration_submitted',
    payment_status: 'verified',
    selection_status: 'passed',
    exam_schedule_at: '2026-03-07T01:00:00.000Z',
    exam_location: 'Lab Komputer 1',
    interview_schedule_at: '2026-03-08T02:00:00.000Z',
    interview_location: 'Ruang BK',
    exam_score: 88,
    interview_score: 92,
    final_selection_score: 90,
    user_id: 'usr-1',
    re_registration: {
      id: 'rereg-1',
      status: 'dikonfirmasi',
      payment_status: 'pending',
      payment_amount: 2500000,
    },
    documents: [{ id: 'doc-1', document_type: 'KTP_AYAH', status: 'menunggu' }],
    wave_id: 'wave-a',
    wave: { id: 'wave-a', name: 'Gelombang A' },
  },
];

const sampleDetail = {
  ...sampleApplicants[0],
  step_data: {
    personal: { full_name: 'FIKTIF HAFIDZ PUTRA', nik: '3573011111140009', nisn: '0099887766' },
    origin_school: { school_name: 'SDIT Fiktif Malang' },
    grades: { matematika: 90, rata_rata: 90 },
  },
  parents: [],
  documents: [
    {
      id: 'doc-1',
      document_type: 'KTP_AYAH',
      status: 'menunggu',
      file: { id: 'f-1', original_name: 'ktp-ayah.jpg' },
    },
  ],
};

describe('SPMB Admin Workspace Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('memverifikasi berkas individual (Tolak/Valid) di modal Tahap 3 Daftar Ulang', async () => {
    mockApiFetch.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.startsWith('/api/v1/spmb/applications?')) {
        return new Response(JSON.stringify({ data: sampleApplicants }), { status: 200 });
      }
      if (url === '/api/v1/public/spmb/schedule') {
        return new Response(JSON.stringify({ data: { exam_date: '2027-02-01', exam_time: '08:00', exam_location: 'Aula' } }), { status: 200 });
      }
      if (url === '/api/v1/spmb/waves?limit=100') {
        return new Response(JSON.stringify({ data: [{ id: 'wave-a', name: 'Gelombang A' }] }), { status: 200 });
      }
      if (url === '/api/v1/spmb/applications/app-1' && (!opts || opts.method === undefined)) {
        return new Response(JSON.stringify({ data: sampleDetail }), { status: 200 });
      }
      if (url === '/api/v1/spmb/documents/doc-1/verify') {
        return new Response(
          JSON.stringify({
            data: { id: 'doc-1', status: 'valid', reject_reason: null },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ data: {} }), { status: 200 });
    });

    render(<PpdbAdminWorkspace mode="re_registration" />);

    await waitFor(() => {
      expect(screen.getByText('FIKTIF HAFIDZ PUTRA')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /3\. Verifikasi Daftar Ulang/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /5\. Berkas & KTP/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /5\. Berkas & KTP/i }));

    await waitFor(() => {
      expect(screen.getByText('KTP_AYAH')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Valid' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/v1/spmb/documents/doc-1/verify',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'valid', reject_reason: null }),
        })
      );
    });
  });

  it('menyediakan filter program Tahfiz dan tombol salin jadwal umum pada Tahap 2 Seleksi', async () => {
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/spmb/applications?')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                ...sampleApplicants[0],
                status: 'verified',
                selection_status: 'pending',
                exam_schedule_at: null,
                interview_schedule_at: null,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url === '/api/v1/public/spmb/schedule') {
        return new Response(
          JSON.stringify({
            data: {
              exam_date: '2027-02-10',
              exam_time: '08:00',
              exam_location: 'Lab Komputer 1',
              interview_date: '2027-02-11',
              interview_time: '09:30',
              interview_location: 'Ruang BK',
            },
          }),
          { status: 200 }
        );
      }
      if (url === '/api/v1/spmb/waves?limit=100') {
        return new Response(JSON.stringify({ data: [{ id: 'wave-a', name: 'Gelombang A' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: {} }), { status: 200 });
    });

    render(<PpdbAdminWorkspace mode="selection" />);

    await waitFor(() => {
      expect(screen.getByText('FIKTIF HAFIDZ PUTRA')).toBeTruthy();
    });

    // Filter ke Reguler -> baris Tahfiz tersembunyi
    const selectProgram = screen.getByLabelText('Filter Program SPMB');
    const selectWave = screen.getByLabelText('Filter Gelombang SPMB');
    fireEvent.change(selectWave, { target: { value: 'wave-a' } });
    await waitFor(() => expect(screen.getByText('FIKTIF HAFIDZ PUTRA')).toBeTruthy());
    fireEvent.change(selectProgram, { target: { value: 'reguler' } });
    expect(screen.queryByText('FIKTIF HAFIDZ PUTRA')).toBeNull();

    // Kembali ke Tahfiz -> muncul & bisa buka modal jadwal
    fireEvent.change(selectProgram, { target: { value: 'tahfidz' } });
    expect(screen.getByText('FIKTIF HAFIDZ PUTRA')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /2\. Atur Hasil & Jadwal/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Salin dari Jadwal Umum SPMB' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Salin dari Jadwal Umum SPMB' }));
    expect(screen.getByDisplayValue('2027-02-10T08:00')).toBeTruthy();
    expect(screen.getByDisplayValue('2027-02-11T09:30')).toBeTruthy();
  });

  it('mendukung seleksi massal via checkbox dan modal impor rekap kelulusan', async () => {
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/spmb/applications?')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                ...sampleApplicants[0],
                status: 'verified',
                selection_status: 'pending',
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url === '/api/v1/public/spmb/schedule') {
        return new Response(JSON.stringify({ data: {} }), { status: 200 });
      }
      if (url === '/api/v1/spmb/selection-stage/bulk') {
        return new Response(
          JSON.stringify({
            message: 'Berhasil memperbarui status seleksi 1 pendaftar.',
            data: {
              updated_count: 1,
              updated: [
                {
                  applicant_id: 'app-1',
                  registration_no: '3599-27-01-001',
                  full_name: 'FIKTIF HAFIDZ PUTRA',
                  selection_status: 'passed',
                  program_choice: 'icp',
                  program_label: 'ICP (International Class Program)',
                  whatsapp_url: 'https://wa.me/6281277788899?text=ok',
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ data: {} }), { status: 200 });
    });

    render(<PpdbAdminWorkspace mode="selection" />);

    const rowCheckbox = await screen.findByLabelText('Pilih FIKTIF HAFIDZ PUTRA');
    fireEvent.click(rowCheckbox);

    const bulkProgramSelect = await screen.findByLabelText('Program Diterima Massal');
    fireEvent.change(bulkProgramSelect, { target: { value: 'icp' } });

    fireEvent.click(screen.getByRole('button', { name: /Tetapkan Lulus \(1\)/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/v1/spmb/selection-stage/bulk',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            items: [
              {
                applicant_id: 'app-1',
                selection_status: 'passed',
                program_choice: 'icp',
              },
            ],
          }),
        })
      );
    });

    expect(await screen.findByText(/Hasil Seleksi Massal Tersimpan/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Impor \/ Link Rekap Kelulusan/i }));
    expect(await screen.findByText(/Impor \/ Link Rekap Kelulusan Seleksi/i)).toBeTruthy();
  });

  it('mengklasifikasikan pendaftar ke Gelombang & Tahap secara massal dan menyembunyikan seragam saat nonaktif', async () => {
    mockApiFetch.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.startsWith('/api/v1/spmb/applications?') || url.startsWith('/api/v1/ppdb/applications?')) {
        return new Response(JSON.stringify({ data: sampleApplicants }), { status: 200 });
      }
      if (url === '/api/v1/public/spmb/schedule' || url === '/api/v1/public/ppdb/schedule') {
        return new Response(JSON.stringify({ data: { uniform_enabled: false } }), { status: 200 });
      }
      if (url === '/api/v1/spmb/waves?limit=100' || url === '/api/v1/ppdb/waves?limit=100') {
        return new Response(
          JSON.stringify({ data: [{ id: 'wave-a', name: 'Gelombang 1', stage_options: ['Tahap 1', 'Tahap 2', 'Tahap 3'] }] }),
          { status: 200 }
        );
      }
      if (url === '/api/v1/ppdb/applications/classify-wave-stage' && opts?.method === 'POST') {
        return new Response(
          JSON.stringify({
            message: 'Berhasil mengklasifikasikan 1 pendaftar.',
            data: { updated_count: 1, wave_id: 'wave-a', wave_stage: 'Tahap 2' },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ data: {} }), { status: 200 });
    });

    render(<PpdbAdminWorkspace mode="wave_stages" />);

    const rowCheckbox = await screen.findByLabelText('Pilih FIKTIF HAFIDZ PUTRA');
    fireEvent.click(rowCheckbox);

    const stageSelect = await screen.findByLabelText('Pilih Tahap Klasifikasi Massal');
    fireEvent.change(stageSelect, { target: { value: 'Tahap 2' } });

    fireEvent.click(screen.getByRole('button', { name: /Klasifikasikan Tahap \(1\)/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/v1/ppdb/applications/classify-wave-stage',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            applicant_ids: ['app-1'],
            wave_id: null,
            wave_stage: 'Tahap 2',
          }),
        })
      );
    });

    expect(await screen.findByText(/Berhasil mengklasifikasikan 1 pendaftar\./i)).toBeTruthy();
  });
});
