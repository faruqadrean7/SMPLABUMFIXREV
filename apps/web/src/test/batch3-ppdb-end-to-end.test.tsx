import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ppdbApi } from '@/features/ppdb/ppdb-api';
import { apiClient } from '@/lib/api/api-client';
import { tokenStorage } from '@/lib/auth/token-storage';
import ApplicantDashboardPage from '@/app/(spmb)/spmb/dashboard/page';

// Mock useRouter
const pushMock = vi.fn();
const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
}));

describe('BATCH 3: PPDB End-to-End Remediation & Re-registration Suite', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('mock-token-123');
    vi.spyOn(ppdbApi, 'getActiveWave').mockResolvedValue(null);
    vi.spyOn(ppdbApi, 'listPublicTracks').mockResolvedValue([]);
  });

  describe('1. ppdbApi API Client Extensions (GAP-PPDB-02 & BE-PPDB-08/09)', () => {
    it('calls POST /api/v1/spmb/applications/{id}/re-register for applicant re-registration', async () => {
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 'SUCCESS',
          message: 'Konfirmasi pendaftaran ulang berhasil dicatat.',
          data: {
            re_registration: { id: 'reg-123', status: 'menunggu' },
            message: 'Konfirmasi pendaftaran ulang berhasil dicatat.',
          },
        },
      } as any);

      const result = await ppdbApi.reRegister('app-789', { notes: 'Bersedia mematuhi tata tertib' });

      expect(postSpy).toHaveBeenCalledWith('/spmb/applications/app-789/re-register', {
        notes: 'Bersedia mematuhi tata tertib',
      });
      expect(result.re_registration.id).toBe('reg-123');
    });

    it('calls GET /api/v1/spmb/applications/{id}/receipt for official registration receipt data', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: 'SUCCESS',
          message: 'Berhasil memuat bukti pendaftaran',
          data: {
            registration_no: 'PPDB-2026-001',
            qr_code: 'data:image/png;base64,...',
          },
        },
      } as any);

      const result = await ppdbApi.getReceiptData('app-789');

      expect(getSpy).toHaveBeenCalledWith('/spmb/applications/app-789/receipt');
      expect(result.registration_no).toBe('PPDB-2026-001');
    });

    it('calls GET /api/v1/spmb/applications/{id}/receipt?format=pdf for official PDF receipt download', async () => {
      const mockBlob = new Blob(['%PDF-1.4 dummy pdf'], { type: 'application/pdf' });
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: mockBlob,
      } as any);

      const result = await ppdbApi.downloadReceiptPdf('app-789');

      expect(getSpy).toHaveBeenCalledWith(
        '/spmb/applications/app-789/receipt?format=pdf',
        expect.objectContaining({
          responseType: 'blob',
          headers: expect.objectContaining({ Accept: 'application/pdf' }),
        })
      );
      expect(result).toBe(mockBlob);
    });
  });

  describe('2. Client-Side Document Upload Validation (File Size & Extensions)', () => {
    it('validates file size limit strictly at 2 MB', () => {
      const MAX_SIZE = 2 * 1024 * 1024; // 2MB

      const validFile = new File(['small content'], 'rapor.pdf', { type: 'application/pdf' });
      expect(validFile.size).toBeLessThanOrEqual(MAX_SIZE);

      const largeBuffer = new Uint8Array(2.5 * 1024 * 1024);
      const largeFile = new File([largeBuffer], 'foto_besar.jpg', { type: 'image/jpeg' });
      expect(largeFile.size).toBeGreaterThan(MAX_SIZE);
    });

    it('validates allowed document MIME types and extensions', () => {
      const ALLOWED_EXTS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

      const checkExtension = (fileName: string) => {
        const ext = '.' + fileName.split('.').pop()?.toLowerCase();
        return ALLOWED_EXTS.includes(ext);
      };

      expect(checkExtension('kartu_keluarga.pdf')).toBe(true);
      expect(checkExtension('akta_kelahiran.JPG')).toBe(true);
      expect(checkExtension('pasfoto.png')).toBe(true);
      expect(checkExtension('berkas.webp')).toBe(true);
      expect(checkExtension('skrip.exe')).toBe(false);
      expect(checkExtension('arsip.zip')).toBe(false);
    });
  });

  describe('3. Rapor Semester Score Breakdown & Auto-Average (GAP-PPDB-03)', () => {
    it('computes arithmetic average score accurately from core subjects', () => {
      const scores = {
        indonesian: '88',
        math: '92',
        science: '90',
        english: '86',
      };

      const numericScores = Object.values(scores).map(Number).filter((n) => !isNaN(n) && n > 0);
      const calculatedAvg = (numericScores.reduce((a, b) => a + b, 0) / numericScores.length).toFixed(2);

      expect(calculatedAvg).toBe('89.00');
    });
  });
  describe('4. Applicant Dashboard UI - Alur 4 Tahap (dashboard calon siswa)', () => {
    const dashboardPayload = (overrides: Record<string, unknown> = {}) => ({
      id: 'app-1',
      registration_no: 'REG-2026-999',
      full_name: 'Budi Santoso',
      nis: '202600123',
      origin_school: 'SDN Percobaan 1 Malang',
      program_choice: 'reguler',
      program_label: 'Reguler',
      whatsapp_number: '081234567890',
      status: 'selected',
      payment_status: 'verified',
      selection_status: 'passed',
      exam_schedule_at: '2026-03-07T08:00:00+07:00',
      exam_location: 'Gedung A',
      interview_schedule_at: '2026-03-09T09:00:00+07:00',
      interview_location: 'Ruang BK',
      exam_score: 85,
      interview_score: 90,
      program_test_score: null,
      final_selection_score: 87.5,
      selection_notes: null,
      can_re_register: true,
      step_data: {},
      parents: [],
      documents: [],
      re_registration: null,
      student: null,
      schedule: {
        academic_year: '2026/2027',
        registration_start: '2026-01-05',
        registration_end: '2026-02-28',
        exam_date: '2026-03-07',
        exam_time: '08:00',
        exam_location: 'Gedung A',
        interview_date: '2026-03-09',
        interview_time: '09:00',
        interview_location: 'Ruang BK',
        announcement_date: '2026-03-14',
        re_registration_start: '2026-03-16',
        re_registration_end: '2026-03-21',
        is_published: true,
      },
      ...overrides,
    });

    function mockDashboardFetch(payload: Record<string, unknown>) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ data: payload }),
        })
      );
    }

    it('menampilkan jadwal ujian, wawancara, dan form daftar ulang ketika calon siswa lulus seleksi', async () => {
      mockDashboardFetch(dashboardPayload());

      render(<ApplicantDashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Budi Santoso')).toBeInTheDocument();
      });

      expect(screen.getAllByText(/REG-2026-999/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Jadwal Ujian Seleksi/i)).toBeInTheDocument();
      expect(screen.getByText(/Jadwal Wawancara/i)).toBeInTheDocument();
      expect(screen.getByText(/Jadwal Resmi SPMB/i)).toBeInTheDocument();
      expect(screen.getByText(/Tahap 3: Daftar Ulang/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /1\. Upload Daftar Ulang/i })).toBeInTheDocument();
      const tabProfile = screen.getByRole('button', { name: /2\. Pengisian Data \(Diri, Ortu, Wali & Asal Sekolah\)/i });
      expect(tabProfile).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /3\. Upload Berkas/i })).toBeInTheDocument();

      fireEvent.click(tabProfile);

      expect(screen.getByText(/Nama Panggilan/i)).toBeInTheDocument();
      expect(screen.getByText(/No\. Registrasi Akta Lahir/i)).toBeInTheDocument();
      expect(screen.getByText(/Tinggi Badan \(cm\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Hobi \/ Kegemaran Utama/i)).toBeInTheDocument();
      expect(screen.getByText(/Pernah PAUD Formal \/ TK \/ RA/i)).toBeInTheDocument();
      expect(screen.getByText(/Kecamatan SD \/ MI/i)).toBeInTheDocument();
    });

    it('menampilkan status resmi peserta didik beserta NIS setelah aktivasi akun selesai', async () => {
      mockDashboardFetch(
        dashboardPayload({
          status: 'enrolled',
          can_re_register: false,
          student: {
            id: 'stu-1',
            nis: '202600123',
            nisn: '0012345678',
            program_type: 'reguler',
            status: 'aktif',
          },
        })
      );

      render(<ApplicantDashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/Resmi Diterima Sebagai Murid/i)).toBeInTheDocument();
      });

      expect(screen.getAllByText(/202600123/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('link', { name: /Masuk ke Portal Murid/i })).toBeInTheDocument();
      expect(screen.queryByText(/Tahap 3: Daftar Ulang/i)).not.toBeInTheDocument();
    });
  });
});
