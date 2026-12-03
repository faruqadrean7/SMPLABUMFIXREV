'use client';

import React, { useEffect, useState } from 'react';
import { formatTanggalIndo } from '@/lib/utils';
import { PPDBWaveItem } from '@/types/ppdb';
import { ArrowRight, Award, Calendar, Clock, FileText, GraduationCap, Users } from 'lucide-react';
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

function formatDateOrRange(start?: string | null, end?: string | null): string {
  const s = start?.trim() || '';
  const e = end?.trim() || '';
  if (s && e && s.slice(0, 10) !== e.slice(0, 10)) {
    return `${formatTanggalIndo(s)} – ${formatTanggalIndo(e)}`;
  }
  if (s || e) {
    return formatTanggalIndo(s || e);
  }
  return 'Menunggu Jadwal';
}

function padTwo(val: number): string {
  return String(val).padStart(2, '0');
}

export function SpmbTimelineCard({
  schedule,
  activeWave,
}: {
  schedule: PublicSpmbSchedule | null | undefined;
  activeWave: PPDBWaveItem | null | undefined;
}) {
  // Sinkronkan referensi waktu awal ke server_now bila tersedia agar countdown akurat saat initial render.
  const [nowMs, setNowMs] = useState<number>(() => {
    const serverMs = schedule?.server_now ? Date.parse(schedule.server_now) : NaN;
    return Number.isNaN(serverMs) ? Date.now() : serverMs;
  });

  useEffect(() => {
    if (schedule?.server_now) {
      const serverMs = Date.parse(schedule.server_now);
      if (!Number.isNaN(serverMs)) {
        setNowMs(serverMs);
      }
    }
  }, [schedule?.server_now]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs((prev) => prev + 1000);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const usePublishedSchedule = Boolean(schedule?.is_published);
  const waveData = schedule?.active_wave ?? activeWave ?? null;

  const waveTitle =
    (usePublishedSchedule && schedule?.wave_name) ||
    waveData?.name ||
    'Gelombang Pendaftaran SPMB';

  const regStart =
    (usePublishedSchedule && schedule?.registration_start) ||
    waveData?.open_at ||
    null;
  const regEnd =
    (usePublishedSchedule && schedule?.registration_end) ||
    waveData?.close_at ||
    null;

  const verifStart = usePublishedSchedule ? schedule?.verification_start || null : null;
  const verifEnd = usePublishedSchedule ? schedule?.verification_end || null : null;

  const announcementDate =
    (usePublishedSchedule && schedule?.announcement_date) ||
    waveData?.result_publish_at ||
    null;

  const reRegStart = usePublishedSchedule ? schedule?.re_registration_start || null : null;
  const reRegEnd = usePublishedSchedule ? schedule?.re_registration_end || null : null;

  const countdownState = resolveRegistrationCountdown(regStart, regEnd, nowMs);

  const quota = schedule?.quota_summary;
  const totalQuota = quota?.total_quota ?? 0;
  const totalRombel = quota?.total_rombel ?? 0;
  const filledQuota = quota?.filled_quota ?? 0;
  const remainingQuota = quota?.remaining_quota ?? null;
  const fillPercent = totalQuota > 0 ? Math.min(100, Math.round((filledQuota / totalQuota) * 100)) : 0;
  const activeProgramQuotas = (schedule?.program_quotas_summary ?? []).filter(
    (item) => item.student_quota > 0 || item.rombel_count > 0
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
                className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold ${countdownState.badgeClassName}`}
              >
                {countdownState.badgeLabel}
              </span>
            </div>
            <p className="text-gray-500 text-xs sm:text-sm mt-1">
              Pastikan kamu tidak melewatkan kesempatan untuk menjadi bagian dari SMP Laboratorium UM!
            </p>
          </div>
        </div>

        <a
          href="#alur-pendaftaran"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A3D62] hover:text-[#C89332] transition-colors shrink-0 group focus:outline-none"
        >
          <span>Lihat Jadwal Lengkap</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
        </a>
      </div>

      {/* Countdown Masa Pendaftaran + Sisa Kuota Penerimaan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-5">
        {/* Countdown Panel */}
        <div
          className={`lg:col-span-7 rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3 ${
            countdownState.phase === 'upcoming'
              ? 'bg-amber-50/60 border-amber-200'
              : countdownState.phase === 'open'
                ? 'bg-[#F0F7FC] border-[#C8DFEE]'
                : 'bg-slate-50 border-slate-200'
          }`}
          data-testid="spmb-countdown-panel"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock
                className={`w-4 h-4 shrink-0 ${
                  countdownState.phase === 'upcoming'
                    ? 'text-amber-700'
                    : countdownState.phase === 'open'
                      ? 'text-[#0A3D62]'
                      : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-bold text-[#062940]">
                {countdownState.headline}
              </span>
            </div>
          </div>

          {countdownState.countdown ? (
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {[
                { label: 'Hari', value: countdownState.countdown.days },
                { label: 'Jam', value: countdownState.countdown.hours },
                { label: 'Menit', value: countdownState.countdown.minutes },
                { label: 'Detik', value: countdownState.countdown.seconds },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-lg bg-white border border-slate-200/80 px-2 py-2.5 text-center shadow-2xs"
                >
                  <span className="block font-mono text-xl sm:text-2xl font-extrabold text-[#062940] tabular-nums leading-none">
                    {padTwo(unit.value)}
                  </span>
                  <span className="mt-1 block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {unit.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-sm font-medium text-slate-600">
              {countdownState.phase === 'closed'
                ? 'Pantau pengumuman kelulusan dan tahapan berikutnya di bawah ini.'
                : 'Tanggal buka dan tutup pendaftaran akan tampil otomatis setelah diperbarui panitia pada Timeline SPMB.'}
            </p>
          )}

          {countdownState.targetLabel && (
            <p className="text-[11px] sm:text-xs font-medium text-slate-600">
              {countdownState.targetLabel}
            </p>
          )}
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

          {totalQuota > 0 && remainingQuota !== null ? (
            <>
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
            </>
          ) : (
            <p className="text-xs sm:text-sm text-slate-600">
              Kuota penerimaan murid baru belum ditetapkan oleh panitia SPMB.
            </p>
          )}

          {activeProgramQuotas.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1" data-testid="spmb-program-quotas">
              {activeProgramQuotas.map((prog) => (
                <div
                  key={prog.code}
                  className="rounded-lg bg-white/90 border border-emerald-100 px-2.5 py-2 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#062940] truncate">
                      {prog.code === 'icp' ? 'ICP' : prog.label}
                    </span>
                    {prog.rombel_count > 0 && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {prog.rombel_count} Rombel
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
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Data kuota dan tanggal diperbarui langsung oleh panitia melalui Timeline SPMB.
          </p>
        </div>
      </div>

      {/* 4 Kolom Timeline Periode Seleksi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mt-5">
        {/* Item 1: Masa Pendaftaran */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-gray-100 h-full">
          <div className="w-8 h-8 rounded-lg bg-[#0A3D62] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Masa Pendaftaran</p>
            <p className="text-xs sm:text-sm font-bold text-[#062940]">
              {formatDateOrRange(regStart, regEnd)}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">(Online &amp; Unggah Berkas)</p>
          </div>
        </div>

        {/* Item 2: Verifikasi Berkas */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-gray-100 h-full">
          <div className="w-8 h-8 rounded-lg bg-[#0A3D62] text-white flex items-center justify-center shrink-0 mt-0.5">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Verifikasi Berkas</p>
            <p className="text-xs sm:text-sm font-bold text-[#062940]">
              {formatDateOrRange(verifStart, verifEnd)}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">(Validasi Dokumen)</p>
          </div>
        </div>

        {/* Item 3: Pengumuman Kelulusan */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-gray-100 h-full">
          <div className="w-8 h-8 rounded-lg bg-[#0A3D62] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Award className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Pengumuman Kelulusan</p>
            <p className="text-xs sm:text-sm font-bold text-[#062940]">
              {formatDateOrRange(announcementDate)}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">(Online di Website)</p>
          </div>
        </div>

        {/* Item 4: Daftar Ulang */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-gray-100 h-full">
          <div className="w-8 h-8 rounded-lg bg-[#0A3D62] text-white flex items-center justify-center shrink-0 mt-0.5">
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Daftar Ulang</p>
            <p className="text-xs sm:text-sm font-bold text-[#062940]">
              {formatDateOrRange(reRegStart, reRegEnd)}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">(Konfirmasi &amp; Lengkapi Data)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
