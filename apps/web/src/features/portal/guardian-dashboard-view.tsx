'use client';

import React from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  FileSpreadsheet,
  Wallet,
  Award,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  Megaphone,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import { useSchoolAnnouncements } from '@/lib/use-student-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { SafetyCounselingCard } from './safety-counseling-card';

function formatDate(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Tema kartu mengikuti palet dashboard orang tua:
 * hijau tua untuk struktur, aksen per modul (hijau, biru, oranye, ungu).
 */
const TONE = {
  emerald: {
    icon: 'bg-emerald-600 text-white',
    soft: 'bg-emerald-50 text-emerald-700',
    blob: 'bg-emerald-100/70',
    link: 'text-emerald-700 hover:text-emerald-800',
    bar: 'bg-emerald-500',
  },
  sky: {
    icon: 'bg-sky-600 text-white',
    soft: 'bg-sky-50 text-sky-700',
    blob: 'bg-sky-100/70',
    link: 'text-sky-700 hover:text-sky-800',
    bar: 'bg-sky-500',
  },
  amber: {
    icon: 'bg-orange-500 text-white',
    soft: 'bg-orange-50 text-orange-700',
    blob: 'bg-orange-100/70',
    link: 'text-orange-700 hover:text-orange-800',
    bar: 'bg-orange-500',
  },
  violet: {
    icon: 'bg-violet-600 text-white',
    soft: 'bg-violet-50 text-violet-700',
    blob: 'bg-violet-100/70',
    link: 'text-violet-700 hover:text-violet-800',
    bar: 'bg-violet-500',
  },
} as const;

type Tone = keyof typeof TONE;

export function GuardianDashboardView() {
  const {
    guardian,
    activeChild,
    activeChildId,
    setActiveChildId,
    activeGrades,
    activeAttendance,
    activeFees,
    activePoints,
    isLoading,
    isError,
    refetchAll,
  } = useGuardian();
  const announcementsQuery = useSchoolAnnouncements();
  const announcements = announcementsQuery.data ?? [];

  const children = guardian?.children ?? [];

  const gradedList = (activeGrades ?? []).filter((g) => typeof g.final_score === 'number' && g.final_score > 0);
  const avgFinal = gradedList.length
    ? Math.round(gradedList.reduce((a, g) => a + (g.final_score || 0), 0) / gradedList.length)
    : null;

  const attendanceDays = (activeAttendance ?? []).filter((d) => d.status !== 'libur');
  const hadirCount = attendanceDays.filter((d) => d.status === 'hadir' || d.status === 'terlambat').length;
  const attendancePct = attendanceDays.length ? Math.round((hadirCount / attendanceDays.length) * 100) : null;

  const outstandingFees = (activeFees ?? []).filter(
    (f) => f.status !== 'Lunas / Bebas Tanggungan' && f.status !== 'Lunas',
  );
  const prestasiCount = (activePoints ?? []).filter((p) => p.kind === 'prestasi').length;
  const pelanggaranCount = (activePoints ?? []).filter((p) => p.kind === 'pelanggaran').length;

  if (isLoading) {
    return (
      <div className="py-20">
        <LoadingSpinner label="Memuat data putra/putri Anda..." size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-16">
        <ErrorState message="Gagal memuat data wali murid. Periksa koneksi lalu coba lagi." onRetry={() => refetchAll()} />
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="py-16">
        <EmptyState
          title="Belum ada data putra/putri"
          description="Akun wali murid Anda belum tertaut dengan data siswa. Silakan hubungi admin tata usaha sekolah."
        />
      </div>
    );
  }

  const childInitials =
    activeChild?.name
      ?.split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'AN';

  const quickLinks = [
    {
      href: '/ortu/presensi',
      label: 'Presensi & Izin',
      sub: attendancePct !== null ? `${attendancePct}% hadir` : 'Pantau harian',
      icon: CalendarCheck,
      tone: 'emerald' as Tone,
    },
    {
      href: '/ortu/nilai',
      label: 'Capaian Nilai',
      sub: `${gradedList.length} mapel`,
      icon: FileSpreadsheet,
      tone: 'sky' as Tone,
    },
    {
      href: '/ortu/biaya',
      label: 'Biaya & SPP',
      sub: outstandingFees.length === 0 ? 'Semua lunas' : `${outstandingFees.length} tagihan`,
      icon: Wallet,
      tone: 'amber' as Tone,
    },
    {
      href: '/ortu/poin',
      label: 'Poin & Sikap',
      sub: `${prestasiCount} prestasi`,
      icon: Award,
      tone: 'violet' as Tone,
    },
    {
      href: '/ortu/konseling',
      label: 'Konseling',
      sub: 'Wali kelas & BK',
      icon: HeartHandshake,
      tone: 'emerald' as Tone,
    },
  ];

  return (
    <div className="flex flex-col gap-4 text-slate-900 portal-fade-up">
      {/* Banner sambutan */}
      <div className="ortu-hero relative overflow-hidden rounded-3xl px-4 py-5 sm:px-6 sm:py-6 text-white shadow-lg shadow-emerald-900/10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-16 -bottom-20 h-44 w-44 rounded-full bg-teal-300/20 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-6 bottom-0 hidden sm:block opacity-25">
          <GraduationCap className="h-28 w-28" strokeWidth={1} />
        </div>

        <div className="relative flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-amber-300" />
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Selamat datang, {guardian?.name || 'Wali Murid'}</span>
                </p>
              </div>

              <h1 className="mt-1.5 truncate text-2xl font-extrabold tracking-tight sm:text-[28px]">
                {activeChild?.name}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                {activeChild?.class_name ? (
                  <span className="rounded-full bg-white/15 px-2.5 py-1 font-semibold text-white ring-1 ring-white/25">
                    {activeChild.class_name}
                  </span>
                ) : null}
                {activeChild?.grade_level ? (
                  <span className="rounded-full bg-emerald-950/30 px-2.5 py-1 font-medium text-emerald-50 ring-1 ring-white/15">
                    {activeChild.grade_level}
                  </span>
                ) : null}
                {activeChild?.homeroom_teacher ? (
                  <span className="text-emerald-50/90">
                    Wali Kelas: <span className="font-semibold text-white">{activeChild.homeroom_teacher}</span>
                  </span>
                ) : null}
              </div>
            </div>

            <Link
              href={`/ortu/anak/${activeChildId}`}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50 sm:self-center"
            >
              <GraduationCap className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Profil &amp; Rapor</span>
            </Link>
          </div>

          {children.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto border-t border-white/15 pt-3 pb-0.5">
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Pilih Anak:
              </span>
              {children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveChildId(c.id)}
                  className={
                    'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ' +
                    (c.id === activeChildId
                      ? 'bg-white text-emerald-900 shadow-sm'
                      : 'bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20')
                  }
                >
                  {c.name} ({c.class_name})
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pintasan cepat */}
      <div className="flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-5">
        {quickLinks.map((q) => {
          const QIcon = q.icon;
          const t = TONE[q.tone];
          return (
            <Link
              key={q.href}
              href={q.href}
              className="group flex min-w-[152px] shrink-0 snap-start items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 transition hover:-translate-y-0.5 hover:shadow-md sm:min-w-0"
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${t.soft}`}>
                <QIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold leading-tight text-slate-800 group-hover:text-emerald-800">
                  {q.label}
                </span>
                <span className="block truncate text-[11px] text-slate-500">{q.sub}</span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Metrik ringkas */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          tone="emerald"
          icon={<FileSpreadsheet className="h-4 w-4" />}
          label="Rata-rata Nilai"
          value={avgFinal !== null ? String(avgFinal) : '–'}
          unit={avgFinal !== null ? '/ 100' : ''}
          sub={`${gradedList.length} mapel dinilai`}
          progress={avgFinal !== null ? Math.min(100, Math.max(0, avgFinal)) : undefined}
          href={`/ortu/anak/${activeChildId}`}
          cta="Lihat Rapor"
        />
        <MetricCard
          tone="sky"
          icon={<CalendarCheck className="h-4 w-4" />}
          label="Kehadiran"
          value={attendancePct !== null ? `${attendancePct}%` : '–'}
          unit=""
          sub={`${hadirCount} dari ${attendanceDays.length} hari`}
          progress={attendancePct !== null ? Math.min(100, Math.max(0, attendancePct)) : undefined}
          href="/ortu/presensi"
          cta="Detail Presensi"
        />
        <MetricCard
          tone="amber"
          icon={<Wallet className="h-4 w-4" />}
          label="Tagihan"
          value={String(outstandingFees.length)}
          unit="item"
          sub={outstandingFees.length === 0 ? 'Bebas tanggungan' : 'Perlu diselesaikan'}
          href="/ortu/biaya"
          cta="Lihat Tagihan"
        />
        <MetricCard
          tone="violet"
          icon={<Award className="h-4 w-4" />}
          label="Poin Sikap"
          value={String(prestasiCount)}
          unit="prestasi"
          sub={`${pelanggaranCount} pelanggaran`}
          href="/ortu/poin"
          cta="Lihat Poin"
        />
      </div>

      {/* Ruang aman & lapor perundungan (FE-REPORT-02) */}
      <SafetyCounselingCard role="guardian" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Kolom utama */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <SectionCard
            tone="emerald"
            variant="dark"
            icon={<Megaphone className="h-4 w-4" />}
            title="Pengumuman"
          >
            {announcementsQuery.isLoading ? (
              <LoadingSpinner label="Memuat pengumuman..." size="sm" />
            ) : announcements.length === 0 ? (
              <EmptyState title="Belum ada pengumuman" description="Belum ada pengumuman terbaru dari sekolah." />
            ) : (
              <div className="space-y-3">
                {announcements.map((ann) => (
                  <article key={ann.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-900/5">
                    <div className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold leading-snug text-slate-900">{ann.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {ann.content || ann.body}
                        </p>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                          <CalendarDays className="h-3 w-3" aria-hidden="true" />
                          {formatDate(ann.publish_at || ann.published_at || ann.created_at)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="amber"
            icon={<Wallet className="h-4 w-4" />}
            title="Status Tagihan"
            subtitle="Administrasi keuangan sekolah"
            action={
              <Link href="/ortu/biaya" className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 hover:text-orange-800">
                Lihat Semua <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          >
            {outstandingFees.length === 0 ? (
              <EmptyState title="Bebas tanggungan" description="Tidak ada tagihan yang perlu diselesaikan saat ini." />
            ) : (
              <div className="space-y-2">
                {outstandingFees.slice(0, 4).map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-l-4 border-l-orange-500 bg-orange-50/40 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold text-slate-900">{f.item_name}</h4>
                      <p className="text-[11px] text-slate-500">
                        {f.period_label} &middot; {f.status}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">{f.nominal_text}</span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            tone="sky"
            icon={<FileSpreadsheet className="h-4 w-4" />}
            title="Ringkasan Nilai Mata Pelajaran"
            subtitle="Nilai akhir per mapel semester berjalan"
            action={
              <Link href={`/ortu/anak/${activeChildId}`} className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:text-sky-800">
                Semua Nilai <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          >
            {gradedList.length === 0 ? (
              <EmptyState title="Nilai belum tersedia" description="Guru belum menginput nilai untuk periode ini." />
            ) : (
              <div className="space-y-2">
                {gradedList.slice(0, 6).map((g) => {
                  const scorePct = Math.min(100, Math.max(0, g.final_score || 0));
                  const isTuntas = g.status === 'Tuntas';
                  return (
                    <div key={g.subject_code} className="rounded-xl px-3 py-2.5 ring-1 ring-slate-900/5 transition hover:bg-slate-50">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{g.subject_name}</p>
                          <p className="truncate text-[11px] text-slate-500">{g.teacher_name}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-extrabold tabular-nums text-slate-900">{g.final_score}</span>
                          <span
                            className={
                              'rounded-md px-2 py-0.5 text-[10px] font-bold ' +
                              (isTuntas ? 'bg-emerald-600 text-white' : 'bg-orange-500 text-white')
                            }
                          >
                            {g.predicate}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${isTuntas ? 'bg-emerald-500' : 'bg-orange-500'}`}
                          style={{ width: `${scorePct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Kolom samping */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <SectionCard
            tone="emerald"
            icon={<UserRound className="h-4 w-4" />}
            title="Profil Akademik Anak"
            action={
              <Link href={`/ortu/anak/${activeChildId}`} className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800">
                Detail Lengkap <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          >
            <div className="flex items-center gap-3">
              {activeChild?.avatar_url ? (
                <img
                  src={activeChild.avatar_url}
                  alt={activeChild.name}
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-emerald-100"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-extrabold text-white">
                  {childInitials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Peserta Didik</p>
                <p className="truncate text-sm font-bold text-slate-900">
                  {activeChild?.class_name} &bull; {activeChild?.grade_level}
                </p>
                <p className="truncate text-xs text-slate-500">{activeChild?.curriculum_phase}</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              <Info label="NISN" value={activeChild?.nisn || '-'} />
              <Info label="NIS" value={activeChild?.nis || '-'} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              <Info label="Fase" value={activeChild?.curriculum_phase || '-'} />
              <Info label="Kelas" value={activeChild?.class_name || '-'} />
            </div>

            {activeChild?.homeroom_teacher ? (
              <p className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <BookOpen className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Wali Kelas: <span className="font-semibold text-slate-800">{activeChild.homeroom_teacher}</span>
              </p>
            ) : null}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <p className="mt-0.5 truncate text-xs font-semibold text-slate-800">{value}</p>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  unit,
  sub,
  progress,
  href,
  cta,
  tone = 'emerald',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  sub: string;
  progress?: number;
  href: string;
  cta: string;
  tone?: Tone;
}) {
  const t = TONE[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-3.5 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full ${t.blob}`} />

      <div className="relative flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.icon}`}>{icon}</span>
          <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
            {label}
          </span>
        </div>
        <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${t.soft}`}>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="relative mt-2.5">
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-[34px]">{value}</span>
          {unit && <span className="text-xs font-bold text-slate-400">{unit}</span>}
        </div>
        <p className="mt-0.5 truncate text-xs font-medium text-slate-500">{sub}</p>
        {typeof progress === 'number' && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>

      <div className="relative mt-2.5 border-t border-slate-100 pt-2">
        <Link href={href} className={`flex items-center justify-between text-xs font-bold ${t.link} transition`}>
          <span>{cta}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
  tone = 'emerald',
  variant = 'plain',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  tone?: Tone;
  variant?: 'plain' | 'dark';
  children: React.ReactNode;
}) {
  const t = TONE[tone];
  const isDark = variant === 'dark';

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5">
      <header
        className={
          isDark
            ? 'flex items-center justify-between gap-2 bg-emerald-800 px-4 py-3 text-white'
            : 'flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3'
        }
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={
              isDark
                ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white'
                : `flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.soft}`
            }
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className={`truncate text-sm font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {title}
            </h2>
            {subtitle && (
              <p className={`truncate text-xs ${isDark ? 'text-emerald-100' : 'text-slate-500'}`}>{subtitle}</p>
            )}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className={isDark ? 'bg-slate-50/60 p-3.5' : 'p-3.5'}>{children}</div>
    </section>
  );
}
