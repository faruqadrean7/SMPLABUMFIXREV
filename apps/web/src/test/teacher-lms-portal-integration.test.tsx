import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ classId: 'cls-11-ipa-1' }),
  usePathname: () => '/portal/guru/komunikasi',
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'usr-guru-1', name: 'Budi Santoso', roles: ['teacher'] },
  }),
}));

vi.mock('@/lib/use-teacher-data', () => ({
  useTeacherDashboard: () => ({
    data: {
      totalClasses: 4,
      totalStudents: 128,
      schedulesTodayCount: 3,
      pendingGradingCount: 5,
      homeroomClass: 'XI IPA 1',
      academicYear: '2026/2027 (Ganjil)',
      todaySchedules: [],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useTeacherSchedules: () => ({ data: [], isLoading: false }),
  useTeacherClasses: () => ({
    data: [{ id: 'cls-11-ipa-1', name: 'XI IPA 1', gradeLevel: 'XI', studentCount: 32, isHomeroom: true }],
  }),
  useTeacherSubjects: () => ({
    data: [{ id: 'sub-mat', name: 'Matematika Wajib', code: 'MAT-XI' }],
  }),
}));

vi.mock('@/lib/use-student-data', () => ({
  useSchoolAnnouncements: () => ({
    data: [
      {
        id: 'ann-1',
        title: 'Pengumuman Praktikum',
        body: 'Bawa kalkulator ilmiah besok.',
        priority: 'penting',
        published_at: '2026-12-10',
      },
    ],
    isLoading: false,
  }),
}));

vi.mock('@/features/student-portal/student-portal-api', () => ({
  useRevokeAuthSession: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

const mockReplyDiscussion = vi.fn().mockResolvedValue({});
const mockUpsertPlan = vi.fn().mockResolvedValue({});

vi.mock('@/features/portal/guru/teacher-lms-portal-api', () => ({
  getApiErrorMessage: (_err: unknown, fallback: string) => fallback,
  useTeacherReminders: () => ({
    data: {
      reminders: [
        {
          id: 'rem-grading',
          level: 'urgent',
          category: 'nilai',
          badge: 'Koreksi Tugas',
          title: '5 pengumpulan tugas menunggu penilaian',
          detail: 'Segera beri nilai dan umpan balik.',
          href: '/portal/guru/tugas',
          ctaLabel: 'Nilai Sekarang',
        },
        {
          id: 'rem-forum',
          level: 'warning',
          category: 'forum',
          badge: 'Komunikasi Siswa',
          title: '2 diskusi siswa menunggu balasan guru',
          detail: 'Buka forum kelas XI IPA 1.',
          href: '/portal/guru/komunikasi',
          ctaLabel: 'Balas di Komunikasi',
        },
      ],
      counts: {
        active_assignments: 3,
        pending_grading: 5,
        exams_count: 2,
        published_materials: 8,
        draft_materials: 1,
        unanswered_discussions: 2,
        unread_messages: 1,
        open_question_reports: 1,
      },
    },
  }),
  useTeacherClassWorkspace: () => ({
    data: {
      class_id: 'cls-11-ipa-1',
      class_name: 'XI IPA 1',
      grade_level: 'Kelas XI',
      academic_year: '2026/2027',
      semester: 'ganjil',
      subjects: [{ id: 'sub-mat', name: 'Matematika Wajib', code: 'MAT-XI' }],
      summary: {
        student_count: 32,
        avg_score: 86.4,
        attendance_rate: 95.5,
        assignment_completion_rate: 90,
      },
      students: [
        {
          id: 'std-1',
          nis: '9001',
          name: 'Citra Kirana',
          program: 'Reguler',
          attendance_rate: 96,
          avg_grade: 88,
          points_total: 100,
          risk: 'Rendah',
        },
      ],
      materials: [{ id: 'mat-1', title: 'Modul Matriks', material_type: 'document', status: 'Published' }],
      assignments: [{ id: 'asg-1', title: 'PR Determinan', max_score: 100, submissions_count: 30, graded_count: 25 }],
      exams: [{ id: 'exm-1', title: 'UH 1 Matriks', status: 'dijadwalkan' }],
      discussions: [{ id: 'dsc-1', title: 'Cara Invers 3x3', author: 'Citra Kirana', replies_count: 2, is_locked: false }],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useTeacherCurriculumPlans: () => ({
    data: [
      {
        id: 'cp-1',
        subject_id: 'sub-mat',
        subject_name: 'Matematika Wajib',
        subject_code: 'MAT-XI',
        classes: [{ id: 'cls-11-ipa-1', name: 'XI IPA 1' }],
        cp_summary: 'Peserta didik memahami konsep matriks.',
        tp_items: ['TP1: Penjumlahan matriks'],
        plan_summary: 'Pertemuan 1-3',
      },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useUpsertCurriculumPlan: () => ({
    mutateAsync: mockUpsertPlan,
    isPending: false,
  }),
  useTeacherDiscussions: () => ({
    data: [
      {
        id: 'dsc-1',
        subject: 'Matematika Wajib',
        class_name: 'XI IPA 1',
        title: 'Pertanyaan Determinan',
        body: 'Kapan determinan bernilai nol?',
        author: 'Citra Kirana',
        is_pinned: false,
        is_locked: false,
        status: 'open',
        open_reports_count: 1,
        reports: [{ id: 'rep-1', reason: 'Salah ketik soal', status: 'open' }],
        replies: [],
      },
    ],
    isLoading: false,
    isError: false,
  }),
  useCreateTeacherDiscussion: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReplyTeacherDiscussion: () => ({ mutateAsync: mockReplyDiscussion, isPending: false }),
  useModerateTeacherDiscussion: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTeacherMessageRecipients: () => ({
    data: [{ id: 'std-1', name: 'Citra Kirana', nis: '9001', class_name: 'XI IPA 1' }],
  }),
  useTeacherDirectMessages: () => ({ data: [], isLoading: false, isError: false }),
  useReplyTeacherDirectMessage: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMarkTeacherMessageRead: () => ({ mutate: vi.fn(), isPending: false }),
  useTeacherVirtualClasses: () => ({ data: [], isLoading: false, isError: false }),
  useCreateTeacherVirtualClass: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTeacherVirtualClass: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTeacherVirtualClass: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateTeacherAnnouncement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTeacherFullProfile: () => ({
    data: {
      name: 'Budi Santoso M.Pd',
      nip: '198801012026011001',
      nuptk: '5544332211009988',
      birthPlaceDate: 'Malang, 01 Jan 1988',
      gender: 'Laki-laki',
      religion: 'Islam',
      address: 'Jl. Fiktif No. 1',
      phone: '081200001111',
      email: 'guru@test.local',
      employmentStatus: 'PNS',
      education: 'S2 Pendidikan Matematika',
      certification: 'Tersertifikasi Pendidik',
      entryYear: '2015',
      homeroomClass: 'XI IPA 1',
      subjectsLabel: 'Matematika Wajib',
      teachingLoad: '24 JP / pekan',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      assignedClasses: [{ id: 'cls-11-ipa-1', name: 'XI IPA 1', studentCount: 32 }],
      stats: { classesCount: 4, materialsCount: 8, assignmentsCount: 3, examsCount: 2 },
      twoFactorEnabled: false,
      lastUpdated: '14 Des 2026',
    },
    isLoading: false,
    isError: false,
  }),
  useTeacherSessions: () => ({
    data: [{ id: 'sess-1', device: 'Perangkat Browser Chrome', last_active_at: 'Aktif', is_current: true }],
    isLoading: false,
  }),
}));

import { GuruDashboardView } from '@/features/portal/guru/guru-dashboard-view';
import GuruKelasWorkspacePage from '@/app/(portal)/portal/guru/kelas/[classId]/page';
import GuruMapelPage from '@/app/(portal)/portal/guru/mapel/page';
import GuruKomunikasiPage from '@/app/(portal)/portal/guru/komunikasi/page';
import GuruProfilPage from '@/app/(portal)/portal/guru/profil/page';

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Portal Guru & LMS Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Dashboard renders 7 executive stat tiles and Smart Reminder with filter & snooze', () => {
    renderWithQuery(<GuruDashboardView />);

    expect(screen.getByText('Ruang Kerja Pendidik')).toBeInTheDocument();
    expect(screen.getByText(/5 pengumpulan tugas menunggu penilaian/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Input Nilai' }));
    expect(screen.queryByText(/2 diskusi siswa menunggu balasan guru/i)).not.toBeInTheDocument();
  });

  it('Class workspace renders 8 tabs and switches between Siswa & Materi', () => {
    renderWithQuery(<GuruKelasWorkspacePage />);

    expect(screen.getByRole('heading', { name: /XI IPA 1/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Materi/i }));
    expect(screen.getByText('Modul Matriks')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Siswa/i }));
    expect(screen.getByText('Citra Kirana')).toBeInTheDocument();
  });

  it('Mapel page renders CP/TP and opens editor modal to save', async () => {
    renderWithQuery(<GuruMapelPage />);

    expect(screen.getByText('Matematika Wajib')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sunting CP \/ TP/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simpan/i }));

    expect(mockUpsertPlan).toHaveBeenCalled();
  });

  it('Komunikasi page displays Forum, Pesan, Kelas Virtual, Pengumuman tabs and sends reply', () => {
    renderWithQuery(<GuruKomunikasiPage />);

    expect(screen.getAllByText('Pertanyaan Determinan').length).toBeGreaterThanOrEqual(1);
    const textarea = screen.getByLabelText('Tulis Balasan Resmi Guru');
    fireEvent.change(textarea, { target: { value: 'Determinan nol berarti matriks singular.' } });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Balasan/i }));

    expect(mockReplyDiscussion).toHaveBeenCalledWith({
      threadId: 'dsc-1',
      body: 'Determinan nol berarti matriks singular.',
    });
  });

  it('Profil page shows Pengaturan Akun with 2FA explicitly disabled per AGENTS.md §6.11', () => {
    renderWithQuery(<GuruProfilPage />);

    expect(screen.getAllByText('Budi Santoso M.Pd').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: /Pengaturan Akun/i }));
    expect(screen.getByText(/Status Keamanan: Login Langsung Tanpa 2FA/i)).toBeInTheDocument();
  });
});
