import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StudentDashboardView } from '@/features/portal/student-dashboard-view';
import StudentPembelajaranPage from '@/app/(portal)/portal/siswa/pembelajaran/page';
import StudentDiskusiPage from '@/app/(portal)/portal/siswa/diskusi/page';
import StudentKehadiranPage from '@/app/(portal)/portal/siswa/kehadiran/page';
import StudentPerpustakaanPage from '@/app/(portal)/portal/siswa/perpustakaan/page';
import StudentDokumenPage from '@/app/(portal)/portal/siswa/dokumen/page';
import StudentPlannerCatatanPage from '@/app/(portal)/portal/siswa/planner-catatan/page';
import StudentKelasVirtualPage from '@/app/(portal)/portal/siswa/kelas-virtual/page';
import StudentProfilPage from '@/app/(portal)/portal/siswa/profil/page';
import * as studentData from '@/lib/use-student-data';
import * as studentPortalApi from '@/features/student-portal/student-portal-api';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'u-stu-1', username: 'siswa_test', full_name: 'Ahmad Fikri', roles: ['student'] },
    isAuthenticated: true,
    isLoading: false,
  }),
}));

vi.mock('@/components/ui/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('SIS-LMS-INTEGRATION: Portal Siswa & LMS Terpadu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(studentData, 'useStudentDashboard').mockReturnValue({
      data: {
        id: 'stu-1',
        name: 'Ahmad Fikri',
        nis: '262708001',
        nisn: '0099887701',
        className: 'VIII-A',
        programType: 'reguler',
        programBadge: 'Siswa Program Reguler',
        programProfile: {},
        photoFileId: null,
        photoUrl: null,
        todaySchedule: [
          {
            id: 'sch-1',
            dayOfWeek: 1,
            dayName: 'Senin',
            startTime: '07:30',
            endTime: '08:50',
            subjectName: 'Matematika',
            teacherName: 'Pak Budi',
            roomName: 'Ruang VIII-A',
          },
        ],
        upcomingExams: [],
        attendanceRate: 96,
        totalAchievements: 2,
        weeklyGoalPercent: 75,
        streakDays: 5,
        activityPoints: 120,
        newMaterialsCount: 4,
        unreadDiscussionsCount: 2,
        lateTasksCount: 1,
        overallGradeAvg: 88.5,
        materialCompletionRate: 80,
        learningTrend: [
          { month: 'Okt', score: 84 },
          { month: 'Nov', score: 88.5 },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.spyOn(studentData, 'useStudentTasks').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.spyOn(studentData, 'useSchoolAnnouncements').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
  });

  it('merender Dashboard Siswa dengan 6 tile aktivitas dan target mingguan', () => {
    renderWithQuery(<StudentDashboardView />);
    expect(screen.getByText(/Halo, Ahmad!/i)).toBeInTheDocument();
    expect(screen.getByText(/Ahmad Fikri/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Target Belajar Mingguan/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Tugas aktif')).toBeInTheDocument();
    expect(screen.getByText(/Tugas terlambat/i)).toBeInTheDocument();
    expect(screen.getByText(/Materi baru/i)).toBeInTheDocument();
    expect(screen.getByText(/Diskusi baru/i)).toBeInTheDocument();
  });

  it('merender Pembelajaran Saya dengan kartu mata pelajaran', () => {
    vi.spyOn(studentPortalApi, 'useStudentCourses').mockReturnValue({
      data: [
        {
          id: 'sub-1',
          subjectId: 'sub-1',
          code: 'MTK-8',
          name: 'Matematika',
          category: 'Wajib',
          jp: '4 JP/minggu',
          teacher: 'Pak Budi',
          className: 'VIII-A',
          semester: 'Ganjil',
          description: 'Aljabar',
          lastActivity: 'Hari ini',
          totalMaterials: 4,
          completedMaterials: 2,
          progressPercent: 50,
          taskCount: 2,
        },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithQuery(<StudentPembelajaranPage />);
    expect(screen.getByText('Matematika')).toBeInTheDocument();
    expect(screen.getByText(/50% selesai/i)).toBeInTheDocument();
  });

  it('merender Diskusi & Pesan dengan kebijakan pesan terbatas guru/BK', () => {
    vi.spyOn(studentPortalApi, 'useStudentDiscussions').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.spyOn(studentPortalApi, 'useStudentCourses').mockReturnValue({ data: [] } as any);
    vi.spyOn(studentPortalApi, 'useStudentDirectMessages').mockReturnValue({
      data: { threads: [], recipients: [] },
      isLoading: false,
    } as any);

    renderWithQuery(<StudentDiskusiPage />);
    fireEvent.click(screen.getByRole('button', { name: /Pesan Pribadi ke Guru/i }));
    expect(screen.getByText(/bukan chat bebas antarsiswa/i)).toBeInTheDocument();
  });

  it('merender Kehadiran & Heatmap, Perpustakaan, Dokumen, Planner, Kelas Virtual & Profil tanpa 2FA', () => {
    vi.spyOn(studentPortalApi, 'useStudentAttendance').mockReturnValue({
      data: {
        month: 'Desember 2026',
        summary: { hadir: 12, sakit: 1, izin: 0, alpa: 0, terlambat: 0, persentase: 92.3 },
        calendarDays: [{ day: 1, date: '2026-12-01', status: 'H' }],
        dailyLogs: [],
        permissionRequests: [],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    renderWithQuery(<StudentKehadiranPage />);
    expect(screen.getByText(/Heatmap Kehadiran/i)).toBeInTheDocument();

    vi.spyOn(studentPortalApi, 'useStudentLibrary').mockReturnValue({
      data: {
        books: [{ id: 'b-1', title: 'Atlas Sains', author: 'Tim', category: 'Sains', format: 'E-Book', available: true }],
        loans: [],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    renderWithQuery(<StudentPerpustakaanPage />);
    expect(screen.getByText('Atlas Sains')).toBeInTheDocument();

    vi.spyOn(studentPortalApi, 'useStudentDocuments').mockReturnValue({
      data: {
        documents: [{ id: 'd-1', name: 'Kartu Keluarga', type: 'Sensitif', issued: '2026', status: 'Terbatas', restricted: true }],
        digitalCard: { name: 'Ahmad Fikri', nis: '262708001', nisn: '009', className: 'VIII-A', academicYear: '2026/2027', qrCodeToken: 'SL-1', schoolName: 'SMP Lab' },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    renderWithQuery(<StudentDokumenPage />);
    expect(screen.getByText('Kartu Keluarga')).toBeInTheDocument();

    vi.spyOn(studentPortalApi, 'useStudentGamification').mockReturnValue({
      data: {
        activityPoints: 120,
        streakDays: 5,
        weeklyGoalPercent: 75,
        badges: [{ id: 'b1', icon: '📘', name: 'Pembelajar Aktif', desc: 'Aktif', unlocked: true }],
        weeklyTargets: [{ id: 'w1', label: 'Materi', current: 3, target: 5 }],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.spyOn(studentPortalApi, 'useStudentPlanner').mockReturnValue({ data: [], isLoading: false } as any);
    vi.spyOn(studentPortalApi, 'useStudentStudyNotes').mockReturnValue({ data: [], isLoading: false } as any);
    renderWithQuery(<StudentPlannerCatatanPage />);
    expect(screen.getByText('Pembelajar Aktif')).toBeInTheDocument();

    vi.spyOn(studentPortalApi, 'useStudentVirtualClasses').mockReturnValue({
      data: [{ id: 'vc-1', subject: 'MTK', topic: 'Klinik Aljabar', teacher: 'Pak Budi', schedule: 'Rabu', status: 'Tersedia', meetingUrl: 'https://meet.google.com/xyz', recordingAvailable: false }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    renderWithQuery(<StudentKelasVirtualPage />);
    expect(screen.getByText('Klinik Aljabar')).toBeInTheDocument();

    vi.spyOn(studentPortalApi, 'useStudentFullProfile').mockReturnValue({
      data: {
        name: 'Ahmad Fikri',
        nis: '262708001',
        nisn: '0099887701',
        birthPlaceDate: 'Malang, 10 Mei 2012',
        gender: 'Laki-laki',
        religion: 'Islam',
        address: 'Malang',
        phone: '081234',
        email: 'ahmad@test.local',
        className: 'VIII-A',
        gradeLevel: 'Kelas VIII',
        entryYear: '2025',
        status: 'Aktif',
        homeroomTeacher: 'Pak Budi',
        academicYear: '2026/2027',
        semester: 'Ganjil',
        fatherName: 'Bapak Ahmad',
        motherName: 'Ibu Ahmad',
        guardianName: 'Bapak Ahmad',
        guardianPhone: '081234',
        guardianAddress: 'Malang',
        lastUpdated: '14 Des 2026',
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.spyOn(studentData, 'useStudentGrades').mockReturnValue({ data: [] } as any);
    vi.spyOn(studentData, 'useStudentPoints').mockReturnValue({ data: { achievementsCount: 0, items: [] } } as any);
    vi.spyOn(studentData, 'useStudentExtracurriculars').mockReturnValue({ data: { myExtracurriculars: [] } } as any);
    vi.spyOn(studentPortalApi, 'useAuthSessions').mockReturnValue({ data: [] } as any);
    vi.spyOn(studentPortalApi, 'useStudentCourses').mockReturnValue({ data: [] } as any);

    renderWithQuery(<StudentProfilPage />);
    fireEvent.click(screen.getByRole('tab', { name: /Pengaturan Akun/i }));
    expect(screen.getByText(/tanpa tantangan 2FA\/TOTP/i)).toBeInTheDocument();
  });
});
