import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminCommandCenter } from '@/features/reports/dashboard/command-center';
import { reportsApi } from '@/features/reports/reports-api';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const filtersPayload = {
  schools: [{ id: 'sch-1', name: 'SMP Laboratorium UM' }],
  academic_years: [
    { id: 'ay-1', name: '2026/2027', start_date: '2026-07-01', end_date: '2027-06-30', is_active: true },
    { id: 'ay-0', name: '2025/2026', start_date: '2025-07-01', end_date: '2026-06-30', is_active: false },
  ],
  semesters: [{ id: 'sem-1', academic_year_id: 'ay-1', name: 'Ganjil', is_active: true }],
  active: { school_id: 'sch-1', academic_year_id: 'ay-1', semester_id: 'sem-1' },
  can_switch_school: false,
};

const overviewPayload = {
  cbt_live: { active_students_count: 0, ongoing_exams_count: 0, active_rooms_count: 0 },
  master_summary: {
    total_students: 742,
    total_teachers: 48,
    total_classes: 27,
    pending_verifications: { achievements: 0, facility_bookings: 0, total: 0 },
  },
  cached_at: '2026-11-30T08:00:00+07:00',
};

const attendancePayload = {
  date: '2026-11-30',
  students: {
    total_recorded: 700,
    total_expected: 742,
    unrecorded_count: 42,
    attendance_rate: 94.3,
    recording_completeness: 94.3,
    hadir: 700,
    izin: 10,
    sakit: 5,
    alpa: 3,
    terlambat: 2,
    rate: 94.3,
  },
  staff: { total_recorded: 40, hadir: 39, terlambat: 1, izin: 0, rate: 97.5 },
};

const academicPayload = {
  syllabus_completion: { total_schedules: 120, active_with_journals: 90, completion_rate: 75 },
  teacher_grading_completion: { total_components: 200, completed_components: 150, completion_rate: 75 },
  grades_by_grade_level: [
    { grade_level_id: 'gl-7', level_name: 'Kelas 7', sort_order: 7, average_score: 84.5, grades_count: 240 },
  ],
};

const approvalsPayload = {
  counts: { achievements: 0, facility_bookings: 1, leave_requests: 1, report_cards: 1, total: 3 },
  achievements: 0,
  facility_bookings: 1,
  leave_requests: 1,
  report_cards: 1,
  total: 3,
  items: [
    {
      id: 'appr-1',
      code: 'APP-LEAVE-1',
      category: 'leave_request',
      title: 'Permohonan Izin / Cuti: Siswa 1001',
      requesterName: 'Siswa 1001',
      requesterRole: 'Siswa',
      details: 'Demam (2026-11-30)',
      submittedAt: '2026-11-30T07:00:00+07:00',
      status: 'pending',
    },
  ],
  can_manage: true,
  cached_at: '2026-11-30T08:00:00+07:00',
};

const alertsPayload = {
  student_affairs_follow_up: { active_counseling_cases: 1, recent_violations_count: 2 },
  infrastructure_status: { critical_tickets_count: 0, heavily_damaged_assets: 0 },
  items: [
    {
      id: 'attendance-unrecorded',
      severity: 'medium' as const,
      title: 'Presensi siswa belum lengkap',
      description: '42 siswa aktif belum memiliki catatan presensi hari ini.',
      link: '/admin/academic/attendance',
      created_at: '2026-11-30T08:00:00+07:00',
      count: 42,
    },
  ],
  total: 1,
  generated_at: '2026-11-30T08:00:00+07:00',
};

const trendsPayload = {
  range: { from: '2026-11-17', to: '2026-11-30', days: 14 },
  attendance_daily: [
    { date: '2026-11-29', hadir: 690, izin: 5, sakit: 3, alpa: 2, terlambat: 0, recorded: 700, rate: 98.6 },
    { date: '2026-11-30', hadir: 700, izin: 10, sakit: 5, alpa: 3, terlambat: 2, recorded: 720, rate: 97.2 },
  ],
  approvals_daily: [
    { date: '2026-11-29', leaves: 2, bookings: 0, total: 2 },
    { date: '2026-11-30', leaves: 1, bookings: 1, total: 2 },
  ],
  student_distribution: [{ class_id: 'cls-7a', class_name: '7A', total_students: 30 }],
  grades_daily: [
    { date: '2026-11-29', average: 82.1, count: 40 },
    { date: '2026-11-30', average: 84.5, count: 35 },
  ],
  journals_daily: [
    { date: '2026-11-29', journals: 12 },
    { date: '2026-11-30', journals: 9 },
  ],
  generated_at: '2026-11-30T08:00:00+07:00',
};

const drilldownPayload = {
  metric: 'students' as const,
  title: 'Siswa aktif',
  columns: [
    { key: 'nis', label: 'NIS' },
    { key: 'name', label: 'Nama' },
    { key: 'class_name', label: 'Kelas' },
    { key: 'status', label: 'Status' },
  ],
  rows: [
    { id: 'stu-1', nis: '1001', name: 'Siswa 1001', class_name: '7A', status: 'aktif' },
    { id: 'stu-2', nis: '1002', name: 'Siswa 1002', class_name: '7A', status: 'aktif' },
  ],
  meta: { current_page: 1, last_page: 2, per_page: 10, total: 12 },
  context: { school_id: 'sch-1', academic_year_id: 'ay-1', semester_id: 'sem-1' },
  generated_at: '2026-11-30T08:00:00+07:00',
};

const activityPayload = {
  items: [
    {
      id: 'log-1',
      action: 'update',
      entity: 'students',
      entity_id: 'stu-1',
      actor_role: 'admin',
      actor_name: 'admin_u',
      created_at: '2026-11-30T07:30:00+07:00',
    },
  ],
  meta: { current_page: 1, last_page: 2, per_page: 8, total: 12 },
};

describe('Batch 9 — Admin Command Center', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(reportsApi, 'getExecutiveFilters').mockResolvedValue({ data: filtersPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveOverview').mockResolvedValue({ data: overviewPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveAttendance').mockResolvedValue({ data: attendancePayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveAcademic').mockResolvedValue({ data: academicPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveApprovals').mockResolvedValue({ data: approvalsPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveAlerts').mockResolvedValue({ data: alertsPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveTrends').mockResolvedValue({ data: trendsPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveActivity').mockResolvedValue({ data: activityPayload } as never);
    vi.spyOn(reportsApi, 'getExecutiveDrilldown').mockResolvedValue({ data: drilldownPayload } as never);
  });

  it('menampilkan KPI dari API (bukan angka hardcoded)', async () => {
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    expect(await screen.findByTestId('kpi-total-students')).toHaveTextContent('742');
    expect(screen.getByTestId('kpi-total-teachers')).toHaveTextContent('48');
    expect(screen.getByTestId('kpi-total-classes')).toHaveTextContent('27');
    expect(screen.getByTestId('kpi-student-attendance')).toHaveTextContent('94,3%');
    expect(screen.getByTestId('kpi-pending-approvals')).toHaveTextContent('3');
  });

  it('filter tahun ajaran mengirim academic_year_id ke API dan tidak memakai data lama', async () => {
    const overviewSpy = vi.spyOn(reportsApi, 'getExecutiveOverview');
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    // Tunggu opsi tahun ajaran benar-benar ter-render sebelum mengubah nilai.
    await screen.findByRole('option', { name: /2025\/2026/ });
    const select = await screen.findByLabelText(/Tahun ajaran/i);
    fireEvent.change(select, { target: { value: 'ay-0' } });

    await waitFor(() => {
      const calls = overviewSpy.mock.calls.map((c) => c[0]);
      expect(calls.some((p) => p && (p as { academic_year_id?: string }).academic_year_id === 'ay-0')).toBe(true);
    });
  });

  it('menampilkan alert operasional dan feed aktivitas dari data nyata', async () => {
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    expect(await screen.findByText('Presensi siswa belum lengkap')).toBeInTheDocument();
    expect(screen.getByText(/42 siswa aktif belum memiliki catatan presensi/)).toBeInTheDocument();
    expect(await screen.findByText(/admin_u/)).toBeInTheDocument();
  });

  it('aksi Setujui memanggil endpoint review dan mengirim action approve', async () => {
    const reviewSpy = vi
      .spyOn(reportsApi, 'reviewApproval')
      .mockResolvedValue({ success: true, message: 'ok' } as never);

    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    const approveButton = await screen.findByRole('button', { name: /Setujui Permohonan Izin/i });
    fireEvent.click(approveButton);

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith('appr-1', expect.objectContaining({ action: 'approve' }));
    });
  });

  it('pagination aktivitas meminta halaman berikutnya', async () => {
    const activitySpy = vi.spyOn(reportsApi, 'getExecutiveActivity');
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Aktivitas' }));
    fireEvent.click(await screen.findByRole('button', { name: /Halaman aktivitas berikutnya/i }));

    await waitFor(() => {
      const pages = activitySpy.mock.calls.map((c) => (c[0] as { page?: number } | undefined)?.page);
      expect(pages).toContain(2);
    });
  });

  it('grafik analitik punya aria-label dan tabel fallback', async () => {
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Analitik' }));

    const chart = await screen.findByRole('img', { name: /tren persentase kehadiran siswa/i });
    expect(chart).toBeInTheDocument();
    expect(screen.getAllByText('Lihat data tabel').length).toBeGreaterThan(0);
  });

  it('menampilkan state error yang jelas saat API gagal total', async () => {
    vi.spyOn(reportsApi, 'getExecutiveOverview').mockRejectedValue(new Error('500'));
    vi.spyOn(reportsApi, 'getExecutiveAttendance').mockRejectedValue(new Error('500'));
    vi.spyOn(reportsApi, 'getExecutiveAcademic').mockRejectedValue(new Error('500'));
    vi.spyOn(reportsApi, 'getExecutiveApprovals').mockRejectedValue(new Error('500'));

    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    expect(await screen.findByText('Dashboard gagal dimuat')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Coba lagi/i })).toBeInTheDocument();
  });

  it('KPI siswa membuka drill-down dengan konteks filter aktif', async () => {
    const drillSpy = vi.spyOn(reportsApi, 'getExecutiveDrilldown');

    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    const card = await screen.findByRole('button', { name: /Siswa aktif: lihat rincian/i });
    fireEvent.click(card);

    const panel = await screen.findByTestId('drilldown-panel');
    expect(panel).toBeInTheDocument();
    expect(await screen.findByText('Siswa 1001')).toBeInTheDocument();
    expect(screen.getByText(/12 baris/)).toBeInTheDocument();

    await waitFor(() => {
      expect(drillSpy).toHaveBeenCalledWith('students', expect.objectContaining({ page: 1, per_page: 10 }));
    });
  });

  it('drill-down memuat halaman berikutnya dan bisa ditutup dengan Escape', async () => {
    const drillSpy = vi.spyOn(reportsApi, 'getExecutiveDrilldown');

    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    fireEvent.click(await screen.findByRole('button', { name: /Siswa aktif: lihat rincian/i }));
    // Tunggu data baris benar-benar termuat: tombol paginasi disabled saat data belum ada.
    await screen.findByText('Siswa 1001');

    fireEvent.click(screen.getByRole('button', { name: /Halaman rincian berikutnya/i }));

    await waitFor(() => {
      const pages = drillSpy.mock.calls.map((c) => (c[1] as { page?: number } | undefined)?.page);
      expect(pages).toContain(2);
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('drilldown-panel')).not.toBeInTheDocument();
    });
  });

  it('tab analitik menampilkan grafik akademik dan jurnal dengan label aksesibel', async () => {
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Analitik' }));

    expect(await screen.findByRole('img', { name: /rata-rata nilai harian/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /jumlah jurnal mengajar/i })).toBeInTheDocument();
  });

  it('tab persetujuan melaporkan pengesahan e-rapor sebagai bagian antrean', async () => {
    renderWithQuery(<AdminCommandCenter userName="Kepala Sekolah" canManageApprovals />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Persetujuan' }));

    expect(await screen.findByText('Pengesahan e-rapor')).toBeInTheDocument();
  });
});
