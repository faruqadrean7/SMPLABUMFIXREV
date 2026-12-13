import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BkSubmoduleWorkspace } from '@/features/bk/bk-submodule-workspace';
import { bkApi } from '@/features/bk/bk-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  cases_total: 4,
  cases_active: 2,
  cases_by_domain: { Pribadi: 1, Sosial: 1, Belajar: 2, Karir: 0 },
  sessions_total: 5,
  sessions_individu: 4,
  sessions_kelompok: 1,
  follow_ups_monitoring: 1,
  follow_ups_completed: 2,
  parent_contacts_total: 3,
  home_visits_total: 1,
  open_early_warnings: 2,
  pending_counseling_requests: 1,
  pending_referrals: 1,
};

describe('Modul 09 BK Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-bk-1',
        username: 'bksmplab',
        roles: ['counselor'],
        permissions: ['counseling.case.read', 'counseling.case.write'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(bkApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(bkApi, 'listStudentsLookup').mockResolvedValue([
      {
        id: 'stu-1',
        nis: '26001',
        full_name: 'Budi Santoso',
        status: 'active',
        class_name: 'VII-A',
        guardian_name: 'Ibu Sari',
        guardian_phone: '081234567000',
      },
    ]);
  });

  it('merender penanganan-kasus dengan ringkasan POP BK, Tandai Selesai, dan ConfirmDialog hapus', async () => {
    vi.spyOn(bkApi, 'listCases').mockResolvedValue([
      {
        id: 'case-1',
        student_id: 'stu-1',
        counselor_id: 'u-bk-1',
        category: 'Belajar',
        status: 'aktif',
        summary_enc: 'Siswa kesulitan manajemen waktu belajar.',
        is_redacted: false,
        student: { id: 'stu-1', nis: '26001', full_name: 'Budi Santoso' },
        counselor: { id: 'u-bk-1', username: 'bksmplab' },
      },
    ]);
    const completeSpy = vi.spyOn(bkApi, 'updateCase').mockResolvedValue({
      id: 'case-1',
      student_id: 'stu-1',
      counselor_id: 'u-bk-1',
      category: 'Belajar',
      status: 'selesai',
    });
    const deleteSpy = vi.spyOn(bkApi, 'deleteCase').mockResolvedValue(undefined);

    render(<BkSubmoduleWorkspace submoduleSlug="penanganan-kasus" />);

    expect(await screen.findByText(/26001 — Budi Santoso/)).toBeInTheDocument();
    expect(screen.getByText(/Pribadi: 1 · Sosial: 1 · Belajar: 2 · Karir: 0/)).toBeInTheDocument();
    expect(screen.getByText('Siswa kesulitan manajemen waktu belajar.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tandai Selesai' }));
    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledWith('case-1', { status: 'selesai' });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus kasus Budi Santoso' }));
    expect(await screen.findByText('Konfirmasi Hapus Catatan BK')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('case-1');
    });
  });

  it('menyembunyikan kontrol tulis dan menampilkan catatan terenkripsi ter-masking untuk user read-only', async () => {
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-principal',
        username: 'kepsek',
        roles: ['principal'],
        permissions: ['counseling.case.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(bkApi, 'listSessions').mockResolvedValue([
      {
        id: 'ses-1',
        student_id: 'stu-1',
        session_type: 'individu',
        topic: 'Konseling Adaptasi',
        session_notes_enc: '[Terenkripsi - Khusus Guru BK]',
        is_redacted: true,
        session_date: '2026-12-10',
        counselor_name: 'bksmplab',
        status: 'selesai',
        student: { id: 'stu-1', nis: '26001', full_name: 'Budi Santoso' },
      },
    ]);

    render(<BkSubmoduleWorkspace submoduleSlug="konseling-individu-kelompok" />);

    expect(await screen.findByText('Konseling Adaptasi')).toBeInTheDocument();
    expect(screen.getByText('[Terenkripsi - Khusus Guru BK]')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tambah Catatan BK' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit sesi Konseling Adaptasi' })).not.toBeInTheDocument();
  });

  it('auto-fill nama wali murid pada komunikasi-orang-tua dan mendukung home_visit', async () => {
    vi.spyOn(bkApi, 'listParentContacts').mockResolvedValue([]);
    const createSpy = vi.spyOn(bkApi, 'createParentContact').mockResolvedValue({
      id: 'pc-1',
      student_id: 'stu-1',
      parent_name: 'Ibu Sari',
      contact_channel: 'home_visit',
      meeting_date: '2026-12-13',
      status: 'selesai',
    });

    render(<BkSubmoduleWorkspace submoduleSlug="komunikasi-orang-tua" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Tambah Catatan BK' }));
    fireEvent.change(screen.getByLabelText('Siswa Terkait'), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByLabelText('Jenis Layanan atau Kanal'), {
      target: { value: 'home_visit' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Terenkripsi' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 'stu-1',
          parent_name: 'Ibu Sari',
          contact_channel: 'home_visit',
        })
      );
    });
  });
});
