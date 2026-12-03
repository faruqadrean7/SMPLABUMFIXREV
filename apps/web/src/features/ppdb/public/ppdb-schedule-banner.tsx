'use client';

import { useEffect, useState } from 'react';

interface PublicSchedule {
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
  registration_fee_note?: string;
  notes?: string;
  is_published?: boolean;
  has_schedule?: boolean;
  quota_summary?: {
    total_quota: number;
    filled_quota: number;
    remaining_quota: number | null;
  };
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Papan jadwal resmi PPDB di landing page publik.
 * Sumber data: site_settings `ppdb.schedule` yang diisi admin di menu Jadwal PPDB.
 */
export function PpdbScheduleBanner() {
  const [schedule, setSchedule] = useState<PublicSchedule | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/public/ppdb/schedule', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active) setSchedule(json?.data ?? null);
      })
      .catch(() => {
        if (active) setSchedule(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!schedule?.is_published || !schedule.has_schedule) return null;

  const verifValue =
    schedule.verification_start && schedule.verification_end && schedule.verification_end !== schedule.verification_start
      ? `${formatDate(schedule.verification_start)} — ${formatDate(schedule.verification_end)}`
      : formatDate(schedule.verification_start || schedule.verification_end);

  const rows = [
    {
      label: 'Pendaftaran',
      value: `${formatDate(schedule.registration_start)} — ${formatDate(schedule.registration_end)}`,
      note: schedule.registration_fee_note,
    },
    {
      label: 'Verifikasi Berkas',
      value: verifValue,
      note: null,
    },
    {
      label: 'Ujian Seleksi',
      value: `${formatDate(schedule.exam_date)}${schedule.exam_time ? ` • ${schedule.exam_time} WIB` : ''}`,
      note: schedule.exam_location,
    },
    {
      label: 'Wawancara',
      value: `${formatDate(schedule.interview_date)}${schedule.interview_time ? ` • ${schedule.interview_time} WIB` : ''}`,
      note: schedule.interview_location,
    },
    { label: 'Pengumuman Hasil', value: formatDate(schedule.announcement_date), note: null },
    {
      label: 'Daftar Ulang',
      value: `${formatDate(schedule.re_registration_start)} — ${formatDate(schedule.re_registration_end)}`,
      note:
        schedule.quota_summary && schedule.quota_summary.total_quota > 0 && schedule.quota_summary.remaining_quota !== null
          ? `Sisa kuota: ${schedule.quota_summary.remaining_quota} dari ${schedule.quota_summary.total_quota} kursi`
          : null,
    },
  ];

  return (
    <div className="mt-10 rounded-2xl border border-[#D0E2ED] bg-[#F6FAFD] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-pub-heading text-lg sm:text-xl font-bold text-[#062940]">
            Jadwal Resmi SPMB{schedule.academic_year ? ` ${schedule.academic_year}` : ''}
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            Jadwal ditetapkan oleh panitia SPMB SMP Laboratorium UM dan diperbarui berkala.
          </p>
        </div>
        <span className="rounded-full bg-[#0A3D62] px-3 py-1 text-[11px] font-semibold text-white">Pemberitahuan Resmi</span>
      </div>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label} className="rounded-xl border border-[#E3EDF4] bg-white p-4">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#0A3D62]/70">{row.label}</dt>
            <dd className="mt-1 text-xs font-semibold text-[#062940]">{row.value}</dd>
            {row.note && <dd className="mt-0.5 text-[11px] text-gray-500">{row.note}</dd>}
          </div>
        ))}
      </dl>

      {schedule.notes && (
        <p className="mt-4 rounded-xl bg-white p-3 text-[11px] leading-relaxed text-[#062940]">{schedule.notes}</p>
      )}
    </div>
  );
}
