'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  GraduationCap,
  Layers,
  CalendarCheck,
  BookOpen,
  ClipboardCheck,
  Inbox,
  AlertTriangle,
  Activity as ActivityIcon,
  BarChart3,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { reportsApi } from '../reports-api';
import type {
  AlertCenterData,
  ApprovalQueue,
  DashboardFilterParams,
  DrilldownMetric,
  ExecutiveDashboardData,
  ExecutiveTrends,
  ActivityFeedData,
} from '../types';
import { KpiCard } from './kpi-card';
import { DashboardFilterBar } from './filter-bar';
import { ApprovalCenter } from './approval-center';
import { AlertCenter } from './alert-center';
import { ActivityFeed } from './activity-feed';
import { DrillDownPanel } from './drill-down';
import { BarList, ChartTableFallback, TrendChart } from './charts';

interface CommandCenterProps {
  userName: string;
  canManageApprovals: boolean;
  /** Hanya pemegang izin `audit.read` yang boleh melihat jejak audit mentah. */
  canViewActivity?: boolean;
}

type TabKey = 'ringkasan' | 'analitik' | 'persetujuan' | 'aktivitas';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'ringkasan', label: 'Ringkasan' },
  { key: 'analitik', label: 'Analitik' },
  { key: 'persetujuan', label: 'Persetujuan' },
  { key: 'aktivitas', label: 'Aktivitas' },
];

const STORAGE_KEY = 'sistlabum.admin.filters.v1';

function readStoredFilters(): DashboardFilterParams {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as DashboardFilterParams;
    return {
      school_id: parsed.school_id,
      academic_year_id: parsed.academic_year_id,
      semester_id: parsed.semester_id,
    };
  } catch {
    return {};
  }
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('id-ID').format(value);
}

function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

export function AdminCommandCenter({ userName, canManageApprovals, canViewActivity = true }: CommandCenterProps) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<DashboardFilterParams>(() => readStoredFilters());
  const [tab, setTab] = useState<TabKey>('ringkasan');
  const [activityPage, setActivityPage] = useState(1);
  const [drilldown, setDrilldown] = useState<DrilldownMetric | null>(null);

  const updateFilters = useCallback((next: DashboardFilterParams) => {
    setFilters(next);
    setActivityPage(1);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  }, []);

  const filtersQuery = useQuery({
    queryKey: ['exec', 'filters'],
    queryFn: async () => (await reportsApi.getExecutiveFilters()).data,
    staleTime: 5 * 60 * 1000,
  });

  const overviewQuery = useQuery({
    queryKey: ['exec', 'overview', filters],
    queryFn: async () => (await reportsApi.getExecutiveOverview(filters)).data,
  });

  const attendanceQuery = useQuery({
    queryKey: ['exec', 'attendance', filters],
    queryFn: async () => (await reportsApi.getExecutiveAttendance(filters)).data,
  });

  const academicQuery = useQuery({
    queryKey: ['exec', 'academic', filters],
    queryFn: async () => (await reportsApi.getExecutiveAcademic(filters)).data,
  });

  const approvalsQuery = useQuery({
    queryKey: ['exec', 'approvals', filters],
    queryFn: async () => (await reportsApi.getExecutiveApprovals({ ...filters, per_page: 10 })).data,
  });

  const alertsQuery = useQuery({
    queryKey: ['exec', 'alerts', filters],
    queryFn: async () => (await reportsApi.getExecutiveAlerts(filters)).data,
  });

  const trendsQuery = useQuery({
    queryKey: ['exec', 'trends', filters],
    queryFn: async () => (await reportsApi.getExecutiveTrends({ ...filters, days: 14 })).data,
    enabled: tab === 'analitik' || tab === 'ringkasan',
  });

  const activityQuery = useQuery({
    queryKey: ['exec', 'activity', filters, activityPage],
    queryFn: async () => (await reportsApi.getExecutiveActivity({ ...filters, page: activityPage, per_page: 8 })).data,
    enabled: canViewActivity && (tab === 'aktivitas' || tab === 'ringkasan'),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, action, notes }: { id: string; action: 'approve' | 'reject'; notes?: string }) => {
      const res = await reportsApi.reviewApproval(id, { action, notes });
      return res as { success?: boolean; message?: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exec', 'approvals'] });
      queryClient.invalidateQueries({ queryKey: ['exec', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['exec', 'alerts'] });
      queryClient.invalidateQueries({ queryKey: ['exec', 'activity'] });
    },
  });

  const handleDecision = useCallback(
    async (id: string, action: 'approve' | 'reject', notes?: string) => {
      await reviewMutation.mutateAsync({ id, action, notes });
    },
    [reviewMutation]
  );

  const isFetching =
    overviewQuery.isFetching ||
    attendanceQuery.isFetching ||
    academicQuery.isFetching ||
    approvalsQuery.isFetching ||
    alertsQuery.isFetching;

  const refreshAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['exec'] });
  }, [queryClient]);

  const overview = overviewQuery.data;
  const attendance = attendanceQuery.data;
  const academic = academicQuery.data;
  const approvals = approvalsQuery.data as ApprovalQueue | undefined;
  const alerts = alertsQuery.data as AlertCenterData | undefined;
  const trends = trendsQuery.data as ExecutiveTrends | undefined;
  const activity = activityQuery.data as ActivityFeedData | undefined;

  const activeYear = (filtersQuery.data?.academic_years ?? []).find(
    (y) => y.id === (filters.academic_year_id ?? filtersQuery.data?.active.academic_year_id)
  );
  const activeSemester = (filtersQuery.data?.semesters ?? []).find(
    (s) => s.id === (filters.semester_id ?? filtersQuery.data?.active.semester_id)
  );
  const periodLabel = [activeYear?.name, activeSemester?.name].filter(Boolean).join(' • ') || 'Tahun ajaran aktif';

  const gradesByLevel = useMemo(() => {
    const raw = academic?.grades_by_grade_level;
    if (!Array.isArray(raw)) return [];
    return raw.map((g) => ({ label: g.level_name ?? `Tingkat ${g.sort_order ?? ''}`, value: Number(g.average_score ?? 0) }));
  }, [academic]);

  const distribution = useMemo(
    () => (trends?.student_distribution ?? []).map((d) => ({ label: d.class_name, value: d.total_students })),
    [trends]
  );

  const attendanceSeries = useMemo(() => {
    const rows = trends?.attendance_daily ?? [];
    return {
      labels: rows.map((r) => new Date(r.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })),
      rate: rows.map((r) => (r.rate === null ? null : Number(r.rate))),
      hadir: rows.map((r) => r.hadir),
    };
  }, [trends]);

  const approvalSeries = useMemo(() => {
    const rows = trends?.approvals_daily ?? [];
    return {
      labels: rows.map((r) => new Date(r.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })),
      leaves: rows.map((r) => r.leaves),
      bookings: rows.map((r) => r.bookings),
    };
  }, [trends]);

  const academicSeries = useMemo(() => {
    const rows = trends?.grades_daily ?? [];
    return {
      labels: rows.map((r) => new Date(r.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })),
      average: rows.map((r) => (r.average === null ? null : Number(r.average))),
    };
  }, [trends]);

  const journalSeries = useMemo(() => {
    const rows = trends?.journals_daily ?? [];
    return {
      labels: rows.map((r) => new Date(r.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })),
      journals: rows.map((r) => r.journals),
    };
  }, [trends]);

  const allFailed =
    overviewQuery.isError && attendanceQuery.isError && academicQuery.isError && approvalsQuery.isError;

  return (
    <div className="space-y-5" data-testid="admin-command-center">
      {/* Banner */}
      <section className="campus-welcome rounded-xl bg-gradient-to-r from-brand-blue to-blue-900 p-5 text-white shadow-elevated">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-white/30 bg-white/10 text-[10px] text-white">
                Pusat Kendali Operasional
              </Badge>
              <span className="text-[11px] text-blue-200">{periodLabel}</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Selamat datang, {userName}</h1>
            <p className="mt-1 max-w-2xl text-xs text-blue-100 sm:text-sm">
              Ringkasan kehadiran, akademik, persetujuan, dan peringatan operasional yang seluruhnya bersumber dari API.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {overview?.cached_at ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-blue-200">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Sinkron {new Date(overview.cached_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
              </span>
            ) : null}
            <Badge variant="default" className="border-none bg-brand-teal px-2.5 py-1 text-[11px] text-white">
              <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
              Sesi terverifikasi
            </Badge>
          </div>
        </div>
      </section>

      <DashboardFilterBar
        options={filtersQuery.data}
        value={filters}
        onChange={updateFilters}
        onRefresh={refreshAll}
        isFetching={isFetching}
        periodLabel={`Periode aktif: ${periodLabel}`}
      />

      {allFailed ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center">
          <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-rose-800">Dashboard gagal dimuat</p>
          <p className="mb-3 text-xs text-rose-700">Server tidak mengembalikan data untuk modul utama.</p>
          <Button onClick={refreshAll} className="bg-brand-blue text-white hover:bg-blue-800">
            Coba lagi
          </Button>
        </div>
      ) : null}

      {/* Tabs */}
      <div role="tablist" aria-label="Bagian dashboard" className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.filter((t) => t.key !== 'aktivitas' || canViewActivity).map((t) => {
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={selected}
              aria-controls={`panel-${t.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const index = TABS.findIndex((x) => x.key === tab);
                  const next = e.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
                  setTab(TABS[next].key);
                }
              }}
              className={`-mb-px border-b-2 px-3 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue ${
                selected
                  ? 'border-brand-blue text-brand-blue'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* RINGKASAN */}
      {tab === 'ringkasan' ? (
        <div role="tabpanel" id="panel-ringkasan" aria-labelledby="tab-ringkasan" className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Siswa aktif"
              value={formatNumber(overview?.master_summary?.total_students)}
              description="Terdaftar dan berstatus aktif"
              icon={<Users className="h-4 w-4" />}
              onClick={() => setDrilldown('students')}
              loading={overviewQuery.isLoading}
              error={overviewQuery.isError ? 'Gagal memuat siswa' : null}
              testId="kpi-total-students"
            />
            <KpiCard
              label="Guru aktif"
              value={formatNumber(overview?.master_summary?.total_teachers)}
              description="Tenaga pendidik aktif"
              icon={<GraduationCap className="h-4 w-4" />}
              href="/admin/master/teachers"
              loading={overviewQuery.isLoading}
              error={overviewQuery.isError ? 'Gagal memuat guru' : null}
              testId="kpi-total-teachers"
            />
            <KpiCard
              label="Kelas aktif"
              value={formatNumber(overview?.master_summary?.total_classes)}
              description={`Tahun ajaran ${activeYear?.name ?? 'aktif'}`}
              icon={<Layers className="h-4 w-4" />}
              href="/admin/master/classes"
              loading={overviewQuery.isLoading}
              error={overviewQuery.isError ? 'Gagal memuat kelas' : null}
              testId="kpi-total-classes"
            />
            <KpiCard
              label="Persetujuan menunggu"
              value={formatNumber(approvals?.total)}
              description={`${approvals?.counts.leave_requests ?? 0} izin • ${approvals?.counts.facility_bookings ?? 0} fasilitas • ${approvals?.counts.report_cards ?? 0} e-rapor`}
              icon={<Inbox className="h-4 w-4" />}
              tone={(approvals?.total ?? 0) > 0 ? 'warning' : 'success'}
              onClick={() => setDrilldown('pending-approvals')}
              loading={approvalsQuery.isLoading}
              error={approvalsQuery.isError ? 'Gagal memuat persetujuan' : null}
              testId="kpi-pending-approvals"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Kehadiran siswa"
              value={formatPercent(attendance?.students.rate)}
              description={`${formatNumber(attendance?.students.hadir)} hadir dari ${formatNumber(attendance?.students.total_expected)} siswa`}
              icon={<CalendarCheck className="h-4 w-4" />}
              onClick={() => setDrilldown('attendance-unrecorded')}
              loading={attendanceQuery.isLoading}
              error={attendanceQuery.isError ? 'Gagal memuat presensi' : null}
              testId="kpi-student-attendance"
            />
            <KpiCard
              label="Kehadiran guru & staf"
              value={formatPercent(attendance?.staff.rate)}
              description={`${formatNumber(attendance?.staff.total_recorded)} catatan hari ini`}
              icon={<CalendarCheck className="h-4 w-4" />}
              href="/admin/academic/staff-attendance"
              loading={attendanceQuery.isLoading}
              error={attendanceQuery.isError ? 'Gagal memuat presensi staf' : null}
              testId="kpi-staff-attendance"
            />
            <KpiCard
              label="Penyelesaian jurnal"
              value={formatPercent(academic?.syllabus_completion.completion_rate)}
              description={`${formatNumber(academic?.syllabus_completion.active_with_journals)} dari ${formatNumber(academic?.syllabus_completion.total_schedules)} jadwal`}
              icon={<BookOpen className="h-4 w-4" />}
              onClick={() => setDrilldown('syllabus-incomplete')}
              loading={academicQuery.isLoading}
              error={academicQuery.isError ? 'Gagal memuat jurnal' : null}
              testId="kpi-syllabus"
            />
            <KpiCard
              label="Penilaian guru tuntas"
              value={formatPercent(academic?.teacher_grading_completion.completion_rate)}
              description={`${formatNumber(academic?.teacher_grading_completion.completed_components)} dari ${formatNumber(academic?.teacher_grading_completion.total_components)} komponen`}
              icon={<ClipboardCheck className="h-4 w-4" />}
              onClick={() => setDrilldown('grading-incomplete')}
              loading={academicQuery.isLoading}
              error={academicQuery.isError ? 'Gagal memuat penilaian' : null}
              testId="kpi-grading"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-bold text-slate-900">Kehadiran &amp; akademik</CardTitle>
                  <CardDescription className="text-xs text-slate-600">
                    Rincian presensi hari ini dan capaian akademik periode aktif.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="mb-1 text-xs font-semibold text-slate-700">Presensi siswa</h3>
                    <dl className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                      <div className="flex justify-between rounded bg-slate-50 px-2 py-1">
                        <dt>Hadir</dt>
                        <dd className="font-semibold text-slate-900">{formatNumber(attendance?.students.hadir)}</dd>
                      </div>
                      <div className="flex justify-between rounded bg-slate-50 px-2 py-1">
                        <dt>Izin</dt>
                        <dd className="font-semibold text-slate-900">{formatNumber(attendance?.students.izin)}</dd>
                      </div>
                      <div className="flex justify-between rounded bg-slate-50 px-2 py-1">
                        <dt>Sakit</dt>
                        <dd className="font-semibold text-slate-900">{formatNumber(attendance?.students.sakit)}</dd>
                      </div>
                      <div className="flex justify-between rounded bg-slate-50 px-2 py-1">
                        <dt>Alpa</dt>
                        <dd className="font-semibold text-slate-900">{formatNumber(attendance?.students.alpa)}</dd>
                      </div>
                      <div className="flex justify-between rounded bg-slate-50 px-2 py-1">
                        <dt>Terlambat</dt>
                        <dd className="font-semibold text-slate-900">{formatNumber(attendance?.students.terlambat)}</dd>
                      </div>
                      <div className="flex justify-between rounded bg-amber-50 px-2 py-1">
                        <dt>Belum dicatat</dt>
                        <dd className="font-semibold text-amber-700">{formatNumber(attendance?.students.unrecorded_count)}</dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <h3 className="mb-1 text-xs font-semibold text-slate-700">Rerata nilai per tingkat</h3>
                    <BarList items={gradesByLevel} emptyLabel="Belum ada nilai pada periode ini." />
                  </div>
                </CardContent>
              </Card>

              <ApprovalCenter
                data={approvals}
                loading={approvalsQuery.isLoading}
                error={approvalsQuery.isError ? 'Gagal memuat antrean persetujuan.' : null}
                onDecide={canManageApprovals ? handleDecision : async () => undefined}
                approvalsHref="/admin/executive/approvals"
              />
            </div>

            <div className="space-y-4">
              <AlertCenter
                data={alerts}
                loading={alertsQuery.isLoading}
                error={alertsQuery.isError ? 'Gagal memuat peringatan.' : null}
              />
              {canViewActivity ? (
                <ActivityFeed
                  data={activity}
                  loading={activityQuery.isLoading}
                  error={activityQuery.isError ? 'Gagal memuat aktivitas.' : null}
                  page={activityPage}
                  onPageChange={setActivityPage}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* ANALITIK */}
      {tab === 'analitik' ? (
        <div role="tabpanel" id="panel-analitik" aria-labelledby="tab-analitik" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-brand-blue" aria-hidden="true" />
                Tren kehadiran siswa (14 hari)
              </CardTitle>
              <CardDescription className="text-xs text-slate-600">
                Persentase kehadiran dihitung dari siswa yang memiliki catatan presensi pada hari tersebut.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trendsQuery.isLoading ? (
                <div className="h-48 animate-pulse rounded bg-slate-100" aria-busy="true" aria-label="Memuat grafik kehadiran" />
              ) : trendsQuery.isError ? (
                <p className="rounded bg-rose-50 px-3 py-2 text-xs text-rose-700">Gagal memuat tren kehadiran.</p>
              ) : (
                <>
                  <TrendChart
                    labels={attendanceSeries.labels}
                    series={[{ label: 'Kehadiran (%)', color: '#0f5132', values: attendanceSeries.rate }]}
                    unit="%"
                    maxValue={100}
                    ariaLabel="Grafik garis tren persentase kehadiran siswa selama 14 hari terakhir"
                  />
                  <ChartTableFallback
                    caption="Data tren kehadiran siswa"
                    headers={['Tanggal', 'Hadir', 'Tercatat', 'Rate (%)']}
                    rows={(trends?.attendance_daily ?? []).map((r) => [r.date, r.hadir, r.recorded, r.rate ?? '-'])}
                  />
                  <button
                    type="button"
                    onClick={() => setDrilldown('attendance-unrecorded')}
                    className="mt-2 text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
                  >
                    Lihat siswa yang belum tercatat hari ini →
                  </button>
                </>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900">Tren pengajuan (14 hari)</CardTitle>
                <CardDescription className="text-xs text-slate-600">Jumlah izin dan peminjaman fasilitas yang masuk per hari.</CardDescription>
              </CardHeader>
              <CardContent>
                {trendsQuery.isLoading ? (
                  <div className="h-44 animate-pulse rounded bg-slate-100" aria-busy="true" aria-label="Memuat grafik pengajuan" />
                ) : (
                  <>
                    <TrendChart
                      labels={approvalSeries.labels}
                      series={[
                        { label: 'Izin / cuti', color: '#1d4ed8', values: approvalSeries.leaves },
                        { label: 'Peminjaman fasilitas', color: '#b45309', values: approvalSeries.bookings },
                      ]}
                      ariaLabel="Grafik garis jumlah pengajuan izin dan peminjaman fasilitas per hari"
                    />
                    <ChartTableFallback
                      caption="Data tren pengajuan"
                      headers={['Tanggal', 'Izin', 'Peminjaman', 'Total']}
                      rows={(trends?.approvals_daily ?? []).map((r) => [r.date, r.leaves, r.bookings, r.total])}
                    />
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900">Distribusi siswa per kelas</CardTitle>
                <CardDescription className="text-xs text-slate-600">Jumlah siswa aktif pada setiap rombongan belajar.</CardDescription>
              </CardHeader>
              <CardContent>
                {trendsQuery.isLoading ? (
                  <div className="h-44 animate-pulse rounded bg-slate-100" aria-busy="true" aria-label="Memuat distribusi siswa" />
                ) : (
                  <BarList items={distribution} emptyLabel="Belum ada kelas pada periode ini." />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900">Tren rata-rata nilai (14 hari)</CardTitle>
                <CardDescription className="text-xs text-slate-600">
                  Rata-rata nilai dari komponen yang diisi pada setiap tanggal. Titik kosong berarti belum ada nilai masuk.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {trendsQuery.isLoading ? (
                  <div className="h-44 animate-pulse rounded bg-slate-100" aria-busy="true" aria-label="Memuat tren nilai" />
                ) : (
                  <>
                    <TrendChart
                      labels={academicSeries.labels}
                      series={[{ label: 'Rata-rata nilai', color: '#7c3aed', values: academicSeries.average }]}
                      maxValue={100}
                      ariaLabel="Grafik garis rata-rata nilai harian selama 14 hari terakhir"
                    />
                    <ChartTableFallback
                      caption="Data tren rata-rata nilai harian"
                      headers={['Tanggal', 'Rata-rata', 'Jumlah nilai']}
                      rows={(trends?.grades_daily ?? []).map((r) => [r.date, r.average ?? '-', r.count])}
                    />
                    <button
                      type="button"
                      onClick={() => setDrilldown('grading-incomplete')}
                      className="mt-2 text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
                    >
                      Lihat komponen penilaian tanpa nilai →
                    </button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900">Jurnal mengajar tercatat (14 hari)</CardTitle>
                <CardDescription className="text-xs text-slate-600">
                  Jumlah jurnal yang benar-benar tersimpan per hari — indikator penyelesaian pembelajaran.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {trendsQuery.isLoading ? (
                  <div className="h-44 animate-pulse rounded bg-slate-100" aria-busy="true" aria-label="Memuat tren jurnal" />
                ) : (
                  <>
                    <TrendChart
                      labels={journalSeries.labels}
                      series={[{ label: 'Jurnal', color: '#0e7490', values: journalSeries.journals }]}
                      ariaLabel="Grafik garis jumlah jurnal mengajar yang tercatat per hari"
                    />
                    <ChartTableFallback
                      caption="Data jurnal mengajar per hari"
                      headers={['Tanggal', 'Jurnal']}
                      rows={(trends?.journals_daily ?? []).map((r) => [r.date, r.journals])}
                    />
                    <button
                      type="button"
                      onClick={() => setDrilldown('syllabus-incomplete')}
                      className="mt-2 text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
                    >
                      Lihat jadwal yang belum punya jurnal →
                    </button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-slate-900">Rerata nilai per tingkat</CardTitle>
              <CardDescription className="text-xs text-slate-600">Berasal dari komponen nilai yang sudah diisi pada periode aktif.</CardDescription>
            </CardHeader>
            <CardContent>
              <BarList items={gradesByLevel} emptyLabel="Belum ada nilai pada periode ini." />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* PERSETUJUAN */}
      {tab === 'persetujuan' ? (
        <div role="tabpanel" id="panel-persetujuan" aria-labelledby="tab-persetujuan" className="space-y-4">
          <ApprovalCenter
            data={approvals}
            loading={approvalsQuery.isLoading}
            error={approvalsQuery.isError ? 'Gagal memuat antrean persetujuan.' : null}
            onDecide={canManageApprovals ? handleDecision : async () => undefined}
            approvalsHref="/admin/executive/approvals"
          />
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-slate-900">Ringkasan antrean</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-slate-500">Izin / cuti</p>
                <p className="text-lg font-bold text-slate-900">{formatNumber(approvals?.counts.leave_requests)}</p>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-slate-500">Peminjaman fasilitas</p>
                <p className="text-lg font-bold text-slate-900">{formatNumber(approvals?.counts.facility_bookings)}</p>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-slate-500">Pengesahan e-rapor</p>
                <p className="text-lg font-bold text-slate-900">{formatNumber(approvals?.counts.report_cards)}</p>
              </div>
            </CardContent>
            {approvals && approvals.counts.achievements > 0 ? (
              <CardContent className="pt-0">
                <p className="text-[11px] text-slate-600">
                  {formatNumber(approvals.counts.achievements)} prestasi siswa menunggu verifikasi. Verifikasi prestasi
                  dilakukan di modul Kesiswaan, bukan di antrean persetujuan ini.{' '}
                  <Link href="/admin/student-affairs/competitions" className="font-semibold text-brand-blue hover:underline">
                    Buka verifikasi prestasi →
                  </Link>
                </p>
              </CardContent>
            ) : null}
          </Card>
          {!canManageApprovals ? (
            <p className="text-[11px] text-slate-500">
              Anda hanya dapat melihat antrean. Aksi persetujuan memerlukan izin <code>executive.approval.manage</code>.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* AKTIVITAS */}
      {tab === 'aktivitas' ? (
        <div role="tabpanel" id="panel-aktivitas" aria-labelledby="tab-aktivitas" className="space-y-4">
          <ActivityFeed
            data={activity}
            loading={activityQuery.isLoading}
            error={activityQuery.isError ? 'Gagal memuat aktivitas.' : null}
            page={activityPage}
            onPageChange={setActivityPage}
          />
          <p className="text-[11px] text-slate-500">
            Feed ini hanya menampilkan kolom aman (aktor, aksi, entitas, waktu). Payload sensitif tidak pernah dikirim ke klien.
          </p>
        </div>
      ) : null}

      {/* Navigasi cepat */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-slate-900">Navigasi cepat</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {[
            { href: '/admin/reports', label: 'Pusat laporan' },
            { href: '/admin/executive', label: 'Ringkasan eksekutif' },
            { href: '/admin/academic/attendance', label: 'Presensi harian' },
            { href: '/admin/tickets', label: 'Helpdesk sarpras' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 transition hover:border-brand-blue hover:text-brand-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              {item.label}
            </Link>
          ))}
        </CardContent>
      </Card>

      <DrillDownPanel
        metric={drilldown}
        filters={filters}
        periodLabel={periodLabel}
        onClose={() => setDrilldown(null)}
      />
    </div>
  );
}
