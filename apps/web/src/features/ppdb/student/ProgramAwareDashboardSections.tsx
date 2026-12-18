'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  ListChecks,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  FlaticonBook,
  FlaticonGlobe,
  FlaticonInclusion,
  FlaticonQuran,
} from '@/components/ui/FlaticonIcons';
import type {
  ApplicantProgramCode,
  ApplicantProgramTheme,
} from './program-dashboard-theme';

function ProgramEmblem({ code, size = 44 }: { code: ApplicantProgramCode; size?: number }) {
  if (code === 'icp') return <FlaticonGlobe size={size} className="shrink-0 drop-shadow-sm" />;
  if (code === 'tahfiz') return <FlaticonQuran size={size} className="shrink-0 drop-shadow-sm" />;
  if (code === 'inklusi') return <FlaticonInclusion size={size} className="shrink-0 drop-shadow-sm" />;
  return <FlaticonBook size={size} className="shrink-0 drop-shadow-sm" />;
}

export interface HeroProps {
  theme: ApplicantProgramTheme;
  fullName: string;
  registrationNo: string;
  originSchool: string | null;
  nisn: string | null;
  gender: string | null | undefined;
  motherName: string | null | undefined;
  statusLabel: string;
  statusBadgeClass: string;
  progressPercent: number;
  isPassedOrEnrolled: boolean;
}

export function ProgramDashboardHero({
  theme,
  fullName,
  registrationNo,
  originSchool,
  nisn,
  gender,
  motherName,
  statusLabel,
  statusBadgeClass,
  progressPercent,
  isPassedOrEnrolled,
}: HeroProps) {
  return (
    <section
      data-testid="program-dashboard-hero"
      data-program={theme.code}
      className={`spmb-applicant-hero relative overflow-hidden rounded-2xl bg-gradient-to-br ${theme.heroGradientClass} p-6 sm:p-8 text-white shadow-lg spmb-fade-up`}
    >
      {/* Dekorasi latar melayang lembut */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full blur-2xl spmb-float-slow ${theme.heroOrbPrimaryClass}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full blur-2xl spmb-float-slow ${theme.heroOrbSecondaryClass}`}
      />

      <div className="relative z-10 flex flex-col gap-6">
        {/* Baris atas: badge program + nomor pendaftaran + status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${theme.badgePillClass}`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{theme.badgeText}</span>
            </span>
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-white/95 border border-white/15">
              No. {registrationNo}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold shadow-xs ${statusBadgeClass}`}
          >
            {isPassedOrEnrolled && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{statusLabel}</span>
          </span>
        </div>

        {/* Baris utama: identitas calon murid + emblem program */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/95 shadow-md ring-4 ring-white/15 spmb-float-slow">
              <ProgramEmblem code={theme.code} size={42} />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/75">
                Dashboard Calon Murid SPMB
              </p>
              <h1 className="mt-1 font-pub-heading text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {fullName}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-white/85">
                Program Dipilih: <strong className="text-white">{theme.displayTitle}</strong>
                {' • '}Asal Sekolah: <strong className="text-white">{originSchool ?? '-'}</strong>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80">
                <span>
                  NISN: <strong className="font-mono text-white">{nisn ?? '-'}</strong>
                </span>
                <span>
                  Jenis Kelamin:{' '}
                  <strong className="text-white">
                    {gender === 'P' ? 'Perempuan' : gender === 'L' ? 'Laki-laki' : '-'}
                  </strong>
                </span>
                {motherName ? (
                  <span>
                    Nama Ibu Kandung: <strong className="text-white">{motherName}</strong>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Tautan cepat ke laman rinci program & portal SPMB */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href={theme.academicHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#062940] shadow-sm hover:bg-slate-100 transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rincian {theme.shortTitle}</span>
              <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
            </Link>
            <Link
              href="/ppdb"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <span>Portal SPMB</span>
            </Link>
          </div>
        </div>

        {/* Progress Bar Keseluruhan Tahapan */}
        <div className="rounded-xl bg-black/20 border border-white/15 p-3.5 backdrop-blur-xs">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-white/90">
              Progres Pendaftaran Jalur {theme.shortTitle}
            </span>
            <span className="font-mono font-bold text-white">{progressPercent}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${theme.progressFillClass} transition-all duration-700 ease-out`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-white/80 leading-relaxed">{theme.tagline}</p>
        </div>
      </div>
    </section>
  );
}

export interface PipelineStep {
  label: string;
  done: boolean;
  active: boolean;
}

export function ProgramPipelineStepper({
  theme,
  steps,
  guidanceText,
}: {
  theme: ApplicantProgramTheme;
  steps: PipelineStep[];
  guidanceText: string;
}) {
  return (
    <section
      aria-label="Tahapan Pendaftaran SPMB"
      className="spmb-applicant-steps rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4 spmb-fade-up spmb-delay-1"
    >
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, idx) => (
          <div
            key={step.label}
            className={`relative rounded-xl border px-3.5 py-3 text-xs font-semibold transition-all ${
              step.done
                ? 'border-emerald-200 bg-emerald-50/90 text-emerald-900'
                : step.active
                  ? `${theme.stepActiveClass} shadow-xs`
                  : 'border-slate-200 bg-slate-50/70 text-slate-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : step.active ? (
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600 spmb-pulse-ring shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600 shrink-0">
                    {idx + 1}
                  </span>
                )}
                <span>{step.label}</span>
              </span>
              <span className="text-[11px] font-bold">
                {step.done ? '✓ Selesai' : step.active ? 'Aktif' : ''}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Panduan Kontekstual Sesuai Tahap & Program */}
      <div
        className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs leading-relaxed ${theme.accentCardBorderClass} ${theme.accentSoftBgClass} ${theme.accentTextClass}`}
      >
        <Compass className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold block mb-0.5">
            Panduan Langkah Saat Ini ({theme.shortTitle}):
          </span>
          <p className="text-slate-700">{guidanceText}</p>
        </div>
      </div>
    </section>
  );
}

export function ProgramSpecificInfoPanel({ theme }: { theme: ApplicantProgramTheme }) {
  const [activeInfoTab, setActiveInfoTab] = useState<'highlights' | 'selection' | 'prep'>('highlights');

  return (
    <section
      data-testid="program-info-panel"
      aria-labelledby="program-info-heading"
      className={`spmb-applicant-program rounded-2xl border bg-white p-5 sm:p-6 shadow-xs spmb-fade-up spmb-delay-2 ${theme.accentCardBorderClass}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
            <ProgramEmblem code={theme.code} size={28} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${theme.accentSoftBgClass} ${theme.accentTextClass}`}
              >
                Informasi Khusus Jalur Pilihan Anda
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Kuota: {theme.quotaLabel}
              </span>
            </div>
            <h2
              id="program-info-heading"
              className="mt-1 font-pub-heading text-lg sm:text-xl font-bold text-[#062940]"
            >
              Panduan &amp; Keunggulan {theme.displayTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed max-w-3xl">
              {theme.overview}
            </p>
          </div>
        </div>

        <Link
          href={theme.academicHref}
          className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 hover:underline ${theme.accentTextClass}`}
        >
          <span>Baca Penjelasan Lengkap</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Tab Interaktif Informasi Program */}
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Informasi Program Pilihan">
        <button
          type="button"
          role="tab"
          aria-selected={activeInfoTab === 'highlights'}
          onClick={() => setActiveInfoTab('highlights')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
            activeInfoTab === 'highlights'
              ? theme.tabActiveClass
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Keunggulan &amp; Kurikulum</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeInfoTab === 'selection'}
          onClick={() => setActiveInfoTab('selection')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
            activeInfoTab === 'selection'
              ? theme.tabActiveClass
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Fokus Seleksi &amp; Materi Tes</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeInfoTab === 'prep'}
          onClick={() => setActiveInfoTab('prep')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
            activeInfoTab === 'prep'
              ? theme.tabActiveClass
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Persiapan Calon Murid</span>
        </button>
      </div>

      {/* Konten Tab dengan Animasi Transisi */}
      {activeInfoTab === 'highlights' && (
        <div
          key={`${theme.code}-highlights`}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 spmb-fade-up"
        >
          {theme.highlights.map((item, idx) => (
            <div
              key={item.title}
              className={`rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 spmb-card-lift`}
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold mb-2 ${theme.accentSoftBgClass} ${theme.accentTextClass}`}
              >
                0{idx + 1}
              </span>
              <h3 className="font-pub-heading text-xs sm:text-sm font-bold text-[#062940] leading-snug">
                {item.title}
              </h3>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      )}

      {activeInfoTab === 'selection' && (
        <div
          key={`${theme.code}-selection`}
          className="mt-4 grid gap-3 md:grid-cols-3 spmb-fade-up"
        >
          {theme.selectionItems.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 spmb-card-lift"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <UserCheck className={`h-4 w-4 shrink-0 ${theme.accentTextClass}`} aria-hidden="true" />
                <h3 className="font-pub-heading text-xs sm:text-sm font-bold text-[#062940]">
                  {item.title}
                </h3>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {activeInfoTab === 'prep' && (
        <div
          key={`${theme.code}-prep`}
          className={`mt-4 rounded-xl border p-4 sm:p-5 space-y-2.5 spmb-fade-up ${theme.accentCardBorderClass} ${theme.accentSoftBgClass}`}
        >
          <p className={`text-xs font-bold ${theme.accentTextClass}`}>
            Checklist Persiapan Khusus Calon Murid {theme.shortTitle}:
          </p>
          <ul className="space-y-2 text-xs text-slate-700">
            {theme.preparationChecklist.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
