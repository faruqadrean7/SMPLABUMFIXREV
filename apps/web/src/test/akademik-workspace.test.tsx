import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AkademikSubmoduleWorkspace } from '@/features/akademik/akademik-submodule-workspace';
import { akademikApi } from '@/features/akademik/akademik-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  active_curriculums: 1,
  total_curriculums: 2,
  total_subjects: 12,
  total_teaching_assignments: 24,
  homeroom_classes: 6,
  assigned_homerooms: 5,
  learning_outcomes_count: 18,
  calendar_events_count: 10,
  approved_modules_count: 7,
  draft_modules_count: 2,
  scheduled_assessments_count: 3,
};

describe('Modul 04 Akademik & Kurikulum Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-akd-1',
        username: 'akademiksmplab',
        roles: ['admin_kurikulum'],
        permissions: [
          'master.academic_year.manage',
          'master.class.manage',
          'master.subject.manage',
          'academic.schedule.manage',
          'academic.schedule.read',
          'academic.grade.read',
          'academic.grade.write',
        ],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(akademikApi, 'getSummary').mockResolvedValue(mockSummary);
    vi.spyOn(akademikApi, 'listSubjectsLookup').mockResolvedValue([
      { id: 'sub-1', code: 'MTK', name: 'Matematika' },
    ]);
    vi.spyOn(akademikApi, 'listTeachersLookup').mockResolvedValue([
      { id: 'tch-1', full_name: 'Ibu Ratna Dewi, M.Pd.', nip: '198001012005012002' },
    ]);
    vi.spyOn(akademikApi, 'listClassesLookup').mockResolvedValue([
      {
        id: 'cls-1',
        name: '7A',
        active_students_count: 30,
        academic_year: { id: 'ay-1', name: '2026/2027' },
        grade_level: { id: 'gl-1', name: 'Kelas 7' },
        homeroom_teacher: { id: 'tch-1', full_name: 'Ibu Ratna Dewi, M.Pd.' },
      },
    ]);
    vi.spyOn(akademikApi, 'listCurriculums').mockResolvedValue([]);
  });

  it('merender guru-pengampu dan wali-kelas dengan jumlah siswa serta jam per minggu', async () => {
    vi.spyOn(akademikApi, 'listTeachingAssignments').mockResolvedValue([
      {
        id: 'ta-1',
        hours_per_week: 6,
        subject: { id: 'sub-1', code: 'MTK', name: 'Matematika' },
        class: { id: 'cls-1', name: '7A', academic_year: { id: 'ay-1', name: '2026/2027' } },
        teacher: { id: 'tch-1', full_name: 'Ibu Ratna Dewi, M.Pd.' },
        semester: { id: 'sem-1', name: 'Ganjil' },
      },
    ]);

    const { rerender } = render(<AkademikSubmoduleWorkspace submoduleSlug="guru-pengampu" />);
    expect(await screen.findByText('6 JP')).toBeInTheDocument();
    expect(screen.getByText('Matematika')).toBeInTheDocument();

    vi.spyOn(akademikApi, 'listHomerooms').mockResolvedValue([
      {
        id: 'cls-1',
        name: '7A',
        active_students_count: 30,
        academic_year: { id: 'ay-1', name: '2026/2027' },
        grade_level: { id: 'gl-1', name: 'Kelas 7' },
        homeroom_teacher: { id: 'tch-1', full_name: 'Ibu Ratna Dewi, M.Pd.' },
      },
    ]);

    rerender(<AkademikSubmoduleWorkspace submoduleSlug="wali-kelas" />);
    expect(await screen.findByText('30 siswa')).toBeInTheDocument();
    expect(screen.getByText('Kelas 7')).toBeInTheDocument();
  });

  it('merender modul-ajar dengan aksi Setujui cepat dan ConfirmDialog untuk hapus', async () => {
    vi.spyOn(akademikApi, 'listLessonModules').mockResolvedValue([
      {
        id: 'mod-1',
        subject_id: 'sub-1',
        teacher_id: 'tch-1',
        title: 'Modul Ajar Bilangan Bulat',
        grade_level: 'Kelas 7',
        semester_label: 'Ganjil',
        status: 'draft',
        subject: { id: 'sub-1', name: 'Matematika' },
        teacher: { id: 'tch-1', full_name: 'Ibu Ratna Dewi, M.Pd.' },
      },
    ]);
    const approveSpy = vi.spyOn(akademikApi, 'updateLessonModule').mockResolvedValue({
      id: 'mod-1',
      title: 'Modul Ajar Bilangan Bulat',
      status: 'disetujui',
    });
    const deleteSpy = vi.spyOn(akademikApi, 'deleteLessonModule').mockResolvedValue(undefined);

    render(<AkademikSubmoduleWorkspace submoduleSlug="modul-ajar" />);

    expect(await screen.findByText('Modul Ajar Bilangan Bulat')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('mod-1', { status: 'disetujui' });
    });

    const row = screen.getByText('Modul Ajar Bilangan Bulat').closest('tr');
    const actionButtons = row?.querySelectorAll('button') ?? [];
    // Tombol: [Setujui, Edit, Hapus]
    fireEvent.click(actionButtons[actionButtons.length - 1]);

    expect(await screen.findByText('Konfirmasi Hapus Data Akademik')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('mod-1');
    });
  });

  it('merender uts-uas-asesmen lengkap dengan bobot nilai dan menyembunyikan mutasi tanpa izin', async () => {
    vi.spyOn(akademikApi, 'listAssessments').mockResolvedValue([
      {
        id: 'asmt-1',
        title: 'UTS Matematika Semester 1',
        assessment_type: 'uts',
        assessment_date: '2026-10-06',
        weight_percent: 30,
        status: 'terjadwal',
        subject: { id: 'sub-1', name: 'Matematika' },
        school_class: { id: 'cls-1', name: '7A' },
      },
    ]);

    const { rerender } = render(<AkademikSubmoduleWorkspace submoduleSlug="uts-uas-asesmen" />);
    expect(await screen.findByText('UTS Matematika Semester 1')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah Data' })).toBeInTheDocument();

    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-ro',
        username: 'guru_viewer',
        roles: ['teacher'],
        permissions: ['academic.schedule.read', 'academic.grade.read'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    rerender(<AkademikSubmoduleWorkspace submoduleSlug="uts-uas-asesmen" />);
    expect(screen.queryByRole('button', { name: 'Tambah Data' })).not.toBeInTheDocument();
  });
});
