import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AbsensiSubmoduleWorkspace } from '@/features/absensi/absensi-submodule-workspace';
import { absensiApi } from '@/features/absensi/absensi-api';
import * as AuthProvider from '@/providers/auth-provider';

describe('Modul 06 Absensi Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-abs-1',
        username: 'absensismplab',
        roles: ['absensi_staff'],
        permissions: ['academic.attendance.read', 'academic.attendance.write'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
  });

  it('merender qr-code dengan visual SVG QR, aksi tutup sesi, dan ConfirmDialog hapus', async () => {
    vi.spyOn(absensiApi, 'listQrSessions').mockResolvedValue([
      {
        id: 'qr-1',
        session_code: 'QR-20261213-GERBANG',
        title: 'Gerbang Pagi',
        target_role: 'siswa',
        valid_date: '2026-12-13',
        is_active: true,
      },
    ]);
    vi.spyOn(absensiApi, 'listScanLogs').mockResolvedValue([]);
    vi.spyOn(absensiApi, 'listStudents').mockResolvedValue([]);
    const toggleSpy = vi.spyOn(absensiApi, 'updateQrSession').mockResolvedValue({
      id: 'qr-1',
      session_code: 'QR-20261213-GERBANG',
      title: 'Gerbang Pagi',
      target_role: 'siswa',
      valid_date: '2026-12-13',
      is_active: false,
    });
    const deleteSpy = vi.spyOn(absensiApi, 'deleteQrSession').mockResolvedValue(undefined);

    render(<AbsensiSubmoduleWorkspace submoduleSlug="qr-code" />);

    expect(await screen.findByText('Gerbang Pagi')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Kode QR QR-20261213-GERBANG' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    await waitFor(() => {
      expect(toggleSpy).toHaveBeenCalledWith('qr-1', { is_active: false });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus sesi QR Gerbang Pagi' }));
    expect(await screen.findByText('Konfirmasi Hapus Data Absensi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('qr-1');
    });
  });

  it('merender rekap-kehadiran dengan statistik dan tabel bulanan per kelas/unit', async () => {
    vi.spyOn(absensiApi, 'getRecap').mockResolvedValue({
      month: '2026-12',
      kbm_attendance_records: 120,
      staff_attendance_records: 24,
      qr_active_sessions_count: 2,
      scan_logs_total: 85,
      late_logs_total: 4,
      event_logs_total: 3,
      parent_notifications_sent: 6,
      monthly_classes: [
        {
          period: '2026-12',
          unit_name: 'VII-A',
          unit_type: 'kelas',
          hadir_count: 28,
          terlambat_count: 2,
          sakit_count: 1,
          izin_count: 1,
          alpha_count: 0,
          total_records: 30,
          hadir_percentage: 93.3,
        },
        {
          period: '2026-12',
          unit_name: 'Guru & Staf',
          unit_type: 'pegawai',
          hadir_count: 24,
          terlambat_count: 0,
          sakit_count: 0,
          izin_count: 0,
          alpha_count: 0,
          total_records: 24,
          hadir_percentage: 100,
        },
      ],
    });

    render(<AbsensiSubmoduleWorkspace submoduleSlug="rekap-kehadiran" />);

    expect(await screen.findByText('VII-A')).toBeInTheDocument();
    expect(screen.getByText(/93\.3%/)).toBeInTheDocument();
    expect(screen.getByText('Guru & Staf')).toBeInTheDocument();
  });

  it('mendukung pilihan siswa, status kehadiran, kanal push/whatsapp, dan sembunyi saat read-only', async () => {
    vi.spyOn(absensiApi, 'listParentNotifications').mockResolvedValue([]);
    vi.spyOn(absensiApi, 'listStudents').mockResolvedValue([
      {
        id: 'stu-1',
        full_name: 'Rafi Pratama',
        class_name: 'VII-A',
        guardian_phone: '081299988877',
      },
    ]);
    const sendSpy = vi.spyOn(absensiApi, 'sendParentNotification').mockResolvedValue({
      id: 'pn-1',
      student_id: 'stu-1',
      student_name: 'Rafi Pratama',
      guardian_phone: '081299988877',
      attendance_status: 'terlambat',
      channel: 'push',
      message: 'Ananda Rafi terlambat masuk kelas.',
      sent_at: '2026-12-13T07:20:00Z',
      status: 'terkirim',
    });

    const { rerender } = render(<AbsensiSubmoduleWorkspace submoduleSlug="notifikasi-orang-tua" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Kirim Notifikasi Ortu' }));

    fireEvent.change(screen.getByLabelText('Pilih Siswa'), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByLabelText('Status Kehadiran'), { target: { value: 'terlambat' } });
    fireEvent.change(screen.getByLabelText('Kanal Pengiriman'), { target: { value: 'push' } });

    fireEvent.click(screen.getByRole('button', { name: 'Kirim Notifikasi' }));

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 'stu-1',
          student_name: 'Rafi Pratama',
          guardian_phone: '081299988877',
          attendance_status: 'terlambat',
          channel: 'push',
        })
      );
    });

    // Verifikasi PermissionGate menyembunyikan tombol tulis untuk user read-only
    vi.spyOn(absensiApi, 'listEventLogs').mockResolvedValue([
      {
        id: 'ev-1',
        event_name: 'Upacara Senin',
        event_date: '2026-12-07',
        total_participants: 400,
        present_count: 395,
        absent_count: 5,
      },
    ]);
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-reader',
        username: 'wali_reader',
        roles: ['guardian'],
        permissions: ['academic.attendance.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    rerender(<AbsensiSubmoduleWorkspace submoduleSlug="kegiatan" />);
    expect(await screen.findByText('Upacara Senin')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tambah / Catat' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus Upacara Senin' })).not.toBeInTheDocument();
  });

  it('mendukung edit dan hapus kegiatan dengan ConfirmDialog', async () => {
    vi.spyOn(absensiApi, 'listEventLogs').mockResolvedValue([
      {
        id: 'ev-1',
        event_name: 'Upacara Senin',
        event_date: '2026-12-07',
        total_participants: 400,
        present_count: 390,
        absent_count: 10,
      },
    ]);
    const updateSpy = vi.spyOn(absensiApi, 'updateEventLog').mockResolvedValue({
      id: 'ev-1',
      event_name: 'Upacara Senin',
      event_date: '2026-12-07',
      total_participants: 400,
      present_count: 398,
      absent_count: 2,
    });
    const deleteSpy = vi.spyOn(absensiApi, 'deleteEventLog').mockResolvedValue(undefined);

    render(<AbsensiSubmoduleWorkspace submoduleSlug="kegiatan" />);
    expect(await screen.findByText('Upacara Senin')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Upacara Senin' }));
    expect(screen.getByText('Edit Absensi Kegiatan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('ev-1', expect.objectContaining({ total_participants: 400 }));
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Upacara Senin' }));
    expect(await screen.findByText('Konfirmasi Hapus Data Absensi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('ev-1');
    });
  });
});
