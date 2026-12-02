'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface SelectionDashboardData {
  id: string;
  registration_no: string;
  full_name: string;
  nis: string | null;
  origin_school: string | null;
  program_choice: string | null;
  status: string;
  selection_status: 'pending' | 'scheduled' | 'passed' | 'failed';
  exam_schedule_at: string | null;
  exam_location: string | null;
  interview_schedule_at: string | null;
  interview_location: string | null;
  selection_notes: string | null;
  can_re_register: boolean;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Menunggu Jadwal Seleksi', color: 'bg-amber-100 text-amber-800' },
  scheduled: { label: 'Terjadwal Ujian & Wawancara', color: 'bg-blue-100 text-blue-800' },
  passed: { label: 'Lulus Seleksi — Siap Daftar Ulang', color: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Tidak Lulus Seleksi', color: 'bg-rose-100 text-rose-800' },
};

function formatDateTime(value: string | null): string {
  if (!value) return 'Belum dijadwalkan';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

export default function PpdbSelectionDashboardPage() {
  const [data, setData] = useState<SelectionDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/v1/ppdb/student/selection-dashboard', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error('Gagal memuat data dashboard seleksi.');
        }
        const json = await res.json();
        if (active) setData(json.data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">
          Memuat informasi seleksi PPDB...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error ?? 'Data calon siswa tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const badge = STATUS_LABELS[data.selection_status] ?? STATUS_LABELS.pending;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="rounded-xl border bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Dashboard Calon Siswa • {data.registration_no}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{data.full_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              Program: <span className="font-medium">{data.program_choice ?? '-'}</span> • Asal Sekolah:{' '}
              <span className="font-medium">{data.origin_school ?? '-'}</span>
            </p>
          </div>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badge.color}`}>
            {badge.label}
          </span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Jadwal Ujian Seleksi</h2>
          <p className="mt-2 text-sm text-slate-700">{formatDateTime(data.exam_schedule_at)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Lokasi / Tautan: {data.exam_location ?? 'Menunggu informasi panitia'}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Jadwal Wawancara</h2>
          <p className="mt-2 text-sm text-slate-700">{formatDateTime(data.interview_schedule_at)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Lokasi / Tautan: {data.interview_location ?? 'Menunggu informasi panitia'}
          </p>
        </div>
      </div>

      {data.selection_notes && (
        <div className="rounded-xl border bg-slate-50 p-5 text-sm text-slate-700">
          <span className="font-semibold">Catatan Panitia:</span> {data.selection_notes}
        </div>
      )}

      {data.can_re_register && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <div>
            <h3 className="text-base font-semibold text-emerald-900">
              Selamat! Anda Dinyatakan Lulus Seleksi
            </h3>
            <p className="mt-1 text-sm text-emerald-800">
              Silakan lanjutkan ke tahap Daftar Ulang untuk melengkapi data diri, orang tua, nilai, dan berkas persyaratan.
            </p>
          </div>
          <Link
            href="/ppdb"
            className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Lanjut ke Daftar Ulang
          </Link>
        </div>
      )}
    </div>
  );
}
