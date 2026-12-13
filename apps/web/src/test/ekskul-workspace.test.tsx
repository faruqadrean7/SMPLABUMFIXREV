import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EkskulSubmoduleWorkspace } from '@/features/ekstrakurikuler/ekskul-submodule-workspace';
import { ekskulApi, EkskulLookupData, EkskulSummary } from '@/features/ekstrakurikuler/ekskul-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary: EkskulSummary = {
  extracurriculars_total: 2,
  extracurriculars_active: 2,
  coaches_assigned_total: 1,
  members_active_total: 1,
  ungraded_members_total: 1,
  journals_total: 2,
  achievements_total: 1,
};

const mockLookups: EkskulLookupData = {
  extracurriculars: [
    {
      id: 'ek-1',
      name: 'Pramuka Inti',
      category: 'kepanduan',
      coach_id: 'tch-1',
      schedule_day: 'Jumat',
      schedule_time: '15:00',
      quota: 30,
      is_active: true,
      active_members_count: 1,
      available_quota: 29,
      coach: { id: 'tch-1', full_name: 'Ibu Ratna Fiktif' },
    },
  ],
  coaches: [
    { id: 'tch-1', full_name: 'Ibu Ratna Fiktif' },
    { id: 'tch-2', full_name: 'Pak Budi Fiktif' },
  ],
  students: [
    { id: 'stu-1', nis: '202613001', full_name: 'Dimas Pratama Fiktif', class_name: 'VII-A' },
  ],
};

describe('Modul 13 Ekstrakurikuler UI Workspace', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-ekskul-1',
        username: 'ekskulsmplab',
        roles: ['ekstrakurikuler_staff'],
        permissions: ['ekstrakurikuler.manage', 'student.point.write'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(ekskulApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(ekskulApi, 'getLookups').mockResolvedValue(mockLookups);
  });

  it('menolak akses jika pengguna tidak punya permission ekstrakurikuler', () => {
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

    render(<EkskulSubmoduleWorkspace submoduleSlug="pembina-anggota" />);
    expect(screen.getByText(/Akses Modul Ekstrakurikuler Dibatasi/i)).toBeInTheDocument();
  });

  it('merender daftar pembina & anggota, ganti pembina, dan hapus anggota via ConfirmDialog', async () => {
    vi.spyOn(ekskulApi, 'listMembers').mockResolvedValue([
      {
        id: 'mem-1',
        extracurricular_id: 'ek-1',
        student_id: 'stu-1',
        role: 'ketua',
        status: 'aktif',
        final_grade: null,
        extracurricular: { id: 'ek-1', name: 'Pramuka Inti', category: 'kepanduan' },
        student: { id: 'stu-1', nis: '202613001', full_name: 'Dimas Pratama Fiktif' },
      },
    ]);
    const coachSpy = vi.spyOn(ekskulApi, 'updateBranchCoach').mockResolvedValue(mockLookups.extracurriculars[0]);
    const deleteSpy = vi.spyOn(ekskulApi, 'deleteMember').mockResolvedValue();

    render(<EkskulSubmoduleWorkspace submoduleSlug="pembina-anggota" />);

    await waitFor(() => {
      expect(screen.getByTestId('kpi-branches')).toHaveTextContent('2 / 2');
    });

    fireEvent.click(screen.getByRole('button', { name: /Ubah pembina Pramuka Inti/i }));
    fireEvent.change(screen.getByLabelText(/Pilih pembina Pramuka Inti/i), { target: { value: 'tch-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(coachSpy).toHaveBeenCalledWith('ek-1', { coach_id: 'tch-2' });
    });

    fireEvent.click(screen.getByRole('button', { name: /Hapus anggota 202613001/i }));
    await waitFor(() => {
      expect(screen.getByText('Hapus Anggota Ekstrakurikuler')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('mem-1');
    });
  });

  it('mengirim roll-call records terstruktur pada submodul jadwal-presensi', async () => {
    vi.spyOn(ekskulApi, 'listJournals').mockResolvedValue([]);
    vi.spyOn(ekskulApi, 'listMembers').mockResolvedValue([
      {
        id: 'mem-1',
        extracurricular_id: 'ek-1',
        student_id: 'stu-1',
        role: 'anggota',
        status: 'aktif',
        student: { id: 'stu-1', nis: '202613001', full_name: 'Dimas Pratama Fiktif' },
      },
    ]);
    const createJournalSpy = vi.spyOn(ekskulApi, 'createJournal').mockResolvedValue({
      id: 'jur-1',
      extracurricular_id: 'ek-1',
      session_date: '2026-12-13',
      start_time: '15:00',
      end_time: '17:00',
      activity: 'Latihan Pionering',
      attendance: { present_count: 1, records: [{ student_id: 'stu-1', status: 'hadir' }] },
    });

    render(<EkskulSubmoduleWorkspace submoduleSlug="jadwal-presensi" />);

    await waitFor(() => {
      expect(screen.getByLabelText('Ekstrakurikuler')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Ekstrakurikuler'), { target: { value: 'ek-1' } });
    await waitFor(() => {
      expect(screen.getByLabelText('Presensi Dimas Pratama Fiktif')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Materi \/ Agenda Latihan/i), {
      target: { value: 'Latihan Pionering' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Simpan Jadwal & Presensi/i }));

    await waitFor(() => {
      expect(createJournalSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          extracurricular_id: 'ek-1',
          activity: 'Latihan Pionering',
          present_count: 1,
          records: [{ student_id: 'stu-1', status: 'hadir' }],
        }),
      );
    });
  });

  it('membuka pratinjau piagam sertifikat dan mengubah predikat E-Rapor di penilaian-sertifikat', async () => {
    vi.spyOn(ekskulApi, 'listAchievements').mockResolvedValue([
      {
        id: 'ach-1',
        extracurricular_id: 'ek-1',
        student_id: 'stu-1',
        title: 'Juara 1 Pionering',
        level: 'kota',
        grade: 'A',
        certificate_number: 'SERT/2026/001',
        issued_date: '2026-12-05',
        extracurricular: { id: 'ek-1', name: 'Pramuka Inti' },
        student: { id: 'stu-1', nis: '202613001', full_name: 'Dimas Pratama Fiktif' },
      },
    ]);
    vi.spyOn(ekskulApi, 'listMembers').mockResolvedValue([
      {
        id: 'mem-1',
        extracurricular_id: 'ek-1',
        student_id: 'stu-1',
        role: 'anggota',
        status: 'aktif',
        final_grade: null,
        extracurricular: { id: 'ek-1', name: 'Pramuka Inti', category: 'kepanduan' },
        student: { id: 'stu-1', nis: '202613001', full_name: 'Dimas Pratama Fiktif' },
      },
    ]);
    const updateMemberSpy = vi.spyOn(ekskulApi, 'updateMember').mockResolvedValue({
      id: 'mem-1',
      extracurricular_id: 'ek-1',
      student_id: 'stu-1',
      role: 'anggota',
      status: 'aktif',
      final_grade: 'A',
    });

    render(<EkskulSubmoduleWorkspace submoduleSlug="penilaian-sertifikat" />);

    await waitFor(() => {
      expect(screen.getByText(/Juara 1 Pionering/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Nilai rapor 202613001/i), { target: { value: 'A' } });
    await waitFor(() => {
      expect(updateMemberSpy).toHaveBeenCalledWith('mem-1', { final_grade: 'A' });
    });

    fireEvent.click(screen.getByRole('button', { name: /Cetak sertifikat Juara 1 Pionering/i }));
    await waitFor(() => {
      expect(screen.getByText(/Piagam Penghargaan Ekstrakurikuler/i)).toBeInTheDocument();
    });
  });
});
