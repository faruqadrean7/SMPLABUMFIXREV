'use client';

import React from 'react';
import Link from 'next/link';
import {
  Users,
  Calendar,
  CheckSquare,
  CalendarCheck,
  Clock,
  ArrowRight,
  FileSpreadsheet,
  UserCheck,
  BookOpen,
  ChevronRight,
  MonitorPlay,
  Sparkles,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useTeacherDashboard, useTeacherClasses, useTeacherSchedules } from '@/lib/use-teacher-data';
import { useSchoolAnnouncements } from '@/lib/use-student-data';
import { useTeacherAssignments, useHomeroomLeaveRequests } from '@/features/portal/guru/use-guru-portal';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';

function todayIso(): number {
  const d = new Date().getDay(); // 0=Minggu
  return ((d + 6) % 7) + 1; // 1=Senin ... 7=Minggu (ISO, sesuai backend)
}

function formatDate(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function GuruDashboardView() {
  const { user } = useAuth();
  const dash = useTeacherDashboard();
  const classesQuery = useTeacherClasses();
  const schedulesQuery = useTeacherSchedules();
  const announcementsQuery = useSchoolAnnouncements();
  const assignmentsQuery = useTeacherAssignments();

  const roles = (user?.roles || []).map((r: any) => String(r).toLowerCase());
  const isHomeroom = roles.includes('homeroom');
  const isCounselor = roles.includes('counselor');
  const leavesQuery = useHomeroomLeaveRequests({ status: 'menunggu', per_page: 5 }, isHomeroom);

  const dashboard = dash.data;
  const classes = classesQuery.data ?? [];
  const schedules = schedulesQuery.data ?? [];
  const announcements = announcementsQuery.data ?? [];
  const assignments = assignmentsQuery.data ?? [];
  const pendingLeaves = leavesQuery.data ?? [];

  const teacherName = dashboard?.teacherName || user?.full_name || user?.name || 'Guru';
  const nip = dashboard?.nip || user?.nip || '-';
  const roleLabel = isHomeroom ? 'Wali Kelas' : isCounselor ? 'Guru BK' : 'Guru Pengampu';
  const initials =
    teacherName.split(' ').filter(Boolean).map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() || 'GR';

  const totalStudents = classes.reduce((acc, c) => acc + (c.studentCount || 0), 0);
  const today = todayIso();
  const todaySchedules = [...schedules]
    .filter((s) => s.dayOfWeek === today)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  const todayCount = dashboard?.todaySchedulesCount ?? todaySchedules.length;
  const pendingGrading = assignments.reduce(
    (n, a) => n + Math.max(0, (a.submittedCount || 0) - (a.gradedCount || 0)),
    0,
  );
  const gradeQueue = assignments.filter((a) => (a.submittedCount || 0) > (a.gradedCount || 0)).slice(0, 6);
  const pendingJournals = dashboard?.pendingJournalsCount ?? 0;

  if (dash.isLoading) {
    return (
      <div className="py-20">
        <LoadingSpinner label="Memuat dashboard guru..." size="lg" />
      </div>
    );
  }

  if (dash.isError) {
    return (
      <div className="py-16">
        <ErrorState
          message="Gagal memuat data dashboard guru. Periksa koneksi lalu coba lagi."
          onRetry={() => dash.refetch()}
        />
      </div>
    );
  }

  const quickLinks = [
    {
      href: '/guru/jurnal',
      label: 'Jurnal & Presensi',
      sub: 'Catat KBM hari ini',
      icon: CalendarCheck,
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      href: '/guru/presensi',
      label: 'Presensi Kelas',
      sub: 'Rekap kehadiran',
      icon: ClipboardCheck,
      tone: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      href: '/guru/nilai',
      label: 'Buku Nilai',
      sub: 'Input & ledger',
      icon: FileSpreadsheet,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      href: '/guru/ujian',
      label: 'Bank Soal CBT',
      sub: 'Kelola ujian aktif',
      icon: MonitorPlay,
      tone: 'bg-violet-50 text-violet-700 border-violet-200',
    },
    {
      href: '/guru/siswa',
      label: 'Data Siswa',
      sub: `${totalStudents} siswa aktif`,
      icon: Users,
      tone: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    {
      href: '/guru/tugas',
      label: 'Tugas & Penilaian',
      sub: 'Kelola tugas kelas',
      icon: CheckSquare,
      tone: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    {
      href: '/guru/materi',
      label: 'Modul Ajar',
      sub: 'Bahan ajar & RPP',
      icon: BookOpen,
      tone: 'bg-lime-50 text-lime-700 border-lime-200',
    },
  ];

  return (
    <div className="flex flex-col gap-3.5 text-slate-900 portal-fade-up">
      {/* Hero identitas guru */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4E8E0] bg-gradient-to-r from-[#E6F4EF] via-[#F4FBF8] to-white p-5 sm:p-6 min-h-[140px] flex items-center text-[#172B3A] shadow-xs">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -bottom-8 h-36 w-36 rounded-full bg-[#2FA77B]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 bottom-0 h-28 w-44 rounded-t-3xl bg-[#12634F]/5 hidden md:block"
        />
        <div className="relative w-full flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#12634F] text-white font-extrabold flex items-center justify-center text-base sm:text-lg shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#12634F] uppercase tracking-wider mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#2FA77B]" />
                <span>Ruang Kerja Pendidik</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#172B3A] truncate">
                  <span className="font-medium text-[#718096]">Selamat Datang, </span>
                  <span>{teacherName}</span>
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#12634F]/10 border border-[#12634F]/20 text-[#12634F]">
                  {roleLabel}
                </span>
                {nip !== '-' && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#E5ECE9] text-[#718096] font-mono">
                    NIP: {nip}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs sm:text-sm text-[#718096] font-medium">
                {todayCount} sesi mengajar hari ini &middot; {classes.length} rombel diampu
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/guru/jurnal"
              className="px-3.5 py-2 rounded-xl bg-[#12634F] hover:bg-[#104C40] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">Jurnal &amp; Presensi</span>
            </Link>
            <Link
              href="/guru/nilai"
              className="px-3.5 py-2 rounded-xl bg-white border border-[#E5ECE9] text-[#172B3A] hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#12634F]" />
              <span className="truncate">Buku Nilai</span>
            </Link>
            <Link
              href="/guru/tugas"
              className="col-span-2 sm:col-span-1 px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E5ECE9] text-[#172B3A] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <CheckSquare className="w-4 h-4 shrink-0 text-[#2FA77B]" />
              <span>Tugas ({assignments.length})</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Pintasan cepat mobile-first */}
      <div className="flex sm:grid sm:grid-cols-4 lg:grid-cols-7 gap-2.5 overflow-x-auto pb-1 sm:pb-0 snap-x">
        {quickLinks.map((q) => {
          const QIcon = q.icon;
          return (
            <Link
              key={q.href}
              href={q.href}
              className="snap-start shrink-0 min-w-[155px] sm:min-w-0 bg-white/95 border border-slate-200/90 rounded-xl p-2.5 shadow-2xs portal-card-hover flex items-center gap-2.5 group"
            >
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${q.tone}`}>
                <QIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-900 transition-colors">
                  {q.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{q.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Metrik ringkas (live) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          tone="blue"
          icon={<Users className="w-4 h-4" />}
          label="Rombel & Siswa"
          value={totalStudents}
          unit="Siswa"
          sub={classes.length + ' rombel diampu'}
          href="/guru/siswa"
          cta="Daftar siswa"
        />
        <MetricCard
          tone="indigo"
          icon={<Calendar className="w-4 h-4" />}
          label="Jadwal Hari Ini"
          value={todayCount}
          unit="Sesi"
          sub="Lihat jadwal mingguan"
          href="/guru/jadwal"
          cta="Buka jadwal"
        />
        <MetricCard
          tone="amber"
          icon={<CheckSquare className="w-4 h-4" />}
          label="Tugas Perlu Dinilai"
          value={pendingGrading}
          unit="Berkas"
          sub={assignments.length + ' tugas aktif'}
          href="/guru/tugas"
          cta="Periksa tugas"
        />
        <MetricCard
          tone="emerald"
          icon={<CalendarCheck className="w-4 h-4" />}
          label="Jurnal Belum Diisi"
          value={pendingJournals}
          unit="Sesi"
          sub="Lengkapi administrasi KBM"
          href="/guru/jurnal"
          cta="Isi jurnal"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Kolom kiri: jadwal hari ini + antrean penilaian */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <SectionCard
            tone="indigo"
            icon={<Clock className="w-4 h-4" />}
            title="Jadwal Tatap Muka Hari Ini"
            subtitle={`${todaySchedules.length} sesi terjadwal`}
            action={
              <Link href="/guru/jadwal" className="text-xs font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1">
                Mingguan <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {todaySchedules.length === 0 ? (
              <EmptyState title="Tidak ada jadwal hari ini" description="Jadwal mengajar untuk hari ini belum ada atau libur." />
            ) : (
              <div className="space-y-2.5">
                {todaySchedules.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl border border-slate-200/90 bg-gradient-to-r from-slate-50/80 to-white hover:border-indigo-200 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${s.isAttendanceRecorded ? 'bg-emerald-500' : 'bg-amber-500'}`}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-xs font-bold text-slate-800">{s.startTime} - {s.endTime} WIB</span>
                      </div>
                      <span className="text-xs text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        {s.roomName || 'Ruang KBM'}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-slate-900">
                      {s.subjectName} <span className="font-medium text-slate-500">({s.className})</span>
                    </h4>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ' +
                          (s.isAttendanceRecorded
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200')
                        }
                      >
                        {s.isAttendanceRecorded ? 'Presensi terisi' : 'Presensi belum difinalkan'}
                      </span>
                      <Link href="/guru/jurnal" className="text-xs font-bold text-emerald-800 hover:underline inline-flex items-center gap-1">
                        Input jurnal <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="amber"
            icon={<CheckSquare className="w-4 h-4" />}
            title="Antrean Penilaian Tugas"
            subtitle="Tugas dengan pengumpulan yang belum dinilai"
            action={<Link href="/guru/tugas" className="text-xs font-bold text-blue-900 hover:text-blue-950 inline-flex items-center gap-1">Semua tugas <ChevronRight className="w-3.5 h-3.5" /></Link>}
          >
            {assignmentsQuery.isLoading ? (
              <LoadingSpinner label="Memuat tugas..." size="sm" />
            ) : gradeQueue.length === 0 ? (
              <EmptyState title="Tidak ada antrean penilaian" description="Semua pengumpulan tugas sudah dinilai." />
            ) : (
              <div className="space-y-2">
                {gradeQueue.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-amber-200 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{a.title}</p>
                      <p className="text-xs text-slate-500 truncate">{a.subjectName} &middot; {a.className}</p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                        {Math.max(0, (a.submittedCount || 0) - (a.gradedCount || 0))} perlu dinilai
                      </span>
                      <Link href={`/guru/tugas/${a.id}/penilaian`} className="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors">
                        Nilai <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Kolom kanan: perizinan (walas) + pengumuman */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {isHomeroom && (
            <SectionCard
              tone="emerald"
              icon={<UserCheck className="w-4 h-4" />}
              title="Perizinan Siswa Binaan"
              subtitle="Menunggu persetujuan wali kelas"
              action={<Link href="/guru/perizinan" className="text-xs font-bold text-blue-900 hover:underline">Kelola</Link>}
            >
              {leavesQuery.isLoading ? (
                <LoadingSpinner label="Memuat perizinan..." size="sm" />
              ) : pendingLeaves.length === 0 ? (
                <EmptyState title="Tidak ada pengajuan izin" description="Belum ada perizinan siswa yang menunggu persetujuan." />
              ) : (
                <div className="space-y-2">
                  {pendingLeaves.map((leave) => (
                    <div key={leave.id} className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-200 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold truncate">{leave.studentName || (leave as any).student?.full_name || 'Siswa'}</h4>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200 uppercase shrink-0">{leave.leave_type}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{formatDate(leave.start_date)} &ndash; {formatDate(leave.end_date)}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5 truncate">{leave.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          <SectionCard tone="blue" icon={<BookOpen className="w-4 h-4" />} title="Pengumuman & Agenda" subtitle="Informasi dari sekolah">
            {announcementsQuery.isLoading ? (
              <LoadingSpinner label="Memuat pengumuman..." size="sm" />
            ) : announcements.length === 0 ? (
              <EmptyState title="Belum ada pengumuman" description="Belum ada pengumuman terbaru dari sekolah." />
            ) : (
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-2.5 rounded-xl border border-slate-200 bg-white border-l-4 border-l-blue-900 hover:bg-slate-50/70 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 font-mono">{formatDate(ann.publish_at || ann.published_at || ann.created_at)}</span>
                      {ann.priority && <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-white uppercase">{ann.priority}</span>}
                    </div>
                    <h4 className="text-xs font-bold mt-0.5 leading-snug">{ann.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{ann.content || ann.body}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

const METRIC_TONE_STYLES = {
  blue: {
    iconWrap: 'bg-blue-50 text-blue-900 border-blue-200',
    accentBorder: 'hover:border-blue-300',
    ctaHover: 'hover:text-blue-900 group-hover:text-blue-900',
  },
  indigo: {
    iconWrap: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accentBorder: 'hover:border-indigo-300',
    ctaHover: 'hover:text-indigo-800 group-hover:text-indigo-800',
  },
  amber: {
    iconWrap: 'bg-amber-50 text-amber-700 border-amber-200',
    accentBorder: 'hover:border-amber-300',
    ctaHover: 'hover:text-amber-800 group-hover:text-amber-800',
  },
  emerald: {
    iconWrap: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentBorder: 'hover:border-emerald-300',
    ctaHover: 'hover:text-emerald-800 group-hover:text-emerald-800',
  },
} as const;

type CardTone = keyof typeof METRIC_TONE_STYLES;

function MetricCard({
  icon,
  label,
  value,
  unit,
  sub,
  href,
  cta,
  tone = 'blue',
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit: string;
  sub: string;
  href: string;
  cta: string;
  tone?: CardTone;
}) {
  const t = METRIC_TONE_STYLES[tone];
  return (
    <div className={`bg-white/95 border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs portal-card-hover ${t.accentBorder} flex flex-col justify-between`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <span className="text-[11px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider truncate">{label}</span>
        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${t.iconWrap}`}>{icon}</div>
      </div>
      <div className="my-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">{value}</span>
          <span className="text-xs sm:text-sm font-bold text-slate-500">{unit}</span>
        </div>
        <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">{sub}</p>
      </div>
      <div className="pt-2 border-t border-slate-100">
        <Link href={href} className={`text-xs font-bold text-slate-700 flex items-center justify-between group transition-colors ${t.ctaHover}`}>
          <span>{cta}</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-all" />
        </Link>
      </div>
    </div>
  );
}

function SectionCard({
  icon,
  title,
  subtitle,
  action,
  tone = 'blue',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  tone?: CardTone;
  children: React.ReactNode;
}) {
  const t = METRIC_TONE_STYLES[tone];
  return (
    <div className="bg-white/95 border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${t.iconWrap}`}>{icon}</div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
