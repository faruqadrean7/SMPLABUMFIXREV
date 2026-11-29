'use client';

import React from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  FileSpreadsheet,
  Wallet,
  Award,
  ArrowRight,
  BookOpen,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  Sparkles,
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
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      href: '/ortu/nilai',
      label: 'Capaian Nilai',
      sub: `${gradedList.length} mapel`,
      icon: FileSpreadsheet,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      href: '/ortu/biaya',
      label: 'Biaya & SPP',
      sub: outstandingFees.length === 0 ? 'Semua lunas' : `${outstandingFees.length} tagihan`,
      icon: Wallet,
      tone: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      href: '/ortu/poin',
      label: 'Poin & Sikap',
      sub: `${prestasiCount} prestasi`,
      icon: Award,
      tone: 'bg-violet-50 text-violet-700 border-violet-200',
    },
    {
      href: '/ortu/konseling',
      label: 'Konseling',
      sub: 'Wali kelas & BK',
      icon: HeartHandshake,
      tone: 'bg-rose-50 text-rose-700 border-rose-200',
    },
  ];

  return (
    <div className="flex flex-col gap-3.5 text-slate-900 portal-fade-up">
      {/* Hero + pemilih anak */}
      <div className="ortu-hero relative overflow-hidden rounded-2xl p-4 sm:p-5 text-white shadow-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-12 h-32 w-32 rounded-full bg-teal-300/15 blur-lg"
        />
        <div className="relative flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {activeChild?.avatar_url ? (
                <img
                  src={activeChild.avatar_url}
                  alt={activeChild.name}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-white/40 shadow-xs shrink-0"
                />
              ) : (
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs text-white font-extrabold flex items-center justify-center text-base sm:text-lg shrink-0 shadow-xs">
                  {childInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-100 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Selamat datang, {guardian?.name || 'Wali Murid'}</span>
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate mt-0.5">
                  {activeChild?.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-emerald-50">
                  <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 font-semibold">
                    {activeChild?.class_name}
                  </span>
                  {activeChild?.grade_level && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-950/35 border border-white/15 font-medium">
                      {activeChild.grade_level}
                    </span>
                  )}
                  {activeChild?.homeroom_teacher && (
                    <span className="text-emerald-100/90 truncate">
                      &middot; Wali Kelas: {activeChild.homeroom_teacher}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Link
              href={`/ortu/anak/${activeChildId}`}
              className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0 transition-colors"
            >
              <GraduationCap className="w-4 h-4 text-emerald-700" />
              <span>Profil &amp; Rapor</span>
            </Link>
          </div>

          {children.length > 1 && (
            <div className="pt-3 border-t border-white/15 flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-100 uppercase tracking-wider shrink-0">
                <Users className="w-3.5 h-3.5" />
                Pilih Anak:
              </span>
              {children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveChildId(c.id)}
                  className={
                    'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors shrink-0 ' +
                    (c.id === activeChildId
                      ? 'bg-white text-emerald-950 border-white shadow-xs'
                      : 'bg-white/10 text-white border-white/25 hover:bg-white/20')
                  }
                >
                  {c.name} ({c.class_name})
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pintasan cepat mobile-first */}
      <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-2.5 overflow-x-auto pb-1 sm:pb-0 snap-x">
        {quickLinks.map((q) => {
          const QIcon = q.icon;
          return (
            <Link
              key={q.href}
              href={q.href}
              className="snap-start shrink-0 min-w-[150px] sm:min-w-0 bg-white/95 border border-slate-200/90 rounded-xl p-2.5 shadow-2xs portal-card-hover flex items-center gap-2.5 group"
            >
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${q.tone}`}>
                <QIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-800 transition-colors">
                  {q.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{q.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Metrik ringkas anak aktif (live) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          tone="indigo"
          icon={<FileSpreadsheet className="w-4 h-4" />}
          label="Rata-rata Nilai"
          value={avgFinal !== null ? String(avgFinal) : '-'}
          unit="/ 100"
          sub={gradedList.length + ' mapel dinilai'}
          progress={avgFinal !== null ? Math.min(100, Math.max(0, avgFinal)) : undefined}
          href={`/ortu/anak/${activeChildId}`}
          cta="Lihat rapor"
        />
        <MetricCard
          tone="emerald"
          icon={<CalendarCheck className="w-4 h-4" />}
          label="Kehadiran"
          value={attendancePct !== null ? attendancePct + '%' : '-'}
          unit=""
          sub={hadirCount + ' dari ' + attendanceDays.length + ' hari'}
          progress={attendancePct !== null ? Math.min(100, Math.max(0, attendancePct)) : undefined}
          href="/ortu/presensi"
          cta="Detail presensi"
        />
        <MetricCard
          tone="amber"
          icon={<Wallet className="w-4 h-4" />}
          label="Tagihan"
          value={String(outstandingFees.length)}
          unit="item"
          sub={outstandingFees.length === 0 ? 'Bebas tanggungan' : 'Perlu diselesaikan'}
          href="/ortu/biaya"
          cta="Lihat tagihan"
        />
        <MetricCard
          tone="violet"
          icon={<Award className="w-4 h-4" />}
          label="Poin Sikap"
          value={String(prestasiCount)}
          unit="prestasi"
          sub={pelanggaranCount + ' pelanggaran'}
          href="/ortu/poin"
          cta="Lihat poin"
        />
      </div>

      {/* RUANG AMAN & LAPOR PERUNDUNGAN (FE-REPORT-02) */}
      <SafetyCounselingCard role="guardian" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Kiri: anak + nilai terbaru */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <SectionCard
            tone="emerald"
            icon={<GraduationCap className="w-4 h-4" />}
            title="Profil Akademik Anak"
            subtitle={activeChild?.homeroom_teacher ? ('Wali kelas: ' + activeChild.homeroom_teacher) : undefined}
            action={<Link href={`/ortu/anak/${activeChildId}`} className="text-xs font-bold text-emerald-800 hover:underline inline-flex items-center gap-1">Detail lengkap <ChevronRight className="w-3.5 h-3.5" /></Link>}
          >
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Info label="NISN" value={activeChild?.nisn || '-'} />
              <Info label="NIS" value={activeChild?.nis || '-'} />
              <Info label="Kelas" value={activeChild?.class_name || '-'} />
              <Info label="Fase" value={activeChild?.curriculum_phase || '-'} />
            </div>
          </SectionCard>

          <SectionCard
            tone="indigo"
            icon={<FileSpreadsheet className="w-4 h-4" />}
            title="Ringkasan Nilai Mata Pelajaran"
            subtitle="Nilai akhir per mapel semester berjalan"
            action={<Link href={`/ortu/anak/${activeChildId}`} className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1">Semua nilai <ChevronRight className="w-3.5 h-3.5" /></Link>}
          >
            {gradedList.length === 0 ? (
              <EmptyState title="Nilai belum tersedia" description="Guru belum menginput nilai untuk periode ini." />
            ) : (
              <div className="space-y-2">
                {gradedList.slice(0, 6).map((g) => {
                  const scorePct = Math.min(100, Math.max(0, g.final_score || 0));
                  const isTuntas = g.status === 'Tuntas';
                  return (
                    <div key={g.subject_code} className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{g.subject_name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{g.teacher_name}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-extrabold tabular-nums text-slate-900">{g.final_score}</span>
                          <span className={'px-2 py-0.5 rounded-md text-[10px] font-bold ' + (isTuntas ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white')}>
                            {g.predicate}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isTuntas ? 'bg-emerald-500' : 'bg-amber-500'}`}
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

        {/* Kanan: tagihan + pengumuman */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <SectionCard
            tone="amber"
            icon={<Wallet className="w-4 h-4" />}
            title="Status Tagihan"
            subtitle="Administrasi keuangan sekolah"
            action={<Link href="/ortu/biaya" className="text-xs font-bold text-amber-800 hover:underline">Kelola</Link>}
          >
            {outstandingFees.length === 0 ? (
              <EmptyState title="Bebas tanggungan" description="Tidak ada tagihan yang perlu diselesaikan saat ini." />
            ) : (
              <div className="space-y-2">
                {outstandingFees.slice(0, 4).map((f) => (
                  <div key={f.id} className="p-2.5 rounded-xl border border-slate-200 bg-white border-l-4 border-l-amber-600 hover:bg-amber-50/30 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <h4 className="text-xs font-bold truncate">{f.item_name}</h4>
                      <span className="text-xs font-bold text-slate-900 font-mono shrink-0">{f.nominal_text}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{f.period_label} &middot; {f.status}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard tone="violet" icon={<BookOpen className="w-4 h-4" />} title="Pengumuman Sekolah" subtitle="Informasi terbaru">
            {announcementsQuery.isLoading ? (
              <LoadingSpinner label="Memuat pengumuman..." size="sm" />
            ) : announcements.length === 0 ? (
              <EmptyState title="Belum ada pengumuman" description="Belum ada pengumuman terbaru dari sekolah." />
            ) : (
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-2.5 rounded-xl border border-slate-200 bg-white border-l-4 border-l-emerald-700 hover:bg-slate-50/70 transition-colors">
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

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-200/90">
      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
      <p className="font-semibold text-slate-900 mt-0.5 truncate">{value}</p>
    </div>
  );
}

const ORTU_TONE_STYLES = {
  emerald: {
    iconWrap: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentBorder: 'hover:border-emerald-300',
    bar: 'bg-emerald-500',
    ctaHover: 'hover:text-emerald-800 group-hover:text-emerald-800',
  },
  indigo: {
    iconWrap: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accentBorder: 'hover:border-indigo-300',
    bar: 'bg-indigo-500',
    ctaHover: 'hover:text-indigo-800 group-hover:text-indigo-800',
  },
  amber: {
    iconWrap: 'bg-amber-50 text-amber-700 border-amber-200',
    accentBorder: 'hover:border-amber-300',
    bar: 'bg-amber-500',
    ctaHover: 'hover:text-amber-800 group-hover:text-amber-800',
  },
  violet: {
    iconWrap: 'bg-violet-50 text-violet-700 border-violet-200',
    accentBorder: 'hover:border-violet-300',
    bar: 'bg-violet-500',
    ctaHover: 'hover:text-violet-800 group-hover:text-violet-800',
  },
} as const;

type OrtuTone = keyof typeof ORTU_TONE_STYLES;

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
  tone?: OrtuTone;
}) {
  const t = ORTU_TONE_STYLES[tone];
  return (
    <div className={`bg-white/95 border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs portal-card-hover ${t.accentBorder} flex flex-col justify-between`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <span className="text-[11px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider truncate">{label}</span>
        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${t.iconWrap}`}>{icon}</div>
      </div>
      <div className="my-2">
        <div className="flex items-baseline gap-1">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">{value}</span>
          {unit && <span className="text-xs sm:text-sm font-bold text-slate-500">{unit}</span>}
        </div>
        <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">{sub}</p>
        {typeof progress === 'number' && (
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${progress}%` }} />
          </div>
        )}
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
  tone = 'emerald',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  tone?: OrtuTone;
  children: React.ReactNode;
}) {
  const t = ORTU_TONE_STYLES[tone];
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
