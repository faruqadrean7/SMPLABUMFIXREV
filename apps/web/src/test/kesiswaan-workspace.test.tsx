import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KesiswaanSubmoduleWorkspace } from '@/features/kesiswaan/kesiswaan-submodule-workspace';
import { kesiswaanApi } from '@/features/kesiswaan/kesiswaan-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  total_students: 30,
  active_students: 28,
  graduated_students: 1,
  mutated_students: 1,
  students_with_photo: 20,
  students_with_guardian: 28,
  active_scholarships: 5,
  active_organizations: 12,
  alumni_count: 1,
};

describe('Modul 03 Kesiswaan Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-std-1',
        username: 'kesiswaansmplab',
        roles: ['student_affairs'],
        permissions: ['student.point.read', 'student.point.write', 'master.student.read', 'master.student.write', 'master.promotion.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(kesiswaanApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(kesiswaanApi, 'listAcademicYearsLookup').mockResolvedValue([
      { id: 'ay-1', name: '2026/2027', start_date: '2026-07-01', end_date: '2027-06-30', is_active: true },
    ]);
    vi.spyOn(kesiswaanApi, 'listClassesLookup').mockResolvedValue([
      { id: 'cls-1', name: '8A', academic_year: { id: 'ay-1', name: '2026/2027' } },
    ]);
    vi.spyOn(kesiswaanApi, 'listStudentsLookup').mockResolvedValue([
      {
        id: 'stu-1',
        nis: '2026001',
        nisn: '0012345678',
        full_name: 'Aisyah Putri',
        status: 'aktif',
        address: 'Jl. Veteran No. 10',
        whatsapp_number: '08123456789',
        origin_school_name: 'SDN Percobaan 1',
        ijazah_number: 'DN-05-SD-999',
        active_classes: [{ id: 'cls-1', name: '8A' }],
      },
    ]);
  });

  it('merender riwayat-kelas lengkap dengan tahun ajaran dan wali kelas', async () => {
    vi.spyOn(kesiswaanApi, 'listClassHistories').mockResolvedValue([
      {
        id: 'ch-1',
        class_id: 'cls-1',
        student_id: 'stu-1',
        joined_at: '2026-07-15',
        left_at: null,
        student: { id: 'stu-1', nis: '2026001', full_name: 'Aisyah Putri' },
        class: {
          id: 'cls-1',
          name: '8A',
          academic_year: { id: 'ay-1', name: '2026/2027' },
          homeroom_teacher: { id: 'tch-1', full_name: 'Dra. Nurul Hidayah' },
        },
      },
    ]);

    render(<KesiswaanSubmoduleWorkspace submoduleSlug="riwayat-kelas" />);

    expect(await screen.findByText('8A')).toBeInTheDocument();
    expect(screen.getByText('2026/2027')).toBeInTheDocument();
    expect(screen.getByText('Dra. Nurul Hidayah')).toBeInTheDocument();
  });

  it('merender beasiswa dalam format Rupiah dan ConfirmDialog pada aksi hapus', async () => {
    vi.spyOn(kesiswaanApi, 'listScholarships').mockResolvedValue([
      {
        id: 'sch-1',
        student_id: 'stu-1',
        program_name: 'PIP Kemendikbud',
        provider: 'Kemendikdasmen',
        academic_year_label: '2026/2027',
        amount: '1500000.00',
        status: 'aktif',
        student: { id: 'stu-1', nis: '2026001', full_name: 'Aisyah Putri' },
      },
    ]);
    const deleteSpy = vi.spyOn(kesiswaanApi, 'deleteScholarship').mockResolvedValue(undefined);

    render(<KesiswaanSubmoduleWorkspace submoduleSlug="beasiswa" />);

    expect(await screen.findByText('PIP Kemendikbud')).toBeInTheDocument();
    expect(screen.getByText(/1\.500\.000/)).toBeInTheDocument();

    const row = screen.getByText('PIP Kemendikbud').closest('tr');
    const actionButtons = row?.querySelectorAll('button') ?? [];
    expect(actionButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(actionButtons[1]);

    expect(await screen.findByText('Konfirmasi Hapus Data Kesiswaan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('sch-1');
    });
  });

  it('merender kartu-pelajar dengan tombol Cetak Kartu PDF serta menghormati PermissionGate', async () => {
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    const pdfSpy = vi.spyOn(kesiswaanApi, 'downloadStudentCardPdf').mockResolvedValue(pdfBlob);
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:card'), writable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), writable: true });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:card');
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }

    const { rerender } = render(<KesiswaanSubmoduleWorkspace submoduleSlug="kartu-pelajar" />);

    expect(await screen.findByText('Aisyah Putri')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cetak Kartu PDF/i }));
    await waitFor(() => {
      expect(pdfSpy).toHaveBeenCalledWith('stu-1');
    });

    // Tanpa izin tulis, tombol Tambah / Proses pada submodul mutasi-siswa disembunyikan
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-ro',
        username: 'pembaca_saja',
        roles: ['teacher'],
        permissions: ['master.student.read', 'student.point.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
    vi.spyOn(kesiswaanApi, 'listMutations').mockResolvedValue([]);

    rerender(<KesiswaanSubmoduleWorkspace submoduleSlug="mutasi-siswa" />);
    expect(screen.queryByRole('button', { name: /Tambah \/ Proses/i })).not.toBeInTheDocument();
  });
});
