import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StudentPpdbDashboard from '@/features/ppdb/student/student-dashboard';

const mockApiFetch = vi.fn();

vi.mock('@/features/ppdb/api-fetch', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));

vi.mock('@/features/ppdb/student/address-preview-map', () => ({
  AddressPreviewMap: () => <div data-testid="mock-address-map" />,
}));

const baseDashboard = {
  applicant_id: 'app-1',
  registration_no: '3599-27-01-021',
  full_name: 'CALON MURID FIKTIF',
  program_choice: 'reguler',
  program_label: 'Reguler',
  status: 'selected',
  payment_status: 'verified',
  selection_status: 'passed',
  can_re_register: true,
  parents: [],
  documents: [],
  step_data: {},
  re_registration: {
    dpp_paid_verified: false,
    uniform_paid_verified: false,
  },
  schedule: {
    is_published: true,
    uniform_enabled: false,
    dpp_va_number: '88810002',
    dpp_bank_name: 'Bank Jatim',
    dpp_account_name: 'SMP LAB UM',
  },
};

describe('Dashboard Daftar Ulang Ortu 3 Tab & Nonaktif Seragam', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockResolvedValue(new Response(JSON.stringify({ data: baseDashboard }), { status: 200 }));
  });

  it('menampilkan 3 tab berurutan (1. Upload Daftar Ulang -> 2. Pengisian Data -> 3. Upload Berkas) dan menyembunyikan seragam saat uniform_enabled=false', async () => {
    render(<StudentPpdbDashboard />);

    await waitFor(() => {
      expect(screen.getByText('CALON MURID FIKTIF')).toBeTruthy();
    });

    const tabPayment = screen.getByRole('button', { name: '1. Upload Daftar Ulang' });
    const tabProfile = screen.getByRole('button', { name: '2. Pengisian Data (Diri, Ortu, Wali & Asal Sekolah)' });
    const tabDocs = screen.getByRole('button', { name: '3. Upload Berkas' });

    expect(tabPayment).toBeTruthy();
    expect(tabProfile).toBeTruthy();
    expect(tabDocs).toBeTruthy();

    // Default aktif di Tab 1: Upload Daftar Ulang, tanpa modul seragam
    expect(screen.getByText(/1\. Pembayaran Daftar Ulang/i)).toBeTruthy();
    expect(screen.queryByText(/2\. Pembayaran Seragam & Perlengkapan/i)).toBeNull();
    expect(screen.getByText('4. Aktivasi Akun Resmi')).toBeTruthy();

    // Pindah ke Tab 2: Pengisian Data gabungan
    fireEvent.click(tabProfile);
    expect(screen.getByText(/NIK Murid \(16 Digit\)/i)).toBeTruthy();

    // Pindah ke Tab 3: Upload Berkas
    fireEvent.click(tabDocs);
    expect(screen.getByText('Berkas Persyaratan Daftar Ulang')).toBeTruthy();
  });

  it('dapat mengirim data daftar ulang langsung dari tab 1 dengan 2 kwitansi (Daftar Ulang & Seragam) saat uniform_enabled=true', async () => {
    const enabledDashboard = {
      ...baseDashboard,
      id: 'app-1',
      status: 'selected',
      re_registration: {
        dpp_paid_verified: true,
        dpp_receipt_no: 'KW-DPP-2027-ABC',
        uniform_paid_verified: true,
        uniform_receipt_no: 'KW-SRG-2027-ABC',
      },
      schedule: {
        ...baseDashboard.schedule,
        uniform_enabled: true,
      },
    };

    mockApiFetch.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.includes('/re-registration-data') && opts?.method === 'POST') {
        return new Response(
          JSON.stringify({ message: 'Data daftar ulang berhasil dikirim.' }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ data: enabledDashboard }), { status: 200 });
    });

    render(<StudentPpdbDashboard />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1. Upload Daftar Ulang & Seragam' })).toBeTruthy();
    });

    expect(screen.getByRole('button', { name: /Unduh Bukti Pembayaran Daftar Ulang \(PDF\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Unduh Bukti Pembayaran Seragam \(PDF\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Kirim Data Lengkap Daftar Ulang/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/v1/spmb/applications/app-1/re-registration-data',
        expect.objectContaining({ method: 'POST' })
      );
    });

    expect((await screen.findAllByText(/Data daftar ulang berhasil dikirim\./i)).length).toBeGreaterThanOrEqual(1);
  });
});
