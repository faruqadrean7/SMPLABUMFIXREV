import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HrmSubmoduleWorkspace } from '@/features/hrm/hrm-submodule-workspace';
import { hrmApi } from '@/features/hrm/hrm-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  total_employees: 10,
  active_employees: 9,
  inactive_employees: 1,
  certified_employees: 6,
  expiring_contracts_count: 1,
  jtm_compliant_teachers: 7,
  jtm_non_compliant_teachers: 2,
  min_jtm_hours: 24,
  max_jtm_hours: 40,
  latest_payroll_period: '2026-12',
  total_monthly_payroll: 42500000,
  pending_offboardings: 0,
  equivalence_presets: [
    { code: 'wali_kelas', label: 'Wali Kelas', hours: 2 },
    { code: 'wakasek_kalab_kaperpus', label: 'Wakasek / Kepala Lab / Ka. Perpus', hours: 12 },
  ],
};

describe('Modul 02 Kepegawaian (HRM) Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-hrm-1',
        username: 'kepegawaiansmplab',
        roles: ['kepegawaian'],
        permissions: ['kepegawaian.manage', 'master.teacher.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(hrmApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(hrmApi, 'listEmployeesLookup').mockResolvedValue([
      {
        id: 'emp-1',
        full_name: 'Drs. Budi Santoso, M.Pd.',
        nip: '197001011998021001',
        job_title: 'Guru Matematika',
        employee_category: 'guru_kepsek',
        status_upt: 'GT/PT',
        is_certified: true,
        is_active: true,
      },
    ]);
  });

  it('merender data riwayat-pekerjaan dengan kolom tier_name dan SK yang benar', async () => {
    vi.spyOn(hrmApi, 'listCareers').mockResolvedValue([
      {
        id: 'car-1',
        employee_profile_id: 'emp-1',
        tier_order: 2,
        tier_name: 'Penata Muda Tk. I / III-b',
        sk_number: 'SK-012/2026',
        sk_date: '2026-04-01',
        issuing_institution: 'P2LP UM',
        is_active_tier: true,
        employee_profile: { id: 'emp-1', full_name: 'Drs. Budi Santoso, M.Pd.' },
      },
    ]);

    render(<HrmSubmoduleWorkspace submoduleSlug="riwayat-pekerjaan" />);

    expect(await screen.findByText('Penata Muda Tk. I / III-b')).toBeInTheDocument();
    expect(screen.getByText('SK-012/2026')).toBeInTheDocument();
    expect(screen.getByText('P2LP UM')).toBeInTheDocument();
  });

  it('merender sertifikasi-pelatihan dan menghapus data menggunakan ConfirmDialog', async () => {
    vi.spyOn(hrmApi, 'listCertifications').mockResolvedValue([
      {
        id: 'cert-1',
        employee_profile_id: 'emp-1',
        certification_type: 'Sertifikat Pendidik (PPG)',
        study_field: 'Matematika',
        certificate_number: 'SERDIK-2026-100',
        nrg: '1920001122',
        issuing_institution: 'LPTK UM',
        employee_profile: { id: 'emp-1', full_name: 'Drs. Budi Santoso, M.Pd.' },
      },
    ]);
    const deleteSpy = vi.spyOn(hrmApi, 'deleteCertification').mockResolvedValue(undefined);

    render(<HrmSubmoduleWorkspace submoduleSlug="sertifikasi-pelatihan" />);

    expect(await screen.findByText('Sertifikat Pendidik (PPG)')).toBeInTheDocument();
    expect(screen.getByText(/NRG: 1920001122/)).toBeInTheDocument();

    const row = screen.getByText('Sertifikat Pendidik (PPG)').closest('tr');
    const actionButtons = row?.querySelectorAll('button') ?? [];
    expect(actionButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(actionButtons[1]);

    expect(await screen.findByText('Konfirmasi Hapus Data Kepegawaian')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('cert-1');
    });
  });

  it('merender beban-kerja dengan indikator 24 JP Dapodik dan toggle rekap per guru', async () => {
    vi.spyOn(hrmApi, 'listAssignments').mockResolvedValue([
      {
        id: 'asg-1',
        employee_profile_id: 'emp-1',
        academic_year_label: '2026/2027',
        role_or_subject: 'Matematika Kelas 8',
        weekly_hours: 22,
        equivalence_hours: 2,
        employee_total_jp: 24,
        jtm_status: 'memenuhi',
        status: 'aktif',
        employee: { id: 'emp-1', full_name: 'Drs. Budi Santoso, M.Pd.' },
      },
    ]);
    vi.spyOn(hrmApi, 'getWorkloadRecap').mockResolvedValue({
      min_jtm_hours: 24,
      max_jtm_hours: 40,
      equivalence_presets: [],
      items: [
        {
          employee_profile_id: 'emp-1',
          employee: { id: 'emp-1', full_name: 'Drs. Budi Santoso, M.Pd.' },
          assignments_count: 1,
          total_weekly_hours: 22,
          total_equivalence_hours: 2,
          total_jp: 24,
          is_jtm_compliant: true,
          jtm_status: 'memenuhi',
        },
      ],
    });

    render(<HrmSubmoduleWorkspace submoduleSlug="beban-kerja" />);

    expect(await screen.findByText('Matematika Kelas 8')).toBeInTheDocument();
    expect(screen.getByText('24 JP (Memenuhi JTM)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Rekap JTM per Guru/i }));
    expect(await screen.findByText('1 penugasan')).toBeInTheDocument();
  });

  it('merender penggajian-tunjangan dalam format Rupiah, mengunduh Slip PDF, dan menghormati PermissionGate', async () => {
    vi.spyOn(hrmApi, 'listPayrolls').mockResolvedValue([
      {
        id: 'pay-1',
        employee_profile_id: 'emp-1',
        period_month: '2026-12',
        base_salary: '4500000.00',
        allowances: '750000.00',
        deductions: '150000.00',
        net_salary: '5100000.00',
        status: 'dibayar',
        employee: { id: 'emp-1', full_name: 'Drs. Budi Santoso, M.Pd.' },
      },
    ]);
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    const pdfSpy = vi.spyOn(hrmApi, 'downloadPayrollPdf').mockResolvedValue(pdfBlob);
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:mock'), writable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), writable: true });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }

    const { rerender } = render(<HrmSubmoduleWorkspace submoduleSlug="penggajian-tunjangan" />);

    expect(await screen.findByText('2026-12')).toBeInTheDocument();
    expect(screen.getByText(/5\.100\.000/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah Data' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Slip PDF/i }));
    await waitFor(() => {
      expect(pdfSpy).toHaveBeenCalledWith('pay-1');
    });

    // Tanpa izin HRM, tombol mutasi disembunyikan oleh PermissionGate
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-viewer',
        username: 'guru_biasa',
        roles: ['teacher'],
        permissions: ['academic.grade.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    rerender(<HrmSubmoduleWorkspace submoduleSlug="penggajian-tunjangan" />);
    expect(screen.queryByRole('button', { name: 'Tambah Data' })).not.toBeInTheDocument();
  });
});
