'use client';

import React, { useMemo, useState } from 'react';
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
  Bell,
  School,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import {
  useTeacherDashboard,
  useTeacherClasses,
  useTeacherSchedules,
} from '@/lib/use-teacher-data';
import { useSchoolAnnouncements } from '@/lib/use-student-data';
import { useTeacherAssignments, useHomeroomLeaveRequests } from '@/features/portal/guru/use-guru-portal';
import { useTeacherReminders, TeacherReminderItem } from '@/features/portal/guru/teacher-lms-portal-api';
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
  const remindersQuery = useTeacherReminders();
  const [reminderFilter, setReminderFilter] = useState<string>('all');
  const [snoozedIds, setSnoozedIds] = useState<Record<string, boolean>>({});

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

  const reminderCounts = remindersQuery.data?.counts;
  const uniqueSubjectsCount = useMemo(() => {
    const sIds = new Set(schedules.map((s) => s.subjectId).filter(Boolean));
    return sIds.size || 1;
  }, [schedules]);

  const combinedReminders = useMemo<TeacherReminderItem[]>(() => {
    const serverItems = remindersQuery.data?.reminders ?? [];
    if (serverItems.length > 0) return serverItems;
    const derived: TeacherReminderItem[] = [];
    if (pendingJournals > 0) {
      derived.push({
        id: 'rem-jurnal-today',
        level: 'urgent',
        category: 'jurnal',
        badge: 'Jurnal KBM',
        title: `${pendingJournals} sesi jadwal hari ini belum diisi jurnal & presensi`,
        detail: 'Lengkapi topik materi dan status kehadiran siswa di kelas.',
        href: '/portal/guru/jurnal',
        ctaLabel: 'Isi Jurnal',
      });
    }
    if (pendingGrading > 0) {
      derived.push({
        id: 'rem-grading',
        level: 'warning',
        category: 'nilai',
        badge: 'Penilaian Tugas',
        title: `${pendingGrading} pengumpulan tugas menunggu koreksi & skor`,
        detail: 'Periksa jawaban siswa agar nilai tersinkron ke buku nilai.',
        href: '/portal/guru/tugas',
        ctaLabel: 'Nilai Tugas',
      });
    }
    if (isHomeroom && pendingLeaves.length > 0) {
      derived.push({
        id: 'rem-izin',
        level: 'warning',
        category: 'izin',
        badge: 'Perizinan Siswa',
        title: `${pendingLeaves.length} pengajuan izin/sakit siswa menunggu keputusan`,
        detail: 'Tinjau alasan & lampiran bukti izin dari wali murid.',
        href: '/portal/guru/perizinan',
        ctaLabel: 'Tinjau Izin',
      });
    }
    return derived;
  }, [remindersQuery.data?.reminders, pendingJournals, pendingGrading, isHomeroom, pendingLeaves.length]);

  const visibleReminders = combinedReminders.filter((r) => {
    if (snoozedIds[r.id]) return false;
    if (reminderFilter === 'all') return true;
    if (reminderFilter === 'urgent') return r.level === 'urgent';
    return r.category === reminderFilter;
  });
  const snoozedCount = Object.values(snoozedIds).filter(Boolean).length;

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
      {/* Hero identitas guru (Executive Navy) */}
      <div className="guru-hero relative overflow-hidden rounded-2xl p-5 sm:p-6 min-h-[146px] flex items-center text-white shadow-lg shadow-slate-900/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative w-full flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 text-white font-extrabold flex items-center justify-center text-base sm:text-lg shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-200 uppercase tracking-wider mb-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Ruang Kerja Pendidik</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white truncate">
                  <span className="font-medium text-blue-100/85">Selamat Datang, </span>
                  <span>{teacherName}</span>
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/15 border border-white/25 text-white">
                  {roleLabel}
                </span>
                {nip !== '-' && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 border border-white/20 text-blue-100 font-mono">
                    NIP: {nip}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs sm:text-sm text-blue-100/90 font-medium">
                {todayCount} sesi mengajar hari ini &middot; {classes.length} rombel diampu &middot; {combinedReminders.length} pengingat aktif
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/portal/guru/tugas"
              className="px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-blue-50 text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0 text-blue-700" />
              <span className="truncate">Buat Tugas</span>
            </Link>
            <Link
              href="/guru/jurnal"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">Jurnal &amp; Presensi</span>
            </Link>
            <Link
              href="/portal/guru/materi"
              className="col-span-2 sm:col-span-1 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Buat Materi</span>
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
              className="snap-start shrink-0 min-w-[155px] sm:min-w-0 portal-card portal-card-hover p-2.5 flex items-center gap-2.5 group"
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

      {/* 7 Widget Ringkasan Aktivitas Guru (Dokumen Hal. 4) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <Link href="/portal/guru/kelas" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <School className="w-4 h-4 text-blue-700" />
            <span className="text-[10px] font-bold uppercase">Kelas</span>
          </div>
          <div className="text-2xl font-black text-blue-900 tabular-nums">{classes.length}</div>
          <div className="text-[11px] font-bold text-slate-700">Kelas Diampu</div>
        </Link>
        <Link href="/portal/guru/mapel" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <BookOpen className="w-4 h-4 text-indigo-700" />
            <span className="text-[10px] font-bold uppercase">Mapel</span>
          </div>
          <div className="text-2xl font-black text-indigo-700 tabular-nums">{uniqueSubjectsCount}</div>
          <div className="text-[11px] font-bold text-slate-700">Mata Pelajaran</div>
        </Link>
        <Link href="/guru/siswa" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <Users className="w-4 h-4 text-sky-700" />
            <span className="text-[10px] font-bold uppercase">Siswa</span>
          </div>
          <div className="text-2xl font-black text-sky-700 tabular-nums">{totalStudents}</div>
          <div className="text-[11px] font-bold text-slate-700">Total Siswa</div>
        </Link>
        <Link href="/guru/tugas" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <CheckSquare className="w-4 h-4 text-emerald-700" />
            <span className="text-[10px] font-bold uppercase">Tugas</span>
          </div>
          <div className="text-2xl font-black text-emerald-700 tabular-nums">{assignments.length}</div>
          <div className="text-[11px] font-bold text-slate-700">Tugas Aktif</div>
        </Link>
        <Link href="/guru/tugas" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <ClipboardCheck className="w-4 h-4 text-amber-600" />
            <span className="text-[10px] font-bold uppercase">Koreksi</span>
          </div>
          <div className="text-2xl font-black text-amber-600 tabular-nums">{pendingGrading}</div>
          <div className="text-[11px] font-bold text-slate-700">Belum Dinilai</div>
        </Link>
        <Link href="/guru/ujian" className="portal-card portal-card-hover p-3 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <MonitorPlay className="w-4 h-4 text-violet-700" />
            <span className="text-[10px] font-bold uppercase">CBT</span>
          </div>
          <div className="text-2xl font-black text-violet-700 tabular-nums">{reminderCounts?.exams_count ?? 0}</div>
          <div className="text-[11px] font-bold text-slate-700">Ujian &amp; CBT</div>
        </Link>
        <Link href="/portal/guru/materi" className="portal-card portal-card-hover p-3 space-y-1 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400">
            <BookOpen className="w-4 h-4 text-teal-700" />
            <span className="text-[10px] font-bold uppercase">Materi</span>
          </div>
          <div className="text-2xl font-black text-teal-700 tabular-nums">{reminderCounts?.published_materials ?? 0}</div>
          <div className="text-[11px] font-bold text-slate-700">Materi Terbit</div>
        </Link>
      </div>

      {/* Smart Reminder Pekerjaan Guru */}
      <section className="portal-card p-4 border-l-4 border-l-amber-500 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>Pengingat Tugas &amp; Administrasi Guru ({combinedReminders.length} Aktif)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Mendeteksi otomatis jurnal yang belum diisi, nilai menunggu koreksi, perizinan siswa, &amp; forum diskusi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `Semua (${combinedReminders.length})` },
              { id: 'urgent', label: 'Mendesak' },
              { id: 'jurnal', label: 'Jurnal & Izin' },
              { id: 'nilai', label: 'Input Nilai' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReminderFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  reminderFilter === tab.id
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {snoozedCount > 0 && (
              <button
                type="button"
                onClick={() => setSnoozedIds({})}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Tampilkan {snoozedCount} Ditunda
              </button>
            )}
          </div>
        </div>

        {visibleReminders.length === 0 ? (
          <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
            Seluruh pengingat pada filter ini telah selesai atau sedang ditunda.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleReminders.map((rem) => (
              <div
                key={rem.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mb-1 ${
                      rem.level === 'urgent' ? 'guru-pill-rose' : 'guru-pill-amber'
                    }`}
                  >
                    {rem.badge}
                  </span>
                  <p className="text-xs font-extrabold text-slate-900 truncate">{rem.title}</p>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{rem.detail}</p>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <Link
                    href={rem.href}
                    className="px-3 py-1 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-bold text-center"
                  >
                    {rem.ctaLabel}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSnoozedIds((prev) => ({ ...prev, [rem.id]: true }))}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
                  >
                    Nanti
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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
    <div className={`portal-card portal-card-hover p-3.5 ${t.accentBorder} flex flex-col justify-between`}>
      <div className="flex items-center gap-2">
        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${t.iconWrap}`}>{icon}</div>
        <span className="min-w-0 truncate text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</span>
      </div>
      <div className="mt-2.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold leading-none tracking-tight tabular-nums text-slate-900">{value}</span>
          <span className="text-xs sm:text-sm font-bold text-slate-400">{unit}</span>
        </div>
        <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">{sub}</p>
      </div>
      <div className="mt-2.5 border-t border-slate-100 pt-2">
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
    <div className="portal-card p-3.5 sm:p-4">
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
