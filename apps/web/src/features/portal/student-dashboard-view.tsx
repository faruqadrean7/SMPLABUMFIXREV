'use client';

import React from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  Award,
  CheckSquare,
  MonitorPlay,
  Clock,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Calendar,
  FileSpreadsheet,
  Sparkles,
  MessageSquare,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useStudentDashboard, useStudentTasks, useSchoolAnnouncements } from '@/lib/use-student-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { Labi } from './mascot/labi';
import { StudentLoading, StudentError } from './mascot/student-states';
import { StatTile } from './mascot/student-ui';
import { TahfidzWidget } from './student-programs/tahfidz-widget';
import { IcpWidget } from './student-programs/icp-widget';
import { InklusiWidget } from './student-programs/inklusi-widget';
import { RegulerWidget } from './student-programs/reguler-widget';
import { useStudentMobileViewport } from './use-student-mobile-viewport';
import { StudentMobileDashboard } from './student-mobile-dashboard';
import { SafetyCounselingCard } from './safety-counseling-card';

function formatDate(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getTaskStatusMeta(status: string): { label: string; pillClass: string } {
  switch (status) {
    case 'draf':
      return { label: 'Sedang dikerjakan', pillClass: 'siswa-pill-doing' };
    case 'dikumpulkan':
      return { label: 'Sudah dikumpulkan', pillClass: 'siswa-pill-submitted' };
    case 'dinilai':
      return { label: 'Sudah dinilai', pillClass: 'siswa-pill-graded' };
    case 'terlambat':
      return { label: 'Terlambat', pillClass: 'siswa-pill-late' };
    default:
      return { label: 'Belum dikerjakan', pillClass: 'siswa-pill-todo' };
  }
}

export function StudentDashboardView() {
  const isMobile = useStudentMobileViewport();
  const { user } = useAuth();
  const dash = useStudentDashboard();
  const tasksQuery = useStudentTasks();
  const announcementsQuery = useSchoolAnnouncements();

  const data = dash.data;
  const tasks = tasksQuery.data ?? [];
  const announcements = announcementsQuery.data ?? [];

  const name = data?.name || user?.full_name || user?.name || 'Siswa';
  const className = data?.className || '-';
  const todaySchedule = data?.todaySchedule ?? [];
  const upcomingExams = data?.upcomingExams ?? [];

  const activeTasks = tasks.filter((t) => t.status === 'aktif' || t.status === 'draf');
  const lateTasksCount =
    data?.lateTasksCount ?? tasks.filter((t) => t.status === 'terlambat').length;
  const urgentTasks = tasks
    .filter((t) => t.status !== 'dinilai')
    .slice(0, 4);

  const weeklyGoalPercent = data?.weeklyGoalPercent ?? 0;
  const streakDays = data?.streakDays ?? 0;
  const activityPoints = data?.activityPoints ?? data?.totalAchievements ?? 0;
  const newMaterialsCount = data?.newMaterialsCount ?? 0;
  const unreadDiscussionsCount = data?.unreadDiscussionsCount ?? 0;
  const learningTrend = data?.learningTrend ?? [];

  if (dash.isLoading) return <StudentLoading label="Menyiapkan portal kamu..." />;
  if (dash.isError) {
    return (
      <StudentError
        message="Gagal memuat dashboard siswa. Coba lagi ya."
        onRetry={() => dash.refetch()}
      />
    );
  }

  const greeting =
    activeTasks.length > 0 || upcomingExams.length > 0
      ? `Ada ${upcomingExams.length} ujian mendatang dan ${activeTasks.length} tugas aktif minggu ini. Semangat ya!`
      : 'Tidak ada tugas mendesak hari ini. Tetap jaga konsistensi belajarmu!';

  const quickLinks = [
    {
      href: '/portal/siswa/pembelajaran',
      label: 'Pembelajaran',
      sub: 'Materi & bab mapel',
      icon: BookOpen,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      href: '/portal/siswa/tugas',
      label: 'Tugas & PR',
      sub: 'Kerjakan & kumpul',
      icon: CheckSquare,
      tone: 'bg-rose-50 text-rose-700 border-rose-200',
    },
    {
      href: '/portal/siswa/cbt',
      label: 'Ujian CBT',
      sub: 'Ruang evaluasi online',
      icon: MonitorPlay,
      tone: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      href: '/portal/siswa/jadwal',
      label: 'Jadwal & Kalender',
      sub: 'Mapel & agenda',
      icon: Calendar,
      tone: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      href: '/portal/siswa/nilai',
      label: 'Nilai & Rapor',
      sub: 'Capaian semester',
      icon: FileSpreadsheet,
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  ];

  // Bangun polyline SVG jika tersedia data tren
  const svgPoints = learningTrend
    .map((p, idx) => {
      const step = learningTrend.length > 1 ? 260 / (learningTrend.length - 1) : 0;
      const x = Math.round(28 + idx * step);
      const clamped = Math.max(60, Math.min(100, p.score));
      const y = Math.round(110 - ((clamped - 60) / 40) * 85);
      return `${x},${y}`;
    })
    .join(' ');

  if (isMobile) return <StudentMobileDashboard name={name} data={data} tasks={tasks} announcements={announcements}
    tasksLoading={tasksQuery.isLoading} tasksError={tasksQuery.isError} onRetryTasks={() => { void tasksQuery.refetch(); }} />;

  return (
      <div className="flex flex-col gap-4 text-slate-900 portal-fade-up">
      {/* Hero Banner dengan Maskot Labi & Progres Mingguan */}
      <section className="siswa-hero relative flex flex-col lg:flex-row lg:items-center justify-between gap-4 overflow-hidden rounded-[1.25rem] p-5 sm:p-6 text-white shadow-lg shadow-indigo-900/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl"
        />

        <div className="relative min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-xs">
              SMP Lab Malang
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-xs">
              Kelas {className}
            </span>
            {data?.programBadge && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-xs">
                <Sparkles className="w-3 h-3 text-amber-200" />
                {data.programBadge}
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Halo, {name.split(' ')[0] || 'Siswa'}!
          </h1>
          <p className="text-xs sm:text-sm text-blue-50/95 max-w-2xl leading-relaxed">
            {name} &middot; NIS {data?.nis || '-'} &middot; Kamu telah menyelesaikan{' '}
            <strong>{weeklyGoalPercent}%</strong> target belajar mingguan
            {streakDays > 0 ? (
              <>
                {' '}dan menjaga streak <strong>{streakDays} hari</strong>
              </>
            ) : null}
            .
          </p>

          <div className="max-w-md pt-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-white/90 mb-1">
              <span>Target Belajar Mingguan</span>
              <span>{weeklyGoalPercent}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-teal-200 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, weeklyGoalPercent))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-3 shrink-0 self-end lg:self-center">
          <div className="max-w-[240px] rounded-2xl border border-white/30 bg-white/15 px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-sm">
            <strong className="text-amber-200">Labi:</strong> &ldquo;{greeting}&rdquo;
          </div>
          <Labi expression="wave" size={76} className="shrink-0 drop-shadow-md" />
        </div>
      </section>

      {/* Pintasan Belajar Cepat */}
      <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-2.5 overflow-x-auto pb-1 sm:pb-0 snap-x">
        {quickLinks.map((q) => {
          const QIcon = q.icon;
          return (
            <Link
              key={q.href}
              href={q.href}
              className="snap-start shrink-0 min-w-[152px] sm:min-w-0 portal-card portal-card-hover p-3 flex items-center gap-2.5 group"
            >
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${q.tone}`}>
                <QIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                  {q.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{q.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 6 Kartu Ringkasan Aktivitas (Sesuai Prototipe) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatTile
          icon={CheckSquare}
          label="Tugas aktif"
          value={activeTasks.length}
          unit="tugas"
          sub="Belum selesai"
          tone="sun"
          href="/portal/siswa/tugas"
          cta="Kerjakan"
        />
        <StatTile
          icon={AlertCircle}
          label="Tugas terlambat"
          value={lateTasksCount}
          unit="tugas"
          sub="Melewati tenggat"
          tone="coral"
          href="/portal/siswa/tugas?status=terlambat"
          cta="Cek tugas"
        />
        <StatTile
          icon={MonitorPlay}
          label="Ujian mendatang"
          value={upcomingExams.length}
          unit="ujian"
          sub="Jadwal CBT"
          tone="grape"
          href="/portal/siswa/cbt"
          cta="Buka CBT"
        />
        <StatTile
          icon={BookOpen}
          label="Materi baru"
          value={newMaterialsCount}
          unit="materi"
          sub="Modul pelajaran"
          tone="sky"
          href="/portal/siswa/pembelajaran"
          cta="Belajar"
        />
        <StatTile
          icon={MessageSquare}
          label="Diskusi baru"
          value={unreadDiscussionsCount}
          unit="topik"
          sub="Forum & pesan"
          tone="sky"
          href="/portal/siswa/diskusi"
          cta="Buka forum"
        />
        <StatTile
          icon={CalendarCheck}
          label="Kehadiran"
          value={data?.attendanceRate == null ? '—' : `${data.attendanceRate}%`}
          sub="Rekap semester"
          tone="mint"
          href="/portal/siswa/kehadiran"
          cta="Lihat detail"
        />
      </div>

      {/* Widget Program Khusus Siswa */}
      {data?.programType === 'tahfidz' && <TahfidzWidget profile={data.programProfile} />}
      {data?.programType === 'icp' && <IcpWidget profile={data.programProfile} />}
      {data?.programType === 'inklusi' && <InklusiWidget profile={data.programProfile} />}
      {(!data?.programType || data?.programType === 'reguler') && <RegulerWidget profile={data?.programProfile} />}

      {/* Grid Utama 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Kolom Kiri (7/12): Jadwal Hari Ini & Tugas Segera */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <SectionCard
            tone="sky"
            icon={<Clock className="w-4 h-4" />}
            title="Jadwal Pelajaran Hari Ini"
            subtitle={`${todaySchedule.length} sesi terjadwal · Sinkron Modul Akademik`}
            action={
              <Link
                href="/portal/siswa/jadwal"
                className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1"
              >
                Lihat Lengkap <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {todaySchedule.length === 0 ? (
              <EmptyState
                title="Tidak ada jadwal hari ini"
                description="Jadwal pelajaran untuk hari ini belum tersedia atau hari libur."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
                      <th className="py-2 pr-3 font-bold">Jam</th>
                      <th className="py-2 pr-3 font-bold">Mata Pelajaran</th>
                      <th className="py-2 pr-3 font-bold hidden sm:table-cell">Guru</th>
                      <th className="py-2 font-bold text-right">Ruang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todaySchedule.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 pr-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {s.startTime}–{s.endTime}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {s.subjectName}
                          <span className="block sm:hidden text-[11px] font-normal text-slate-500">
                            {s.teacherName}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600 hidden sm:table-cell">{s.teacherName}</td>
                        <td className="py-2.5 text-right">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                            {s.roomName}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="coral"
            icon={<CheckSquare className="w-4 h-4" />}
            title="Tugas yang Harus Segera Dikerjakan"
            subtitle="Pantau status progres dan tenggat pengumpulan"
            action={
              <Link
                href="/portal/siswa/tugas"
                className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1"
              >
                Semua Tugas <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {tasksQuery.isLoading ? (
              <LoadingSpinner label="Memuat tugas..." size="sm" />
            ) : urgentTasks.length === 0 ? (
              <EmptyState
                title="Tidak ada tugas aktif"
                description="Semua tugas sudah dikumpulkan atau dinilai. Kerja bagus!"
              />
            ) : (
              <div className="space-y-2.5">
                {urgentTasks.map((t) => {
                  const statusMeta = getTaskStatusMeta(t.status);
                  return (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/20 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusMeta.pillClass}`}>
                            {statusMeta.label}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 truncate">
                            {t.subjectName} &middot; {t.teacherName}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 truncate">{t.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Deadline:{' '}
                          <strong className={t.status === 'terlambat' ? 'text-rose-600' : 'text-slate-700'}>
                            {formatDate(t.dueDate)} {t.dueTime}
                          </strong>
                        </p>
                      </div>
                      <Link
                        href={`/portal/siswa/tugas?task=${encodeURIComponent(t.id)}`}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors shrink-0"
                      >
                        Buka Tugas <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Kolom Kanan (5/12): Perkembangan Belajar Privat, Ujian, & Pengumuman */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <SectionCard
            tone="indigo"
            icon={<TrendingUp className="w-4 h-4" />}
            title="Perkembangan Belajar Saya"
            subtitle="Hanya nilai terpublikasi & pribadi (tanpa leaderboard)"
            action={
              <Link
                href="/portal/siswa/nilai"
                className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1"
              >
                Detail Nilai <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Rata-rata</div>
                <div className="text-lg font-extrabold text-indigo-600">
                  {data?.overallGradeAvg != null ? data.overallGradeAvg : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Materi Selesai</div>
                <div className="text-lg font-extrabold text-emerald-600">
                  {data?.materialCompletionRate != null ? `${data.materialCompletionRate}%` : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Poin Aktivitas</div>
                <div className="text-lg font-extrabold text-amber-600 flex items-center gap-1">
                  <Award className="w-4 h-4" />
                  {activityPoints}
                </div>
              </div>
            </div>

            {learningTrend.length > 0 ? (
              <svg
                viewBox="0 0 320 135"
                className="w-full rounded-xl border border-slate-200 bg-slate-50"
                role="img"
                aria-label="Grafik perkembangan nilai pribadi"
              >
                <line x1="20" y1="25" x2="305" y2="25" stroke="#e2e8f0" strokeDasharray="3" />
                <line x1="20" y1="68" x2="305" y2="68" stroke="#e2e8f0" strokeDasharray="3" />
                <line x1="20" y1="110" x2="305" y2="110" stroke="#e2e8f0" />
                {learningTrend.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={svgPoints}
                  />
                )}
                {learningTrend.map((p, idx) => {
                  const step = learningTrend.length > 1 ? 260 / (learningTrend.length - 1) : 0;
                  const x = Math.round(28 + idx * step);
                  const clamped = Math.max(60, Math.min(100, p.score));
                  const y = Math.round(110 - ((clamped - 60) / 40) * 85);
                  return (
                    <g key={p.month}>
                      <circle cx={x} cy={y} r="5" fill="#fff" stroke="#4f46e5" strokeWidth="3" />
                      <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e293b">
                        {p.score}
                      </text>
                      <text x={x} y="126" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64748b">
                        {p.month}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                Grafik tren nilai pribadi akan muncul setelah nilai komponen dipublikasikan oleh guru.
              </div>
            )}

            {data?.studyFocusNote && (
              <p className="text-xs text-slate-600 mt-2.5 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2">
                <strong>Fokus Peningkatan:</strong> {data.studyFocusNote}
              </p>
            )}
          </SectionCard>

          <SectionCard
            tone="sun"
            icon={<MonitorPlay className="w-4 h-4" />}
            title="Ujian Mendatang"
            subtitle="Jadwal CBT aktif & terjadwal"
            action={
              <Link
                href="/portal/siswa/cbt"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                Buka CBT <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {upcomingExams.length === 0 ? (
              <EmptyState title="Belum ada ujian" description="Belum ada ujian yang dijadwalkan." />
            ) : (
              <div className="divide-y divide-slate-200">
                {upcomingExams.map((e) => (
                  <div
                    key={e.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-slate-900 truncate">{e.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {e.subjectName} &middot; {e.durationMinutes} menit &middot; {e.totalQuestions} soal
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 font-mono shrink-0">{formatDate(e.startTime)}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="mint"
            icon={<BookOpen className="w-4 h-4" />}
            title="Pengumuman Terbaru"
            subtitle="Sekolah, Wali Kelas & Guru Mapel"
            action={
              <Link
                href="/portal/siswa/pengumuman"
                className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {announcementsQuery.isLoading ? (
              <LoadingSpinner label="Memuat pengumuman..." size="sm" />
            ) : announcements.length === 0 ? (
              <EmptyState
                title="Belum ada pengumuman"
                description="Belum ada pengumuman terbaru dari sekolah."
              />
            ) : (
              <div className="divide-y divide-slate-200">
                {announcements.slice(0, 3).map((ann) => (
                  <Link
                    key={ann.id}
                    href="/portal/siswa/pengumuman"
                    className="block py-2.5 first:pt-0 last:pb-0 hover:bg-slate-50/70 transition-colors rounded-md px-1 -mx-1"
                  >
                    <span className="text-xs text-slate-500 font-mono">
                      {formatDate(ann.publish_at || ann.published_at || ann.created_at)}
                    </span>
                    <h4 className="text-xs font-semibold mt-0.5 leading-snug text-slate-900">{ann.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{ann.content || ann.body}</p>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Ruang Aman & Lapor Perundungan */}
      <SafetyCounselingCard role="student" />
    </div>
  );
}

const SISWA_SECTION_TONES = {
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  coral: 'bg-rose-50 text-rose-700 border-rose-200',
  sun: 'bg-amber-50 text-amber-700 border-amber-200',
  mint: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
} as const;

type SiswaSectionTone = keyof typeof SISWA_SECTION_TONES;

function SectionCard({
  icon,
  title,
  subtitle,
  action,
  tone = 'sky',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  tone?: SiswaSectionTone;
  children: React.ReactNode;
}) {
  return (
    <div className="portal-card p-4">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${SISWA_SECTION_TONES[tone]}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
