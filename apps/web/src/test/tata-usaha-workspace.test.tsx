import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TuSubmoduleWorkspace } from '@/features/tata-usaha/tu-submodule-workspace';
import { tuApi } from '@/features/tata-usaha/tu-api';
import { academicApi } from '@/features/academic/academic-api';
import * as AuthProvider from '@/providers/auth-provider';

describe('Modul 01 Tata Usaha Workspace UI (Disposisi, Arsip, Layanan, RBAC)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-tu-1',
        username: 'tatausahasmplab',
        roles: ['admin_tu'],
        permissions: ['tata_usaha.manage', 'master.student.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
  });

  it('submodul disposisi-surat memfilter surat masuk dan membuka dialog input tujuan/catatan disposisi (bukan hardcoded)', async () => {
    const listSpy = vi.spyOn(tuApi, 'listLetters').mockResolvedValue([
      {
        id: 'ltr-1',
        direction: 'masuk',
        letter_number: '421.3/12/DINAS/2026',
        agenda_no: 'AGD/2026/0001',
        classification_code: '421.3',
        subject: 'Undangan Olimpiade Sains',
        sender_or_recipient: 'Dinas Pendidikan Kota',
        letter_date: '2026-12-10',
        priority: 'penting',
        status: 'terdaftar',
        file: { id: 'file-tu-99', object_key: 'tata-usaha/edaran.pdf', url: null },
      },
    ]);

    const disposeSpy = vi.spyOn(tuApi, 'disposeLetter').mockResolvedValueOnce({
      id: 'ltr-1',
      direction: 'masuk',
      letter_number: '421.3/12/DINAS/2026',
      classification_code: '421.3',
      subject: 'Undangan Olimpiade Sains',
      sender_or_recipient: 'Dinas Pendidikan Kota',
      letter_date: '2026-12-10',
      priority: 'penting',
      status: 'disposisi',
      disposition_to: 'Waka Kesiswaan',
      disposition_note: 'Siapkan tim OSN.',
    });

    render(<TuSubmoduleWorkspace submoduleSlug="disposisi-surat" />);

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          direction: 'masuk',
        })
      );
      expect(screen.getByText('Undangan Olimpiade Sains')).toBeInTheDocument();
      expect(screen.getByText(/AGD\/2026\/0001/)).toBeInTheDocument();
    });

    // Klik tombol Disposisi -> harus membuka modal input, belum memanggil API
    fireEvent.click(screen.getByRole('button', { name: /Disposisi/i }));
    expect(disposeSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Disposisi Surat Masuk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Waka Kesiswaan' }));
    const noteInput = screen.getByPlaceholderText(/Tuliskan arahan kepala sekolah/i);
    fireEvent.change(noteInput, { target: { value: 'Siapkan tim OSN.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Disposisi' }));

    await waitFor(() => {
      expect(disposeSpy).toHaveBeenCalledWith('ltr-1', {
        disposition_to: 'Waka Kesiswaan',
        disposition_note: 'Siapkan tim OSN.',
        due_date: undefined,
        status: 'disposisi',
      });
    });
  });

  it('tombol Unduh Lampiran memanggil academicApi.getFileUrl untuk file privat TU', async () => {
    vi.spyOn(tuApi, 'listLetters').mockResolvedValueOnce([
      {
        id: 'ltr-2',
        direction: 'masuk',
        letter_number: '005/TU/2026',
        classification_code: 'TU',
        subject: 'Surat Edaran Libur',
        sender_or_recipient: 'Kemendikbud',
        letter_date: '2026-12-11',
        priority: 'biasa',
        status: 'terdaftar',
        file: { id: 'file-tu-priv', object_key: 'tata-usaha/libur.pdf', url: null },
      },
    ]);
    const fileSpy = vi.spyOn(academicApi, 'getFileUrl').mockResolvedValueOnce({
      url: 'https://files.local/signed-libur.pdf',
    });
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<TuSubmoduleWorkspace submoduleSlug="surat-masuk-keluar" />);

    await waitFor(() => {
      expect(screen.getByText('Unduh Lampiran')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Unduh Lampiran'));

    await waitFor(() => {
      expect(fileSpy).toHaveBeenCalledWith('file-tu-priv');
      expect(openSpy).toHaveBeenCalledWith('https://files.local/signed-libur.pdf', '_blank', 'noopener,noreferrer');
    });
  });

  it('menghapus data memakai dialog konfirmasi terlebih dahulu & menampilkan error jika server gagal', async () => {
    vi.spyOn(tuApi, 'listDocuments').mockResolvedValue([
      {
        id: 'doc-1',
        code: 'SK-01',
        title: 'SK Akreditasi Sekolah',
        category: 'dokumen_sekolah',
        status: 'aktif',
      },
    ]);
    const deleteSpy = vi.spyOn(tuApi, 'deleteDocument').mockRejectedValueOnce({
      response: { data: { message: 'Dokumen dikunci oleh arsiparis.' } },
    });

    render(<TuSubmoduleWorkspace submoduleSlug="dokumen-sekolah" />);

    await waitFor(() => {
      expect(screen.getByText('SK Akreditasi Sekolah')).toBeInTheDocument();
    });

    const row = screen.getByText('SK Akreditasi Sekolah').closest('tr')!;
    const buttons = row.querySelectorAll('button');
    fireEvent.click(buttons[buttons.length - 1]);

    // Dialog konfirmasi muncul, belum menghapus langsung
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Konfirmasi Penghapusan Data TU')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Data' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('doc-1');
      expect(screen.getByText('Dokumen dikunci oleh arsiparis.')).toBeInTheDocument();
    });
  });

  it('menyembunyikan tombol mutasi bagi pengguna read-only (hanya master.student.read tanpa tata_usaha.manage)', async () => {
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-ro-1',
        username: 'kesiswaansmplab',
        roles: ['student_affairs'],
        permissions: ['master.student.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(tuApi, 'listLetters').mockResolvedValueOnce([
      {
        id: 'ltr-ro',
        direction: 'masuk',
        letter_number: '100/TU/2026',
        classification_code: 'TU',
        subject: 'Laporan Kehadiran',
        sender_or_recipient: 'Dinas',
        letter_date: '2026-12-10',
        priority: 'biasa',
        status: 'terdaftar',
      },
    ]);

    render(<TuSubmoduleWorkspace submoduleSlug="surat-masuk-keluar" />);

    await waitFor(() => {
      expect(screen.getByText('Laporan Kehadiran')).toBeInTheDocument();
    });

    expect(screen.queryByText('Tambah Data')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Disposisi/i })).not.toBeInTheDocument();
  });
});
