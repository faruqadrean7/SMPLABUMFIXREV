import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PelaporanSubmoduleWorkspace } from '@/features/pelaporan/pelaporan-submodule-workspace';
import { pelaporanApi } from '@/features/pelaporan/pelaporan-api';
import * as AuthProvider from '@/providers/auth-provider';

describe('Modul 15 Pelaporan & Manajemen UI Workspace', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-rep-1',
        username: 'pelaporansmplab',
        roles: ['principal'],
        permissions: ['reports.view', 'executive.dashboard.view', 'dashboard.executive'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
  });

  it('menolak akses jika pengguna tidak punya izin pelaporan', () => {
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-guest',
        username: 'guest',
        roles: ['guest'],
        permissions: [],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    render(<PelaporanSubmoduleWorkspace submoduleSlug="evaluasi-rekap" />);
    expect(screen.getByText(/Akses Modul Pelaporan Dibatasi/i)).toBeInTheDocument();
  });

  it('merender metrik dan tabel evaluasi lintas modul pada evaluasi-rekap', async () => {
    vi.spyOn(pelaporanApi, 'getSummary').mockResolvedValue({
      section: 'evaluasi-rekap',
      metrics: [
        { label: 'Siswa Terdaftar', value: 320 },
        { label: 'Guru & Staf', value: 28 },
      ],
      columns: ['Modul', 'Penanggung Jawab', 'Kelengkapan Data', 'Status Operasional'],
      rows: [
        ['01. Tata Usaha', 'Admin TU', '14 surat', 'Aktif'],
        ['12. UKS & Kesehatan', 'Petugas UKS', '6 kunjungan', 'Siap'],
      ],
    });

    render(<PelaporanSubmoduleWorkspace submoduleSlug="evaluasi-rekap" />);

    await waitFor(() => {
      expect(screen.getByText('320')).toBeInTheDocument();
    });

    expect(screen.getByText('01. Tata Usaha')).toBeInTheDocument();
    expect(screen.getByText('14 surat')).toBeInTheDocument();
  });

  it('mengunduh PDF resmi dan menghapus riwayat ekspor lewat ConfirmDialog', async () => {
    vi.spyOn(pelaporanApi, 'getSummary').mockResolvedValue({
      section: 'evaluasi-rekap',
      metrics: [{ label: 'Siswa Terdaftar', value: 320 }],
      columns: ['Modul', 'Penanggung Jawab', 'Kelengkapan Data', 'Status Operasional'],
      rows: [['15. Pelaporan Manajemen', 'Kepala Sekolah', '1 ekspor', 'Aktif']],
    });
    vi.spyOn(pelaporanApi, 'listExports').mockResolvedValue([
      {
        id: 'exp-1',
        report_type: 'evaluasi-rekap',
        format: 'pdf',
        row_count: 5,
        exporter: { id: 'u-rep-1', username: 'pelaporansmplab' },
      },
    ]);
    const createExportSpy = vi.spyOn(pelaporanApi, 'createExport').mockResolvedValue({
      export_log: { id: 'exp-new', report_type: 'evaluasi-rekap', format: 'pdf', row_count: 5 },
      filename: 'laporan-evaluasi-rekap.pdf',
      csv_content: 'Metrik,Nilai',
      metrics: [],
    });
    const downloadPdfSpy = vi.spyOn(pelaporanApi, 'downloadExportPdf').mockResolvedValue(new Blob(['%PDF-1.4']));
    const deleteExportSpy = vi.spyOn(pelaporanApi, 'deleteExport').mockResolvedValue();

    render(<PelaporanSubmoduleWorkspace submoduleSlug="ekspor-pdf-excel" />);

    await waitFor(() => {
      expect(screen.getByText('Riwayat Ekspor Laporan')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Unduh PDF Resmi/i }));

    await waitFor(() => {
      expect(createExportSpy).toHaveBeenCalledWith(
        expect.objectContaining({ report_type: 'evaluasi-rekap', format: 'pdf' }),
      );
      expect(downloadPdfSpy).toHaveBeenCalledWith('exp-new', expect.any(Object));
    });

    fireEvent.click(screen.getByRole('button', { name: /Hapus riwayat evaluasi-rekap/i }));
    await waitFor(() => {
      expect(screen.getByText('Hapus Riwayat Ekspor Laporan')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Riwayat' }));
    await waitFor(() => {
      expect(deleteExportSpy).toHaveBeenCalledWith('exp-1');
    });
  });
});
