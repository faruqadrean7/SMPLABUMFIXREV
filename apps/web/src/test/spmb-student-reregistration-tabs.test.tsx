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

  it('menampilkan 3 tab berurutan (1. Upload DPP -> 2. Pengisian Data -> 3. Upload Berkas) dan menyembunyikan seragam saat uniform_enabled=false', async () => {
    render(<StudentPpdbDashboard />);

    await waitFor(() => {
      expect(screen.getByText('CALON MURID FIKTIF')).toBeTruthy();
    });

    const tabPayment = screen.getByRole('button', { name: '1. Upload DPP' });
    const tabProfile = screen.getByRole('button', { name: '2. Pengisian Data (Diri, Ortu, Wali & Asal Sekolah)' });
    const tabDocs = screen.getByRole('button', { name: '3. Upload Berkas' });

    expect(tabPayment).toBeTruthy();
    expect(tabProfile).toBeTruthy();
    expect(tabDocs).toBeTruthy();

    // Default aktif di Tab 1: Upload DPP, tanpa modul seragam
    expect(screen.getByText(/1\. Pembayaran DPP Daftar Ulang/i)).toBeTruthy();
    expect(screen.queryByText(/2\. Pembayaran Seragam & Perlengkapan/i)).toBeNull();
    expect(screen.getByText('4. Aktivasi Akun Resmi')).toBeTruthy();

    // Pindah ke Tab 2: Pengisian Data gabungan
    fireEvent.click(tabProfile);
    expect(screen.getByText(/NIK Murid \(16 Digit\)/i)).toBeTruthy();

    // Pindah ke Tab 3: Upload Berkas
    fireEvent.click(tabDocs);
    expect(screen.getByText('Berkas Persyaratan Daftar Ulang')).toBeTruthy();
  });
});
