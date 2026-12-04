'use client';

import React from 'react';
import { formatTanggalIndo } from '@/lib/utils';
import { PPDBWaveItem } from '@/types/ppdb';
import { ArrowRight, Calendar, Clock, Users } from 'lucide-react';
import type { SpmbFlowStepItem, SpmbTrackCardItem } from './spmb-content-defaults';

export interface PublicSpmbProgramQuota {
  code: string;
  label: string;
  rombel_count: number;
  student_quota: number;
  system_filled_quota: number;
  offline_filled_quota: number;
  filled_quota: number;
  remaining_quota: number | null;
}

export interface PublicSpmbQuotaSummary {
  total_quota: number;
  total_rombel?: number;
  program_quota_total?: number;
  track_quota_total: number;
  system_filled_quota: number;
  offline_filled_quota: number;
  filled_quota: number;
  remaining_quota: number | null;
  source: 'timeline_setting' | 'program_quotas' | 'wave_tracks';
}

export interface PublicSpmbSchedule {
  academic_year?: string;
  wave_name?: string;
  registration_start?: string;
  registration_end?: string;
  verification_start?: string;
  verification_end?: string;
  exam_date?: string;
  exam_time?: string;
  exam_location?: string;
  interview_date?: string;
  interview_time?: string;
  interview_location?: string;
  announcement_date?: string;
  re_registration_start?: string;
  re_registration_end?: string;
  total_quota?: number | null;
  offline_filled_quota?: number;
  registration_fee_note?: string;
  notes?: string;
  is_published?: boolean;
  has_schedule?: boolean;
  server_now?: string;
  quota_summary?: PublicSpmbQuotaSummary;
  program_quotas_summary?: PublicSpmbProgramQuota[];
  flow_title?: string;
  flow_subtitle?: string;
  flow_steps?: SpmbFlowStepItem[];
  track_cards?: SpmbTrackCardItem[];
  active_wave?: {
    id: string;
    name: string;
    open_at?: string | null;
    close_at?: string | null;
    result_publish_at?: string | null;
    status: string;
  } | null;
}

export type RegistrationPhase = 'upcoming' | 'open' | 'closed' | 'unscheduled';

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface RegistrationCountdownState {
  phase: RegistrationPhase;
  badgeLabel: string;
  badgeClassName: string;
  headline: string;
  targetLabel: string | null;
  targetMs: number | null;
  countdown: CountdownParts | null;
}

/**
 * Normalisasi string tanggal (YYYY-MM-DD atau ISO datetime) ke timestamp UTC+7 (WIB).
 */
export function parseWibBoundaryMs(value: string | null | undefined, boundary: 'start' | 'end'): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const timePart = boundary === 'start' ? '00:00:00' : '23:59:59';
    const ms = Date.parse(`${trimmed}T${timePart}+07:00`);
    return Number.isNaN(ms) ? null : ms;
  }

  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

export function computeCountdownParts(targetMs: number, nowMs: number): CountdownParts {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds };
}

export function resolveRegistrationCountdown(
  startValue: string | null | undefined,
  endValue: string | null | undefined,
  nowMs: number
): RegistrationCountdownState {
  const startMs = parseWibBoundaryMs(startValue, 'start');
  const endMs = parseWibBoundaryMs(endValue, 'end');

  if (!startMs || !endMs) {
    return {
      phase: 'unscheduled',
      badgeLabel: 'Menunggu Jadwal Resmi',
      badgeClassName: 'bg-slate-100 text-slate-600',
      headline: 'Jadwal pendaftaran sedang disiapkan panitia SPMB',
      targetLabel: null,
      targetMs: null,
      countdown: null,
    };
  }

  if (nowMs < startMs) {
    return {
      phase: 'upcoming',
      badgeLabel: 'Pendaftaran Segera Dibuka',
      badgeClassName: 'bg-amber-50 text-amber-800 border border-amber-200',
      headline: 'Hitung Mundur Menuju Hari Masa Pendaftaran',
      targetLabel: `Dibuka mulai ${formatTanggalIndo(startValue!)} pukul 00:00 WIB`,
      targetMs: startMs,
      countdown: computeCountdownParts(startMs, nowMs),
    };
  }

  if (nowMs <= endMs) {
    return {
      phase: 'open',
      badgeLabel: 'Pendaftaran Sedang Dibuka',
      badgeClassName: 'bg-[#E8F5E9] text-[#1E7A46]',
      headline: 'Hitung Mundur Menuju Akhir Pendaftaran',
      targetLabel: `Ditutup pada ${formatTanggalIndo(endValue!)} pukul 23:59 WIB`,
      targetMs: endMs,
      countdown: computeCountdownParts(endMs, nowMs),
    };
  }

  return {
    phase: 'closed',
    badgeLabel: 'Masa Pendaftaran Ditutup',
    badgeClassName: 'bg-rose-50 text-rose-700 border border-rose-200',
    headline: 'Masa Pendaftaran Telah Berakhir',
    targetLabel: `Pendaftaran ditutup pada ${formatTanggalIndo(endValue!)}`,
    targetMs: null,
    countdown: null,
  };
}

const DEFAULT_QUOTA_FALLBACK_TOTAL = 256;
const DEFAULT_ROMBEL_FALLBACK_TOTAL = 8;

const DEFAULT_FALLBACK_PROGRAM_QUOTAS: PublicSpmbProgramQuota[] = [
  {
    code: 'reguler',
    label: 'Reguler',
    rombel_count: 4,
    student_quota: 128,
    system_filled_quota: 0,
    offline_filled_quota: 0,
    filled_quota: 0,
    remaining_quota: 128,
  },
  {
    code: 'icp',
    label: 'ICP',
    rombel_count: 2,
    student_quota: 64,
    system_filled_quota: 0,
    offline_filled_quota: 0,
    filled_quota: 0,
    remaining_quota: 64,
  },
  {
    code: 'tahfidz',
    label: 'Tahfiz',
    rombel_count: 2,
    student_quota: 64,
    system_filled_quota: 0,
    offline_filled_quota: 0,
    filled_quota: 0,
    remaining_quota: 64,
  },
];

export function SpmbTimelineCard({
  schedule,
  activeWave,
}: {
  schedule: PublicSpmbSchedule | null | undefined;
  activeWave: PPDBWaveItem | null | undefined;
}) {
  const serverMs = schedule?.server_now ? Date.parse(schedule.server_now) : NaN;
  const nowMs = Number.isNaN(serverMs) ? Date.now() : serverMs;

  const usePublishedSchedule = Boolean(schedule?.is_published);
  const waveData = schedule?.active_wave ?? activeWave ?? null;

  const waveTitle =
    (usePublishedSchedule && schedule?.wave_name) ||
    'Pendaftaran SPMB 2027/2028';

  const regStart =
    (usePublishedSchedule && schedule?.registration_start) ||
    waveData?.open_at ||
    null;
  const regEnd =
    (usePublishedSchedule && schedule?.registration_end) ||
    waveData?.close_at ||
    null;

  const countdownState = resolveRegistrationCountdown(regStart, regEnd, nowMs);

  const quota = schedule?.quota_summary;
  const configuredTotalQuota = quota?.total_quota ?? 0;
  const hasConfiguredQuota = configuredTotalQuota > 0;
  const totalQuota = hasConfiguredQuota ? configuredTotalQuota : DEFAULT_QUOTA_FALLBACK_TOTAL;
  const totalRombel = hasConfiguredQuota
    ? quota?.total_rombel ?? 0
    : DEFAULT_ROMBEL_FALLBACK_TOTAL;
  const filledQuota = quota?.filled_quota ?? 0;
  const remainingQuota = hasConfiguredQuota
    ? quota?.remaining_quota ?? Math.max(0, totalQuota - filledQuota)
    : Math.max(0, DEFAULT_QUOTA_FALLBACK_TOTAL - filledQuota);
  const fillPercent = totalQuota > 0 ? Math.min(100, Math.round((filledQuota / totalQuota) * 100)) : 0;

  const configuredPrograms = (schedule?.program_quotas_summary ?? []).filter(
    (item) => item.student_quota > 0 || item.rombel_count > 0
  );
  const activeProgramQuotas =
    configuredPrograms.length > 0 ? configuredPrograms : DEFAULT_FALLBACK_PROGRAM_QUOTAS;
  const hasSeparateInklusiQuota = activeProgramQuotas.some(
    (item) => item.code === 'inklusi' && item.student_quota > 0
  );

  return (
    <div className="bg-white border border-gray-200/90 rounded-2xl p-6 sm:p-7 shadow-xs">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-5 border-b border-gray-100 gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EBF3F8] text-[#0A3D62] flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-pub-heading text-lg sm:text-xl font-bold text-[#062940]">
                {waveTitle}
              </h2>
              <span
                className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold ${
                  countdownState.phase === 'unscheduled'
                    ? 'bg-[#E8F5E9] text-[#1E7A46]'
                    : countdownState.badgeClassName
                }`}
              >
                {countdownState.phase === 'unscheduled'
                  ? 'Pendaftaran T.A. 2027/2028'
                  : countdownState.badgeLabel}
              </span>
            </div>
            <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-gray-600">
              <li className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0A3D62]" aria-hidden="true" />
                <span>Gelombang 1 (Januari – Februari 2027)</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C89332]" aria-hidden="true" />
                <span>Gelombang 2 (Maret – pagu terpenuhi)</span>
              </li>
            </ul>
          </div>
        </div>

        <a
          href="#alur-pendaftaran"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A3D62] hover:text-[#C89332] transition-colors shrink-0 group focus:outline-none"
        >
          <span>Lihat Alur Pendaftaran</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
        </a>
      </div>

      {/* Ringkasan Jadwal Gelombang + Sisa Kuota Penerimaan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-5">
        {/* Ringkasan Jadwal Pendaftaran PPDB 2027 */}
        <div
          className="lg:col-span-7 rounded-xl border border-[#C8DFEE] bg-[#F0F7FC] p-4 sm:p-5 flex flex-col justify-between gap-4"
          data-testid="spmb-wave-schedule-panel"
        >
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0 text-[#0A3D62]" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-bold text-[#062940]">
              Jadwal Pendaftaran PPDB 2027
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg bg-white border border-slate-200/80 p-3.5 shadow-2xs">
              <span className="inline-block rounded-full bg-[#EBF3F8] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0A3D62]">
                Gelombang 1
              </span>
              <p className="mt-2 text-sm sm:text-base font-bold text-[#062940]">
                Januari – Februari 2027
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Pendaftaran awal seluruh program (Reguler, ICP, Tahfiz, dan Inklusi).
              </p>
            </div>

            <div className="rounded-lg bg-white border border-slate-200/80 p-3.5 shadow-2xs">
              <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 border border-amber-200">
                Gelombang 2
              </span>
              <p className="mt-2 text-sm sm:text-base font-bold text-[#062940]">
                Maret 2027 – Kuota Terpenuhi
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Dibuka apabila pagu 8 kelas rombel (256 siswa) masih tersedia.
              </p>
            </div>
          </div>

          <p className="text-[11px] sm:text-xs font-medium text-slate-600">
            Pendaftaran gelombang kedua berlangsung sampai kuota penerimaan terpenuhi.
          </p>
        </div>

        {/* Sisa Kuota Panel */}
        <div
          className="lg:col-span-5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5 flex flex-col justify-between gap-3"
          data-testid="spmb-quota-panel"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1E7A46]" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-bold text-[#062940]">
                Kuota Penerimaan Tersisa
              </span>
            </div>
            {totalQuota > 0 && remainingQuota !== null && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  remainingQuota === 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-[#1E7A46]'
                }`}
              >
                {remainingQuota === 0 ? 'Kuota Penuh' : `${100 - fillPercent}% Tersedia`}
              </span>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#062940] tabular-nums">
                {remainingQuota}
              </span>
              <span className="ml-1.5 text-xs sm:text-sm font-semibold text-slate-600">
                Kursi Tersisa
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs font-medium text-slate-600">
                Terisi <strong>{filledQuota}</strong> / {totalQuota} Kuota
              </span>
              {totalRombel > 0 && (
                <span className="block text-[11px] font-semibold text-[#1E7A46]">
                  Total {totalRombel} Kelas Rombel
                </span>
              )}
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-white border border-emerald-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                remainingQuota === 0 ? 'bg-rose-500' : 'bg-[#1E7A46]'
              }`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>

          {activeProgramQuotas.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1" data-testid="spmb-program-quotas">
              {activeProgramQuotas.map((prog) => (
                <div
                  key={prog.code}
                  className="rounded-lg bg-white/90 border border-emerald-100 px-2.5 py-2 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#062940] truncate">
                      {prog.code === 'icp' ? 'ICP' : prog.code === 'tahfidz' ? 'Tahfiz' : prog.label}
                    </span>
                    {prog.rombel_count > 0 && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {prog.rombel_count} Kelas
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-medium text-slate-600">
                    {prog.student_quota > 0 && prog.remaining_quota !== null ? (
                      prog.remaining_quota === 0 ? (
                        <span className="font-bold text-rose-600">Kuota Penuh ({prog.student_quota} siswa)</span>
                      ) : (
                        <span>
                          Sisa <strong className="text-[#1E7A46]">{prog.remaining_quota}</strong> / {prog.student_quota} siswa
                        </span>
                      )
                    ) : (
                      <span>{prog.rombel_count} Kelas Rombel</span>
                    )}
                  </div>
                </div>
              ))}
              {!hasSeparateInklusiQuota && (
                <div className="rounded-lg bg-white/90 border border-emerald-100 px-2.5 py-2 text-[11px]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#062940] truncate">Inklusi</span>
                    <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#1E7A46]">
                      4 Siswa
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-slate-600">
                    <span>Bagian dari kuota Reguler</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Data kuota dan jadwal diperbarui langsung oleh panitia melalui Timeline SPMB.
          </p>
        </div>
      </div>
    </div>
  );
}
