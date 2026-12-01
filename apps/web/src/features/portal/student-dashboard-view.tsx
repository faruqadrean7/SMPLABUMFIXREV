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
import { SafetyCounselingCard } from './safety-counseling-card';

function formatDate(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function StudentDashboardView() {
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
  const activeTasks = tasks.filter((t) => t.status === 'aktif');

  if (dash.isLoading) return <StudentLoading label="Menyiapkan portal kamu..." />;
  if (dash.isError) return <StudentError message="Gagal memuat dashboard siswa. Coba lagi ya." onRetry={() => dash.refetch()} />;

  // Friendly contextual greeting built from existing counts (no new logic/data).
  const greeting = activeTasks.length > 0 || upcomingExams.length > 0
    ? `Hari ini ada ${activeTasks.length} tugas & ${upcomingExams.length} ujian. Semangat ya! 💪`
    : 'Tidak ada tugas mendesak hari ini. Tetap semangat belajar! 🌟';

  const quickLinks = [
    {
      href: '/siswa/jadwal',
      label: 'Jadwal Hari Ini',
      sub: 'Lihat mapel & ruang',
      icon: Calendar,
      tone: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      href: '/siswa/tugas',
      label: 'Tugas & PR',
      sub: 'Kerjakan & kumpul',
      icon: CheckSquare,
      tone: 'bg-rose-50 text-rose-700 border-rose-200',
    },
    {
      href: '/siswa/cbt',
      label: 'Ujian CBT',
      sub: 'Ruang evaluasi online',
      icon: MonitorPlay,
      tone: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      href: '/siswa/nilai',
      label: 'Nilai & Rapor',
      sub: 'Capaian semester',
      icon: FileSpreadsheet,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      href: '/siswa/poin',
      label: 'Poin Prestasi',
      sub: 'Catatan positif',
      icon: Award,
      tone: 'bg-violet-50 text-violet-700 border-violet-200',
    },
  ];

  return (
    <div className="flex flex-col gap-3.5 text-slate-900 portal-fade-up">
      {/* Playful hero greeting with Labi */}
      <div className="relative flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#38bdf8] p-5 sm:p-6 text-white shadow-lg shadow-blue-900/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 bottom-0 h-28 w-44 rounded-t-3xl bg-white/10 backdrop-blur-xs hidden md:block"
        />
        <div className="relative flex items-center gap-4 min-w-0 flex-1">
          <div className="shrink-0">
            <Labi expression="wave" size={72} className="shrink-0 drop-shadow-md" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl sm:text-2xl font-extrabold tracking-tight">Halo, {name.split(' ')[0]}! 👋</h1>
              {data?.programBadge && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  {data.programBadge}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs sm:text-sm font-medium text-blue-50">{className} &middot; NIS {data?.nis || '-'}</p>
            <div className="mt-2.5 inline-block rounded-full border border-white/30 bg-white/20 px-3.5 py-1.5 text-xs sm:text-sm font-semibold backdrop-blur-xs shadow-2xs">
              {greeting}
            </div>
          </div>
        </div>
      </div>

      {/* Pintasan belajar cepat mobile-first */}
      <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-2.5 overflow-x-auto pb-1 sm:pb-0 snap-x">
        {quickLinks.map((q) => {
          const QIcon = q.icon;
          return (
            <Link
              key={q.href}
              href={q.href}
              className="snap-start shrink-0 min-w-[148px] sm:min-w-0 portal-card portal-card-hover p-2.5 flex items-center gap-2.5 group"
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

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={CalendarCheck}
          label="Kehadiran"
          value={data?.attendanceRate == null ? '—' : data.attendanceRate + '%'}
          sub="Rekap presensi kelas"
          tone="mint"
          href="/siswa/jadwal"
          cta="Lihat jadwal"
        />
        <StatTile
          icon={CheckSquare}
          label="Tugas aktif"
          value={activeTasks.length}
          unit="tugas"
          sub="Belum dikumpulkan"
          tone="coral"
          href="/siswa/tugas"
          cta="Buka tugas"
        />
        <StatTile
          icon={MonitorPlay}
          label="Ujian mendatang"
          value={upcomingExams.length}
          unit="ujian"
          sub="Jadwal CBT"
          tone="sun"
          href="/siswa/cbt"
          cta="Buka CBT"
        />
        <StatTile
          icon={Award}
          label="Poin prestasi"
          value={data?.totalAchievements ?? 0}
          unit="poin"
          sub="Catatan positif"
          tone="grape"
          href="/siswa/poin"
          cta="Lihat poin"
        />
      </div>

      {/* Widget Khusus Program Belajar Siswa */}
      {data?.programType === 'tahfidz' && <TahfidzWidget profile={data.programProfile} />}
      {data?.programType === 'icp' && <IcpWidget profile={data.programProfile} />}
      {data?.programType === 'inklusi' && <InklusiWidget profile={data.programProfile} />}
      {(!data?.programType || data?.programType === 'reguler') && <RegulerWidget profile={data?.programProfile} />}

      {/* RUANG AMAN & LAPOR PERUNDUNGAN (FE-REPORT-02) */}
      <SafetyCounselingCard role="student" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-7 flex flex-col gap-3">
          <SectionCard
            tone="sky"
            icon={<Clock className="w-4 h-4" />}
            title="Jadwal Hari Ini"
            subtitle={`${todaySchedule.length} sesi`}
            action={
              <Link href="/siswa/jadwal" className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1">
                Mingguan <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            {todaySchedule.length === 0 ? (
              <EmptyState title="Tidak ada jadwal hari ini" description="Jadwal pelajaran untuk hari ini belum ada atau libur." />
            ) : (
              <div className="space-y-2.5">
                {todaySchedule.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl border border-indigo-100/80 bg-gradient-to-r from-sky-50/50 to-white hover:border-sky-200 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" aria-hidden="true" />
                        <span className="font-mono text-xs font-bold text-slate-800">{s.startTime} - {s.endTime} WIB</span>
                      </div>
                      <span className="text-xs text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">{s.roomName}</span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-slate-900">{s.subjectName}</h4>
                    <p className="text-[11px] text-slate-500">{s.teacherName}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="coral"
            icon={<CheckSquare className="w-4 h-4" />}
            title="Tugas Perlu Dikerjakan"
            subtitle="Belum dikumpulkan"
            action={<Link href="/siswa/tugas" className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1">Semua tugas <ChevronRight className="w-3.5 h-3.5" /></Link>}
          >
            {tasksQuery.isLoading ? (
              <LoadingSpinner label="Memuat tugas..." size="sm" />
            ) : activeTasks.length === 0 ? (
              <EmptyState title="Tidak ada tugas aktif" description="Semua tugas sudah dikumpulkan. Kerja bagus!" />
            ) : (
              <div className="space-y-2">
                {activeTasks.slice(0, 5).map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-slate-200 bg-white hover:border-rose-200 hover:bg-rose-50/20 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{t.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{t.subjectName} &middot; {t.teacherName}</p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                        {formatDate(t.dueDate)} {t.dueTime}
                      </span>
                      <Link href="/siswa/tugas" className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors">
                        Kumpul <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <SectionCard
            tone="sun"
            icon={<MonitorPlay className="w-4 h-4" />}
            title="Ujian Mendatang"
            subtitle="Jadwal CBT"
            action={<Link href="/siswa/cbt" className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1">Buka CBT <ChevronRight className="w-3.5 h-3.5" /></Link>}
          >
            {upcomingExams.length === 0 ? (
              <EmptyState title="Belum ada ujian" description="Belum ada ujian yang dijadwalkan." />
            ) : (
              <div className="space-y-2">
                {upcomingExams.map((e) => (
                  <div key={e.id} className="p-2.5 rounded-xl border border-slate-200 bg-white border-l-4 border-l-amber-500 hover:bg-amber-50/30 transition-colors">
                    <h4 className="text-xs font-bold truncate">{e.title}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{e.subjectName} &middot; {e.durationMinutes} menit &middot; {e.totalQuestions} soal</p>
                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">{formatDate(e.startTime)}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard tone="mint" icon={<BookOpen className="w-4 h-4" />} title="Pengumuman Sekolah" subtitle="Informasi terbaru">
            {announcementsQuery.isLoading ? (
              <LoadingSpinner label="Memuat pengumuman..." size="sm" />
            ) : announcements.length === 0 ? (
              <EmptyState title="Belum ada pengumuman" description="Belum ada pengumuman terbaru dari sekolah." />
            ) : (
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-2.5 rounded-xl border border-slate-200 bg-white border-l-4 border-l-indigo-600 hover:bg-slate-50/70 transition-colors">
                    <span className="text-[11px] font-semibold text-slate-500 font-mono">{formatDate(ann.publish_at || ann.published_at || ann.created_at)}</span>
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

const SISWA_SECTION_TONES = {
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  coral: 'bg-rose-50 text-rose-700 border-rose-200',
  sun: 'bg-amber-50 text-amber-700 border-amber-200',
  mint: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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
    <div className="portal-card p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${SISWA_SECTION_TONES[tone]}`}>{icon}</div>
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
