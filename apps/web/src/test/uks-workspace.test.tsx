import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UksPage from '@/app/(admin)/admin/uks/page';
import { UksSubmoduleWorkspace } from '@/features/uks/uks-submodule-workspace';
import { uksApi, UksSummary } from '@/features/uks/uks-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary: UksSummary = {
  profiles_total: 18,
  periodic_checks_total: 12,
  visits_total: 9,
  emergency_visits_total: 2,
  medicines_total: 14,
  medicines_low_stock: 3,
  medicines_expired_or_soon: 1,
  active_referrals_total: 1,
};

describe('Modul 12 UKS & Kesehatan UI Workspace', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-uks-1',
        username: 'uks_admin',
        roles: ['uks_staff'],
        permissions: ['uks.manage', 'master.student.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(uksApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(uksApi, 'listStudentsLookup').mockResolvedValue([
      {
        id: 'stu-1',
        nis: '202612001',
        full_name: 'Citra Lestari Fiktif',
        status: 'active',
        class_name: 'VII-A',
        guardian_name: 'Ibu Ratna',
        emergency_contact: '081299998888',
      },
    ]);
  });

  it('merender dashboard /admin/uks dengan KPI live dan peringatan stok obat', async () => {
    render(<UksPage />);

    await waitFor(() => {
      expect(screen.getByTestId('kpi-profiles')).toHaveTextContent('18');
    });

    expect(screen.getByTestId('kpi-visits')).toHaveTextContent('9');
    expect(screen.getByTestId('kpi-medicines')).toHaveTextContent('14');
    expect(screen.getByTestId('kpi-referrals')).toHaveTextContent('1');
    expect(screen.getByText(/3 item obat stok menipis/i)).toBeInTheDocument();
  });

  it('menolak akses /admin/uks jika pengguna tidak memiliki permission uks.manage', () => {
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-guest',
        username: 'guest_user',
        roles: ['guest'],
        permissions: [],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    render(<UksPage />);
    expect(screen.getByText(/Akses Modul UKS Dibatasi/i)).toBeInTheDocument();
  });

  it('merender submodul data-kesehatan-siswa, auto-fill kontak darurat, dan hapus via ConfirmDialog', async () => {
    vi.spyOn(uksApi, 'listHealthProfiles').mockResolvedValue([
      {
        id: 'hp-1',
        student_id: 'stu-1',
        blood_type: 'O',
        height_cm: 160,
        weight_kg: 52,
        allergies_enc: 'Alergi kacang tanah',
        medical_history_enc: 'Asma ringan',
        emergency_contact: '081299998888',
        student: { id: 'stu-1', nis: '202612001', full_name: 'Citra Lestari Fiktif' },
      },
    ]);
    const deleteSpy = vi.spyOn(uksApi, 'deleteHealthProfile').mockResolvedValue();

    render(<UksSubmoduleWorkspace submoduleSlug="data-kesehatan-siswa" />);

    await waitFor(() => {
      expect(screen.getByText(/Alergi kacang tanah/i)).toBeInTheDocument();
    });

    const studentSelect = screen.getByLabelText('Siswa') as HTMLSelectElement;
    fireEvent.change(studentSelect, { target: { value: 'stu-1' } });
    expect((screen.getByLabelText('Kontak Darurat Wali') as HTMLInputElement).value).toBe('081299998888');

    fireEvent.click(screen.getByRole('button', { name: /Hapus profil 202612001/i }));
    await waitFor(() => {
      expect(screen.getByText('Hapus Profil Kesehatan')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('hp-1');
    });
  });

  it('memilih obat inventaris pada kunjungan-uks dan mengirim medicine_id ke backend', async () => {
    vi.spyOn(uksApi, 'listVisits').mockResolvedValue([]);
    vi.spyOn(uksApi, 'listMedicines').mockResolvedValue([
      {
        id: 'med-valid',
        medicine_code: 'OBT-01',
        name: 'Betadine Cair',
        category: 'obat_luar',
        stock_qty: 6,
        unit: 'botol',
        expired_date: '2027-12-31',
        status: 'tersedia',
      },
      {
        id: 'med-exp',
        medicine_code: 'OBT-02',
        name: 'Obat Kedaluwarsa',
        category: 'obat_luar',
        stock_qty: 4,
        unit: 'strip',
        expired_date: '2020-01-01',
        status: 'kedaluwarsa',
      },
    ]);
    const createVisitSpy = vi.spyOn(uksApi, 'createVisit').mockResolvedValue({
      id: 'vis-1',
      student_id: 'stu-1',
      visit_date: '2026-12-10',
      visit_type: 'kunjungan_biasa',
      complaint_enc: 'Luka lecet',
      treatment_enc: 'Pembersihan luka',
      medicine_given: 'Betadine Cair (1 botol)',
      officer_name: 'uks_admin',
      status: 'ditangani',
    });

    render(<UksSubmoduleWorkspace submoduleSlug="kunjungan-uks" />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Ambil Obat dari Inventaris/i)).toBeInTheDocument();
    });

    const expiredOption = screen.getByRole('option', { name: /Obat Kedaluwarsa/i }) as HTMLOptionElement;
    expect(expiredOption.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Siswa'), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByLabelText(/Ambil Obat dari Inventaris/i), {
      target: { value: 'med-valid' },
    });
    fireEvent.change(screen.getByLabelText(/Keluhan \/ Insiden/i), {
      target: { value: 'Luka lecet saat olahraga' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Simpan Kunjungan UKS/i }));

    await waitFor(() => {
      expect(createVisitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 'stu-1',
          visit_type: 'kunjungan_biasa',
          medicine_id: 'med-valid',
        }),
      );
    });
  });

  it('menandai selesai rujukan kesehatan pada submodul rujukan-kesehatan', async () => {
    vi.spyOn(uksApi, 'listReferrals').mockResolvedValue([
      {
        id: 'ref-1',
        student_id: 'stu-1',
        referral_date: '2026-12-10',
        destination_facility: 'Puskesmas Klojen',
        reason_enc: 'Demam tinggi berkelanjutan',
        accompanied_by: 'Ibu Lina',
        status: 'dirujuk',
        student: { id: 'stu-1', nis: '202612001', full_name: 'Citra Lestari Fiktif' },
      },
    ]);
    const updateRefSpy = vi.spyOn(uksApi, 'updateReferral').mockResolvedValue({
      id: 'ref-1',
      student_id: 'stu-1',
      referral_date: '2026-12-10',
      destination_facility: 'Puskesmas Klojen',
      reason_enc: 'Demam tinggi berkelanjutan',
      accompanied_by: 'Ibu Lina',
      status: 'selesai',
    });

    render(<UksSubmoduleWorkspace submoduleSlug="rujukan-kesehatan" />);

    await waitFor(() => {
      expect(screen.getByText('Puskesmas Klojen')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Tandai selesai rujukan/i }));

    await waitFor(() => {
      expect(updateRefSpy).toHaveBeenCalledWith('ref-1', { status: 'selesai' });
    });
  });
});
