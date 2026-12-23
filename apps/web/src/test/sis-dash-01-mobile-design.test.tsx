import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BookOpen } from 'lucide-react';
import { StudentMobileMenu } from '@/features/portal/student-mobile-menu';
import { StudentMobileDashboard } from '@/features/portal/student-mobile-dashboard';
import { StudentExamBrowserInfo } from '@/features/portal/student-exam-browser-info';
import { MobileBottomNav } from '@/components/shell/shared/mobile-bottom-nav';
import { getStudentNavLinks } from '@/lib/student-navigation';
import { studentMobileHref } from '@/features/portal/student-mobile-navigation';
import { studentSubjectStyle, studentDestinationTone } from '@/features/portal/student-visual-theme';
import type { StudentTaskItem } from '@/lib/use-student-data';

const context = vi.hoisted(() => ({ programType: 'reguler' as 'reguler' | 'tahfidz' | 'icp' | 'inklusi', logout: vi.fn() }));
vi.mock('@/providers/auth-provider', () => ({ useAuth: () => ({ logout: context.logout }) }));
vi.mock('@/components/shell/shared/role-switcher', () => ({ RoleSwitcher: () => null }));
vi.mock('@/lib/use-student-data', () => ({
  useStudentDashboard: () => ({ data: { programType: context.programType } }),
}));

describe('SIS-DASH-01 mobile student design', () => {
  it('SIS-DASH-01: subject identity follows its name rather than the position in a filtered list', () => {
    expect(studentSubjectStyle('Matematika', 'MTK').art).toBe('math');
    expect(studentSubjectStyle('IPA').art).toBe('science');
    expect(studentSubjectStyle('Bahasa Indonesia').art).toBe('language');
    expect(studentSubjectStyle('IPS').art).toBe('world');
    const names = ['Matematika', 'IPA', 'Bahasa Indonesia'];
    const before = Object.fromEntries(names.map((name) => [name, studentSubjectStyle(name)]));
    for (const name of [...names].reverse()) expect(studentSubjectStyle(name)).toEqual(before[name]);
  });

  it('SIS-DASH-01: a service keeps its icon color when switching its tabs', () => {
    expect(studentDestinationTone('/portal/siswa/tugas?tab=modul')).toBe(studentDestinationTone('/portal/siswa/tugas'));
    expect(studentDestinationTone('/portal/siswa/tugas')).not.toBe(studentDestinationTone('/portal/siswa/pembelajaran'));
  });
  it.each(['reguler', 'tahfidz', 'icp', 'inklusi'] as const)('SIS-DASH-01: every existing menu for %s has its original destination', (program) => {
    context.programType = program;
    const { container } = render(<StudentMobileMenu />);
    for (const item of getStudentNavLinks(program)) {
      expect(Array.from(container.querySelectorAll('a')).some((link) => link.getAttribute('href') === studentMobileHref(item.href) && link.textContent?.includes(item.name))).toBe(true);
    }
  });

  it('SIS-DASH-01: menu search preserves matching destinations and provides recovery when empty', () => {
    render(<StudentMobileMenu />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari menu siswa' }), { target: { value: 'perpustakaan' } });
    expect(screen.getByRole('link', { name: 'Perpustakaan Digital' })).toHaveAttribute('href', '/portal/siswa/perpustakaan');
    expect(screen.queryByRole('link', { name: 'Tugas' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xyz-no-menu' } });
    expect(screen.getByRole('status')).toHaveTextContent('Menu tidak ditemukan');
  });

  it('SIS-DASH-01: full menu is a navigable page with an active state', () => {
    render(<MobileBottomNav theme="siswa" onOpenMenu={vi.fn()} menuHref="/portal/siswa/menu" menuActive items={[{ label: 'Belajar', href: '/portal/siswa/pembelajaran', icon: BookOpen, isActive: false }]} />);
    expect(screen.getByRole('link', { name: 'Menu' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Menu lainnya' })).not.toBeInTheDocument();
  });

  it('SIS-DASH-01: logout remains reachable from the full mobile menu', () => {
    render(<StudentMobileMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Keluar akun siswa' }));
    expect(context.logout).toHaveBeenCalledOnce();
  });

  it('SIS-DASH-01: a failed task request never claims all tasks are complete', () => {
    const retry = vi.fn();
    render(<StudentMobileDashboard name="Siswa Contoh" tasks={[]} announcements={[]} tasksLoading={false} tasksError onRetryTasks={retry} />);
    expect(screen.queryByText('Tugas sudah tertangani')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('SIS-DASH-01: CBT mobile is an information screen linking to the existing browser workspace', () => {
    render(<StudentExamBrowserInfo />);
    const link = screen.getByRole('link', { name: 'Buka ruang CBT di browser' });
    expect(link).toHaveAttribute('href', '/portal/siswa/cbt?mode=browser');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('SIS-DASH-01: counts pending and overdue tasks, excludes submitted work, and selects the nearest deadline', () => {
    const task = (id: string, status: StudentTaskItem['status'], dueDate: string): StudentTaskItem => ({ id, title: id, subjectName: 'IPA', teacherName: 'Guru Contoh', status, dueDate, dueTime: '16.00', description: '', maxScore: 100, score: null, teacherFeedback: null, submission: null });
    render(<StudentMobileDashboard name="Siswa Contoh" tasks={[task('later', 'aktif', '2026-12-25'), task('earlier', 'terlambat', '2026-12-23'), task('done', 'dikumpulkan', '2026-12-22')]} announcements={[]} tasksLoading={false} tasksError={false} onRetryTasks={vi.fn()} />);
    expect(screen.getByRole('heading', { name: '2 tugas menunggu' })).toBeInTheDocument();
    expect(screen.getByText(/Terdekat: 23 Des/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kartu pelajar digital' })).toHaveAttribute('href', '/portal/siswa/dokumen');
  });
});
