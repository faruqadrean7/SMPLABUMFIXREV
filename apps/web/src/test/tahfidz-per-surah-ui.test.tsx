import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as StudentDataHooks from '@/lib/use-student-data';
import * as GuardianContext from '@/lib/guardian-context';
import * as GuardianDataHooks from '@/lib/use-guardian-data';
import * as TeacherProgramHooks from '@/lib/use-teacher-program-data';
import { TahfidzWidget } from '@/features/portal/student-programs/tahfidz-widget';
import StudentHafalanPage from '@/app/(portal)/portal/siswa/hafalan/page';
import OrtuNilaiPage from '@/app/(portal)/portal/ortu/nilai/page';
import { TahfidzAssessmentPanel } from '@/features/portal/guru/tahfidz-assessment-panel';
import { ReportCardModal } from '@/features/academic/report-cards/report-card-modal';
import { canManageTahfidz } from '@/lib/rbac/evaluator';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/ui/toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe('Tahfidz Per Surah, Mutabaah Controls, Portal Siswa/Ortu, & E-Rapor Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('TahfidzWidget mendukung kontrol Mutabaah harian (sholat +/-, tilawah, dhuha, tahajud) dan submit ke API', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({});
    vi.spyOn(StudentDataHooks, 'useSubmitMutabaah').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as any);
    vi.spyOn(StudentDataHooks, 'useProgramMaterials').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);
    vi.spyOn(StudentDataHooks, 'useProgramTasks').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);
    vi.spyOn(StudentDataHooks, 'useProgramTargets').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);

    render(
      <TahfidzWidget
        profile={{
          current_juz: 2,
          target_juz: 5,
          current_surah: 'An-Naba',
          last_tasmi_grade: 'Mumtaz',
          tasmi_evaluator: 'Ust. Ahmad',
          mutabaah_today: { sholat_fardhu: 3, tilawah_pages: 2, dhuha: false, tahajud: false },
        }}
      />
    );

    fireEvent.click(screen.getByLabelText('Tambah Sholat Fardhu'));
    fireEvent.change(screen.getByLabelText('Halaman Tilawah'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: /Dhuha/i }));
    fireEvent.click(screen.getByRole('button', { name: /Update Mutabaah/i }));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({
        sholat_fardhu: 4,
        tilawah_pages: 6,
        dhuha: true,
        tahajud: false,
      });
    });
  });

  it('StudentHafalanPage menampilkan nilai Tahfidz per surah dan catatan progres hafalan pembina', () => {
    vi.spyOn(StudentDataHooks, 'useStudentDashboard').mockReturnValue({
      data: {
        programType: 'tahfidz',
        programProfile: {
          current_juz: 2,
          target_juz: 5,
          current_surah: 'An-Naba',
          last_tasmi_grade: 'Mumtaz',
          tasmi_evaluator: 'Ust. Ahmad Fauzi',
        },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.spyOn(StudentDataHooks, 'useStudentTahfidz').mockReturnValue({
      data: {
        program_type: 'tahfidz',
        profile: { progress_summary: 'Hafalan lancar & tajwid tertata.' },
        stats: { current_juz: 2, target_juz: 5, average_score: 90, total_records: 1, distinct_surahs: 1 },
        records: [
          {
            id: 'rec-1',
            juz_number: 30,
            surah_name: 'An-Naba',
            ayah_range: 'Utuh',
            assessment_type: 'tasmi',
            score: 90,
            predicate: 'Mumtaz',
            progress_note: 'Makhraj baik tanpa jeda',
            assessed_at: '2026-11-20',
            grader_name: 'Ust. Ahmad Fauzi',
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.spyOn(StudentDataHooks, 'useProgramMaterials').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);
    vi.spyOn(StudentDataHooks, 'useProgramTasks').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);
    vi.spyOn(StudentDataHooks, 'useProgramTargets').mockReturnValue({ data: { data: [] }, isLoading: false, isError: false } as any);

    renderWithQuery(<StudentHafalanPage />);

    expect(screen.getByText(/Penilaian Hafalan Per Surah/i)).toBeTruthy();
    expect(screen.getByText('Hafalan lancar & tajwid tertata.')).toBeTruthy();
    expect(screen.getAllByText(/An-Naba/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Mumtaz/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Makhraj baik tanpa jeda')).toBeTruthy();
  });

  it('OrtuNilaiPage menampilkan tab Capaian Tahfidz saat anak beralur tahfidz', async () => {
    vi.spyOn(GuardianContext, 'useGuardian').mockReturnValue({
      guardian: { children: [{ id: 'child-1', name: 'Zaidan', class_name: 'VII-Tahfidz' }] },
      activeChild: { id: 'child-1', name: 'Zaidan', class_name: 'VII-Tahfidz' },
      activeChildId: 'child-1',
      setActiveChildId: vi.fn(),
      activeGrades: [],
      isLoading: false,
      isError: false,
      refetchAll: vi.fn(),
    } as any);

    vi.spyOn(GuardianDataHooks, 'useChildTahfidz').mockReturnValue({
      data: {
        program_type: 'tahfidz',
        profile: { progress_summary: 'Perkembangan Juz 30 sangat baik.' },
        stats: { current_juz: 1, target_juz: 5, average_score: 92, total_records: 1, distinct_surahs: 1 },
        records: [
          {
            id: 'rec-2',
            juz_number: 30,
            surah_name: 'An-Naziat',
            assessment_type: 'tasmi',
            score: 92,
            predicate: 'Mumtaz',
            progress_note: 'Mutqin ayat 1-46',
            assessed_at: '2026-11-22',
            grader_name: 'Ust. Ahmad',
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    render(<OrtuNilaiPage />);

    const tabBtn = screen.getByRole('button', { name: /Capaian Tahfidz/i });
    fireEvent.click(tabBtn);

    await waitFor(() => {
      expect(screen.getByText('An-Naziat')).toBeTruthy();
      expect(screen.getByText('Mutqin ayat 1-46')).toBeTruthy();
    });
  });

  it('TahfidzAssessmentPanel memungkinkan guru menambah nilai per surah dengan preview predikat otomatis', async () => {
    const createMutate = vi.fn().mockResolvedValue({});
    vi.spyOn(TeacherProgramHooks, 'useTeacherTahfidzStudents').mockReturnValue({
      data: [
        {
          id: 'stu-1',
          nis: '20267001',
          full_name: 'Zaidan Al-Hafiz',
          class_name: 'VII-Tahfidz',
          program_type: 'tahfidz',
          profile: { target_juz: 5, current_juz: 1 },
        },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.spyOn(TeacherProgramHooks, 'useTeacherTahfidzRecords').mockReturnValue({
      data: { data: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.spyOn(TeacherProgramHooks, 'useCreateTahfidzRecord').mockReturnValue({ mutateAsync: createMutate, isPending: false } as any);
    vi.spyOn(TeacherProgramHooks, 'useUpdateTahfidzRecord').mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    vi.spyOn(TeacherProgramHooks, 'useDeleteTahfidzRecord').mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    vi.spyOn(TeacherProgramHooks, 'useUpsertTahfidzProfile').mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);

    render(<TahfidzAssessmentPanel />);

    fireEvent.click(screen.getByRole('button', { name: /Tambah Nilai Surah/i }));
    fireEvent.change(screen.getByPlaceholderText(/Contoh: An-Naba/i), { target: { value: 'Abasa' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan Nilai Surah/i }));

    await waitFor(() => {
      expect(createMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 'stu-1',
          surah_name: 'Abasa',
          score: 90,
          assessment_type: 'tasmi',
        })
      );
    });
  });

  it('ReportCardModal menampilkan bagian Capaian Tahfidz Al-Quran (Per Surah) & catatan pembina', () => {
    render(
      <ReportCardModal
        isOpen
        onClose={vi.fn()}
        report={{
          id: 'rc-thf',
          student_id: 'stu-1',
          semester_id: 'sem-1',
          verify_token: 'TOKEN-THF-1',
          status: 'terbit',
          data_snapshot: {
            student: { id: 'stu-1', full_name: 'Zaidan', nis: '2026', class_name: 'VII-Tahfidz' },
            semester: { id: 'sem-1', name: 'Ganjil 2026/2027', academic_year: '2026/2027' },
            subjects: [],
            attendance: { hadir: 95, sakit: 0, izin: 0, alpa: 0, percentage: 100 },
            extracurriculars: [],
            tahfidz: {
              target_juz: 5,
              current_juz: 2,
              last_tasmi_grade: 'Mumtaz',
              progress_note: 'Konsisten murajaah setiap pagi.',
              total_surahs: 1,
              surahs: [
                {
                  id: 's1',
                  juz_number: 30,
                  surah_name: 'An-Naba',
                  ayah_range: 'Utuh',
                  assessment_type: 'tasmi',
                  score: 90,
                  predicate: 'Mumtaz',
                  progress_note: 'Lancar mutqin.',
                },
              ],
            },
          },
        } as any}
      />
    );

    expect(screen.getByText(/Capaian Tahfidz Al-Qur'an \(Per Surah\)/i)).toBeTruthy();
    expect(screen.getByText('An-Naba')).toBeTruthy();
    expect(screen.getByText('Lancar mutqin.')).toBeTruthy();
    expect(screen.getByText(/Konsisten murajaah setiap pagi/i)).toBeTruthy();
  });

  it('canManageTahfidz mengizinkan Guru Khusus Tahfidz/Admin dan menolak guru reguler meski punya program.manage', () => {
    expect(
      canManageTahfidz({
        roles: ['teacher'],
        permissions: ['program.manage', 'academic.grade.write'],
        profile: { type: 'teacher', position: 'Guru Matematika' },
      } as any)
    ).toBe(false);

    expect(
      canManageTahfidz({
        roles: ['teacher', 'tahfidz_teacher'],
        permissions: ['program.manage', 'tahfidz.manage'],
        profile: { type: 'teacher', position: 'Guru Tahfidz', isTahfidzTeacher: true },
      } as any)
    ).toBe(true);

    expect(
      canManageTahfidz({
        roles: ['teacher'],
        permissions: [],
        profile: { type: 'teacher', isTahfidzTeacher: true },
      } as any)
    ).toBe(true);

    expect(
      canManageTahfidz({
        roles: ['super_admin'],
        permissions: [],
        profile: {},
      } as any)
    ).toBe(true);
  });
});
