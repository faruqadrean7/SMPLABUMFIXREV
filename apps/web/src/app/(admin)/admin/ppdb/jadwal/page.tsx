'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PermissionGate } from '@/components/shared/permission-gate';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface PpdbSchedule {
  academic_year: string;
  registration_start: string;
  registration_end: string;
  exam_date: string;
  exam_time: string;
  exam_location: string;
  interview_date: string;
  interview_time: string;
  interview_location: string;
  announcement_date: string;
  re_registration_start: string;
  re_registration_end: string;
  registration_fee_note: string;
  notes: string;
  is_published: boolean;
}

const EMPTY: PpdbSchedule = {
  academic_year: '',
  registration_start: '',
  registration_end: '',
  exam_date: '',
  exam_time: '',
  exam_location: '',
  interview_date: '',
  interview_time: '',
  interview_location: '',
  announcement_date: '',
  re_registration_start: '',
  re_registration_end: '',
  registration_fee_note: '',
  notes: '',
  is_published: false,
};

function formatTanggal(value?: string, jam?: string): string {
  if (!value) return 'Belum ditetapkan';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const label = date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return jam ? `${label} • ${jam} WIB` : label;
}

export default function PpdbSchedulePage() {
  return (
    <PermissionGate permission={['ppdb.wave.manage']}>
      <PpdbScheduleForm />
    </PermissionGate>
  );
}

function PpdbScheduleForm() {
  const [form, setForm] = useState<PpdbSchedule>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/ppdb/schedule');
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memuat jadwal PPDB.');
      setForm({ ...EMPTY, ...(json.data ?? {}) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal PPDB.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function set<K extends keyof PpdbSchedule>(key: K, value: PpdbSchedule[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/ppdb/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          registration_start: form.registration_start || null,
          registration_end: form.registration_end || null,
          exam_date: form.exam_date || null,
          exam_time: form.exam_time || null,
          interview_date: form.interview_date || null,
          interview_time: form.interview_time || null,
          announcement_date: form.announcement_date || null,
          re_registration_start: form.re_registration_start || null,
          re_registration_end: form.re_registration_end || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan jadwal PPDB.');
      setForm((prev) => ({ ...prev, ...(json.data ?? {}) }));
      setFeedback(json.message ?? 'Jadwal PPDB berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal PPDB.');
    } finally {
      setSaving(false);
    }
  }

  const timeline = useMemo(
    () => [
      {
        label: 'Pendaftaran awal & unggah bukti pembayaran formulir',
        value: `${formatTanggal(form.registration_start)} — ${formatTanggal(form.registration_end)}`,
      },
      {
        label: 'Ujian seleksi',
        value: `${formatTanggal(form.exam_date, form.exam_time)}${form.exam_location ? ` • ${form.exam_location}` : ''}`,
      },
      {
        label: 'Wawancara',
        value: `${formatTanggal(form.interview_date, form.interview_time)}${form.interview_location ? ` • ${form.interview_location}` : ''}`,
      },
      { label: 'Pengumuman hasil seleksi', value: formatTanggal(form.announcement_date) },
      {
        label: 'Daftar ulang & pelengkapan data',
        value: `${formatTanggal(form.re_registration_start)} — ${formatTanggal(form.re_registration_end)}`,
      },
    ],
    [form]
  );

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Memuat jadwal PPDB...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Jadwal PPDB</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Jadwal resmi penerimaan peserta didik baru. Setelah disimpan dan diterbitkan, jadwal ini otomatis tampil di
          halaman publik PPDB dan Dashboard Calon Siswa sebagai pemberitahuan resmi.
        </p>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">1. Pendaftaran</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Tahun Ajaran
                <input
                  type="text"
                  value={form.academic_year}
                  onChange={(e) => set('academic_year', e.target.value)}
                  placeholder="2026/2027"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Catatan biaya formulir
                <input
                  type="text"
                  value={form.registration_fee_note}
                  onChange={(e) => set('registration_fee_note', e.target.value)}
                  placeholder="Contoh: Rp 150.000 (transfer ke rekening sekolah)"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tanggal buka pendaftaran
                <input
                  type="date"
                  value={form.registration_start}
                  onChange={(e) => set('registration_start', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tanggal tutup pendaftaran
                <input
                  type="date"
                  value={form.registration_end}
                  onChange={(e) => set('registration_end', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">2. Ujian &amp; Wawancara</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Tanggal ujian
                <input
                  type="date"
                  value={form.exam_date}
                  onChange={(e) => set('exam_date', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Jam ujian
                <input
                  type="time"
                  value={form.exam_time}
                  onChange={(e) => set('exam_time', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Lokasi ujian
                <input
                  type="text"
                  value={form.exam_location}
                  onChange={(e) => set('exam_location', e.target.value)}
                  placeholder="Contoh: Gedung A SMP Laboratorium UM"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tanggal wawancara
                <input
                  type="date"
                  value={form.interview_date}
                  onChange={(e) => set('interview_date', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Jam wawancara
                <input
                  type="time"
                  value={form.interview_time}
                  onChange={(e) => set('interview_time', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Lokasi wawancara
                <input
                  type="text"
                  value={form.interview_location}
                  onChange={(e) => set('interview_location', e.target.value)}
                  placeholder="Contoh: Ruang BK SMP Laboratorium UM"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">3. Pengumuman &amp; Daftar Ulang</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Tanggal pengumuman hasil seleksi
                <input
                  type="date"
                  value={form.announcement_date}
                  onChange={(e) => set('announcement_date', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <span className="hidden sm:block" />
              <label className="text-sm font-medium text-slate-700">
                Daftar ulang dibuka
                <input
                  type="date"
                  value={form.re_registration_start}
                  onChange={(e) => set('re_registration_start', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Daftar ulang ditutup
                <input
                  type="date"
                  value={form.re_registration_end}
                  onChange={(e) => set('re_registration_end', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Catatan tambahan untuk calon siswa
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => set('notes', e.target.value)}
                  placeholder="Contoh: Peserta wajib hadir 30 menit sebelum ujian dimulai dan membawa kartu peserta."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => set('is_published', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Tampilkan jadwal ini di halaman publik PPDB
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>

        <aside className="space-y-3">
          <div className="rounded-xl border bg-slate-50 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Pratinjau di halaman publik</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  form.is_published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {form.is_published ? 'Terbit' : 'Draf'}
              </span>
            </div>
            {form.academic_year && (
              <p className="mt-2 text-xs font-semibold text-blue-700">Tahun Ajaran {form.academic_year}</p>
            )}
            <ol className="mt-3 space-y-3">
              {timeline.map((row, idx) => (
                <li key={row.label} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{row.label}</p>
                    <p className="text-[11px] text-slate-600">{row.value}</p>
                  </div>
                </li>
              ))}
            </ol>
            {form.registration_fee_note && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">{form.registration_fee_note}</p>
            )}
            {form.notes && <p className="mt-2 text-[11px] italic text-slate-600">{form.notes}</p>}
          </div>
          <p className="px-1 text-[11px] leading-relaxed text-slate-500">
            Perubahan jadwal langsung berlaku di Portal PPDB publik dan Dashboard Calon Siswa setelah tombol Simpan
            ditekan — tidak perlu deploy ulang.
          </p>
        </aside>
      </div>
    </div>
  );
}
