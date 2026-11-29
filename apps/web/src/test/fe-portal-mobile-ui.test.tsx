import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LayoutDashboard, Calendar, CheckSquare, FileSpreadsheet } from 'lucide-react';
import { MobileBottomNav } from '@/components/shell/shared/mobile-bottom-nav';
import { GuruDashboardView } from '@/features/portal/guru/guru-dashboard-view';
import { GuardianDashboardView } from '@/features/portal/guardian-dashboard-view';
import * as TeacherDataHooks from '@/lib/use-teacher-data';
import * as StudentDataHooks from '@/lib/use-student-data';
import * as GuruPortalHooks from '@/features/portal/guru/use-guru-portal';
import * as GuardianContext from '@/lib/guardian-context';

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => ({
    user: { full_name: 'Pak Budi Santoso', roles: ['teacher'], nip: '198801012015011001' },
    logout: vi.fn(),
  }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('FE-PORTAL-MOBILE-UI: MobileBottomNav & Optimasi Dashboard Guru/Ortu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('FE-PORTAL-MOBILE-UI-01: MobileBottomNav merender 4 tautan utama, status aktif, dot badge, dan tombol menu drawer', () => {
    const onOpenMenu = vi.fn();
    render(
      <MobileBottomNav
        theme="ortu"
        onOpenMenu={onOpenMenu}
        items={[
          { label: 'Beranda', href: '/portal/ortu/dashboard', icon: LayoutDashboard, isActive: true },
          { label: 'Presensi', href: '/portal/ortu/presensi', icon: Calendar, isActive: false },
          { label: 'Nilai', href: '/portal/ortu/nilai', icon: FileSpreadsheet, isActive: false },
          { label: 'Biaya', href: '/portal/ortu/biaya', icon: CheckSquare, isActive: false, hasDot: true },
        ]}
      />,
    );

    const beranda = screen.getByRole('link', { name: 'Beranda' });
    expect(beranda).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Biaya' })).toHaveAttribute('href', '/portal/ortu/biaya');

    const menuBtn = screen.getByRole('button', { name: 'Menu lainnya' });
    fireEvent.click(menuBtn);
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });

  it('FE-PORTAL-MOBILE-UI-02: GuruDashboardView menampilkan hero ruang kerja pendidik dan pintasan cepat harian', () => {
    vi.spyOn(TeacherDataHooks, 'useTeacherDashboard').mockReturnValue({
      data: { teacherName: 'Bu Sari M.Pd', nip: '19890202', todaySchedulesCount: 2, pendingJournalsCount: 1 },
      isLoading: false,
      isError: false,
    } as any);
    vi.spyOn(TeacherDataHooks, 'useTeacherClasses').mockReturnValue({
      data: [{ id: 'cls-7a', name: '7A', studentCount: 32 }],
    } as any);
    vi.spyOn(TeacherDataHooks, 'useTeacherSchedules').mockReturnValue({ data: [] } as any);
    vi.spyOn(StudentDataHooks, 'useSchoolAnnouncements').mockReturnValue({ data: [], isLoading: false } as any);
    vi.spyOn(GuruPortalHooks, 'useTeacherAssignments').mockReturnValue({ data: [], isLoading: false } as any);
    vi.spyOn(GuruPortalHooks, 'useHomeroomLeaveRequests').mockReturnValue({ data: [], isLoading: false } as any);

    renderWithQuery(<GuruDashboardView />);

    expect(screen.getByText('Ruang Kerja Pendidik')).toBeInTheDocument();
    expect(screen.getByText('Bu Sari M.Pd')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bank Soal CBT/i })).toHaveAttribute('href', '/guru/ujian');
  });

  it('FE-PORTAL-MOBILE-UI-03: GuardianDashboardView menampilkan hero anak aktif, pemilih anak, dan progress nilai', () => {
    const setActiveChildId = vi.fn();
    vi.spyOn(StudentDataHooks, 'useSchoolAnnouncements').mockReturnValue({ data: [], isLoading: false } as any);
    vi.spyOn(GuardianContext, 'useGuardian').mockReturnValue({
      guardian: {
        name: 'Ibu Lestari',
        children: [
          { id: 'c1', name: 'Nadia Putri', class_name: 'VII-A', grade_level: 'Kelas 7', nis: '26001', nisn: '0011', curriculum_phase: 'D', homeroom_teacher: 'Pak Ahmad' },
          { id: 'c2', name: 'Bima Putra', class_name: 'IX-B', grade_level: 'Kelas 9', nis: '24012', nisn: '0022', curriculum_phase: 'D' },
        ],
      },
      activeChild: {
        id: 'c1',
        name: 'Nadia Putri',
        class_name: 'VII-A',
        grade_level: 'Kelas 7',
        nis: '26001',
        nisn: '0011',
        curriculum_phase: 'D',
        homeroom_teacher: 'Pak Ahmad',
      },
      activeChildId: 'c1',
      setActiveChildId,
      activeGrades: [
        { subject_code: 'MTK', subject_name: 'Matematika', teacher_name: 'Bu Rina', final_score: 91, predicate: 'A', status: 'Tuntas' },
      ],
      activeAttendance: [{ status: 'hadir' }, { status: 'hadir' }],
      activeFees: [],
      activePoints: [{ kind: 'prestasi' }],
      isLoading: false,
      isError: false,
      refetchAll: vi.fn(),
    } as any);

    renderWithQuery(<GuardianDashboardView />);

    expect(screen.getByText(/Selamat datang, Ibu Lestari/i)).toBeInTheDocument();
    expect(screen.getByText('Nadia Putri')).toBeInTheDocument();
    expect(screen.getByText('Matematika')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bima Putra/i }));
    expect(setActiveChildId).toHaveBeenCalledWith('c2');
  });
});
