import React from 'react';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GuardianMobileChildSelector, GuardianMobileGrades } from '@/features/portal/ortu/guardian-mobile-ui';
import { GuardianMobileDashboard } from '@/features/portal/ortu/guardian-mobile-dashboard';
import { GuardianMobileMenu } from '@/features/portal/ortu/guardian-mobile-menu';
import type { useGuardian } from '@/lib/guardian-context';
import type { GuardianChildProfile } from '@/types/guardian';

type GuardianValue = ReturnType<typeof useGuardian>;
const state = vi.hoisted(() => ({ value: null as GuardianValue | null, pathname: '/portal/ortu/dashboard', push: vi.fn(), select: vi.fn(), logout: vi.fn() }));
vi.mock('@/lib/guardian-context', () => ({ useGuardian: () => state.value }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname, useRouter: () => ({ push: state.push }) }));
vi.mock('@/providers/auth-provider', () => ({ useAuth: () => ({ logout: state.logout }) }));
vi.mock('@/components/shell/shared/role-switcher', () => ({ RoleSwitcher: () => null }));
vi.mock('@/features/portal/ortu/parent-spmb-summary-card', () => ({ ParentSpmbSummaryCard: () => null }));

function child(id: string, name: string): GuardianChildProfile {
  return { id, name, nis: 'CONTOH', nisn: 'CONTOH', class_name: '8A', grade_level: '8', curriculum_phase: 'D', homeroom_teacher: '', homeroom_nip: '', homeroom_phone: '', initials: 'SC', gender: 'L', gate_attendance_today: { status: 'hadir', status_label: '-', tap_time: '-', location: '', note: '' }, attendance_recap: { hadir: 0, sakit: 0, izin: 0, alpa: 0, terlambat: 0, rate: 0 }, grade_average: 0, points_balance: 0, points_prestasi: 0, points_pelanggaran: 0, admin_fee_status: 'Lunas / Bebas Tanggungan', fee_summary: { title: '', period: '', amount: '', status: 'Lunas', detail_note: '', receipt_or_due: '', officer: '' } };
}

function fixture(): GuardianValue {
  const first = child('child-a', 'Anak Contoh A');
  return { guardian: { id: 'guardian-example', name: 'Wali Contoh', phone: '', email: '', address: '', occupation: '', children: [first, child('child-b', 'Anak Contoh B')] }, activeChild: first, activeChildId: first.id, setActiveChildId: state.select, activeAttendance: [], activeGrades: [], activeFees: [], activePoints: [], activeSchedule: [], isLoading: false, isError: false, refetchAll: vi.fn() };
}

const announcementProps = { announcements: [], announcementsLoading: false, announcementsError: false, onRetryAnnouncements: vi.fn() };

describe('ORT-DASH-01 mobile guardian portal', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-23T02:00:00Z')); state.pathname = '/portal/ortu/dashboard'; state.value = fixture(); });
  afterEach(() => vi.useRealTimers());

  it('ORT-DASH-01: the global child picker only offers linked children and updates the existing context', () => {
    render(<GuardianMobileChildSelector />);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'child-b' } });
    expect(state.select).toHaveBeenCalledWith('child-b');
  });

  it('ORT-DASH-01: changing children on a profile navigates to the corresponding profile', () => {
    state.pathname = '/portal/ortu/anak/child-a';
    render(<GuardianMobileChildSelector />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'child-b' } });
    expect(state.push).toHaveBeenCalledWith('/portal/ortu/anak/child-b');
  });

  it('ORT-DASH-01: a linked child profile deep link synchronizes the header context', () => {
    state.pathname = '/portal/ortu/anak/child-b';
    render(<GuardianMobileChildSelector />);
    expect(state.select).toHaveBeenCalledWith('child-b');
  });

  it('ORT-DASH-01: an unlinked profile id never becomes the selected child', () => {
    state.pathname = '/portal/ortu/anak/not-linked';
    render(<GuardianMobileChildSelector />);
    expect(state.select).not.toHaveBeenCalled();
    expect(screen.queryByRole('option', { name: /not-linked/ })).not.toBeInTheDocument();
  });

  it('ORT-DASH-01: absent attendance records never turn the default profile into a claim of attendance', () => {
    render(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.getByText('Belum ada catatan hari ini')).toBeInTheDocument();
    expect(screen.queryByText('Hadir di sekolah')).not.toBeInTheDocument();
    expect(screen.getByText('Nilai belum diterbitkan oleh sekolah.')).toBeInTheDocument();
  });

  it('ORT-DASH-01: a past attendance record is not shown as today’s attendance', () => {
    state.value = { ...fixture(), activeAttendance: [{ date: '2026-12-22', day_number: 22, day_name: 'Selasa', status: 'hadir', tap_in: '07:00 WIB' }] };
    render(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.getByText('Belum ada catatan hari ini')).toBeInTheDocument();
    expect(screen.queryByText('Tercatat 07:00 WIB')).not.toBeInTheDocument();
  });

  it('ORT-DASH-01: today’s status and tap time come from the actual record', () => {
    state.value = { ...fixture(), activeAttendance: [{ date: '2026-12-23', day_number: 23, day_name: 'Rabu', status: 'terlambat', tap_in: '07:15 WIB' }] };
    render(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.getByText('Hadir terlambat')).toBeInTheDocument();
    expect(screen.getByText('Tercatat 07:15 WIB')).toBeInTheDocument();
  });

  it('ORT-DASH-01: a child without a real id renders an honest empty state', () => {
    state.value = { ...fixture(), activeChildId: '', activeChild: child('', 'Memuat data siswa...') };
    render(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.getByRole('heading', { name: 'Belum ada anak tertaut' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Profil anak' })).not.toBeInTheDocument();
  });

  it('ORT-DASH-01: menu search retains the right destination and provides an empty state', () => {
    render(<GuardianMobileMenu />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'biaya' } });
    expect(screen.getByRole('link', { name: 'Biaya sekolah' })).toHaveAttribute('href', '/portal/ortu/biaya');
    expect(screen.queryByRole('link', { name: 'Nilai & rapor' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'unknown-menu' } });
    expect(screen.getByRole('status')).toHaveTextContent('Layanan tidak ditemukan');
  });

  it('ORT-DASH-01: account logout remains reachable in the full mobile menu', () => {
    render(<GuardianMobileMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Keluar akun orang tua' }));
    expect(state.logout).toHaveBeenCalledOnce();
  });

  it('ORT-DASH-01: mobile grades preserve a published zero and show missing components honestly', () => {
    render(<GuardianMobileGrades grades={[{ subject_code: 'TEST', subject_name: 'Mapel Contoh', teacher_name: 'Guru Contoh', kktp: 75, formative_avg: null, summative_avg: null, sts_score: null, final_score: 0, predicate: null, status: 'Perlu Pendampingan', competency_desc: '' }]} />);
    expect(screen.getByLabelText('Nilai akhir Mapel Contoh')).toHaveTextContent('0');
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.getByText('Perlu Pendampingan')).toBeInTheDocument();
  });

  it('ORT-DASH-01: switching to an empty child context removes the previous child’s grade', () => {
    state.value = { ...fixture(), activeGrades: [{ subject_code: 'TEST', subject_name: 'Mapel Contoh A', teacher_name: '', kktp: 75, formative_avg: null, summative_avg: null, sts_score: null, final_score: 88, predicate: null, status: 'Tuntas', competency_desc: '' }] };
    const view = render(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.getByText('Mapel Contoh A')).toBeInTheDocument();
    state.value = { ...fixture(), activeChild: child('child-b', 'Anak Contoh B'), activeChildId: 'child-b' };
    view.rerender(<GuardianMobileDashboard {...announcementProps} />);
    expect(screen.queryByText('Mapel Contoh A')).not.toBeInTheDocument();
    expect(screen.getByText('Nilai belum diterbitkan oleh sekolah.')).toBeInTheDocument();
  });
});
