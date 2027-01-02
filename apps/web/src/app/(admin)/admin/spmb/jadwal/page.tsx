'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PermissionGate } from '@/components/shared/permission-gate';
import { apiFetch } from '@/features/ppdb/api-fetch';
import {
  DEFAULT_FLOW_STEPS,
  DEFAULT_FLOW_SUBTITLE,
  DEFAULT_FLOW_TITLE,
  DEFAULT_PROGRAM_QUOTAS,
  DEFAULT_TRACK_CARDS,
  SpmbFlowStepItem,
  SpmbProgramQuotaConfig,
  SpmbTrackCardItem,
} from '@/features/ppdb/public/spmb-content-defaults';
import { SpmbFlowEditor, SpmbTrackCardsEditor } from '@/features/ppdb/admin/spmb-flow-tracks-editor';

interface ProgramQuotaSummary extends SpmbProgramQuotaConfig {
  system_filled_quota: number;
  filled_quota: number;
  remaining_quota: number | null;
}

interface QuotaSummary {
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

interface PpdbSchedule {
  academic_year: string;
  wave_name: string;
  registration_start: string;
  registration_end: string;
  verification_start: string;
  verification_end: string;
  exam_date: string;
  exam_time: string;
  exam_location: string;
  interview_date: string;
  interview_time: string;
  interview_location: string;
  announcement_date: string;
  re_registration_start: string;
  re_registration_end: string;
  total_quota: number | null;
  offline_filled_quota: number;
  payment_bank_name: string;
  payment_va_number: string;
  payment_account_name: string;
  registration_fee_note: string;
  dpp_va_portal_url?: string | null;
  dpp_fee_note?: string | null;
  uniform_bank_name?: string | null;
  uniform_account_number?: string | null;
  uniform_account_name?: string | null;
  uniform_fee_note?: string | null;
  uniform_enabled: boolean;
  operational_hours_enabled: boolean;
  operational_weekday_start: string;
  operational_weekday_end: string;
  operational_saturday_enabled: boolean;
  operational_saturday_start: string;
  operational_saturday_end: string;
  notes: string;
  is_published: boolean;
  flow_title: string;
  flow_subtitle: string;
  flow_steps: SpmbFlowStepItem[];
  track_cards: SpmbTrackCardItem[];
  program_quotas: SpmbProgramQuotaConfig[];
  program_quotas_summary?: ProgramQuotaSummary[];
  quota_summary?: QuotaSummary;
}

const EMPTY: PpdbSchedule = {
  academic_year: '',
  wave_name: '',
  registration_start: '',
  registration_end: '',
  verification_start: '',
  verification_end: '',
  exam_date: '',
  exam_time: '',
  exam_location: '',
  interview_date: '',
  interview_time: '',
  interview_location: '',
  announcement_date: '',
  re_registration_start: '',
  re_registration_end: '',
  total_quota: null,
  offline_filled_quota: 0,
  payment_bank_name: '',
  payment_va_number: '',
  payment_account_name: '',
  registration_fee_note: '',
  dpp_va_portal_url: '',
  dpp_fee_note: '',
  uniform_bank_name: '',
  uniform_account_number: '',
  uniform_account_name: '',
  uniform_fee_note: '',
  uniform_enabled: false,
  operational_hours_enabled: true,
  operational_weekday_start: '07:00',
  operational_weekday_end: '15:30',
  operational_saturday_enabled: true,
  operational_saturday_start: '07:30',
  operational_saturday_end: '12:00',
  notes: '',
  is_published: true,
  flow_title: DEFAULT_FLOW_TITLE,
  flow_subtitle: DEFAULT_FLOW_SUBTITLE,
  flow_steps: DEFAULT_FLOW_STEPS,
  track_cards: DEFAULT_TRACK_CARDS,
  program_quotas: DEFAULT_PROGRAM_QUOTAS,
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

type EditorTab = 'timeline' | 'flow' | 'tracks';

function PpdbScheduleForm() {
  const [form, setForm] = useState<PpdbSchedule>(EMPTY);
  const [activeTab, setActiveTab] = useState<EditorTab>('timeline');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/spmb/schedule');
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memuat timeline SPMB.');
      const incoming = json.data ?? {};
      const incomingSteps = Array.isArray(incoming.flow_steps) && incoming.flow_steps.length > 0
        ? incoming.flow_steps
        : DEFAULT_FLOW_STEPS;
      const incomingTracks = Array.isArray(incoming.track_cards) && incoming.track_cards.length > 0
        ? incoming.track_cards
        : DEFAULT_TRACK_CARDS;
      const incomingPrograms = Array.isArray(incoming.program_quotas) && incoming.program_quotas.length > 0
        ? incoming.program_quotas
        : DEFAULT_PROGRAM_QUOTAS;
      setForm({
        ...EMPTY,
        ...incoming,
        is_published: incoming.has_schedule ? Boolean(incoming.is_published) : true,
        operational_hours_enabled:
          incoming.operational_hours_enabled === undefined ? true : Boolean(incoming.operational_hours_enabled),
        operational_saturday_enabled:
          incoming.operational_saturday_enabled === undefined ? true : Boolean(incoming.operational_saturday_enabled),
        operational_weekday_start: incoming.operational_weekday_start || '07:00',
        operational_weekday_end: incoming.operational_weekday_end || '15:30',
        operational_saturday_start: incoming.operational_saturday_start || '07:30',
        operational_saturday_end: incoming.operational_saturday_end || '12:00',
        total_quota: incoming.total_quota ?? null,
        offline_filled_quota: Number(incoming.offline_filled_quota ?? 0),
        flow_title: incoming.flow_title || DEFAULT_FLOW_TITLE,
        flow_subtitle: incoming.flow_subtitle || DEFAULT_FLOW_SUBTITLE,
        flow_steps: incomingSteps,
        track_cards: incomingTracks,
        program_quotas: incomingPrograms,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat timeline SPMB.');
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
      const sanitizedTracks = form.track_cards
        .filter((t) => t.title.trim() !== '')
        .map((t) => ({
          ...t,
          highlights: t.highlights.map((h) => h.trim()).filter(Boolean),
        }));
      const sanitizedSteps = form.flow_steps.filter((s) => s.title.trim() !== '');

      const res = await apiFetch('/api/v1/spmb/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          wave_name: form.wave_name || null,
          registration_start: form.registration_start || null,
          registration_end: form.registration_end || null,
          verification_start: form.verification_start || null,
          verification_end: form.verification_end || null,
          exam_date: form.exam_date || null,
          exam_time: form.exam_time || null,
          interview_date: form.interview_date || null,
          interview_time: form.interview_time || null,
          announcement_date: form.announcement_date || null,
          re_registration_start: form.re_registration_start || null,
          re_registration_end: form.re_registration_end || null,
          total_quota: form.total_quota === null || Number.isNaN(form.total_quota) ? null : Number(form.total_quota),
          offline_filled_quota: Number.isNaN(form.offline_filled_quota) ? 0 : Math.max(0, Number(form.offline_filled_quota || 0)),
          flow_title: form.flow_title || null,
          flow_subtitle: form.flow_subtitle || null,
          payment_bank_name: form.payment_bank_name || null,
          payment_va_number: form.payment_va_number || null,
          payment_account_name: form.payment_account_name || null,
          dpp_va_portal_url: form.dpp_va_portal_url || null,
          dpp_fee_note: form.dpp_fee_note || null,
          uniform_bank_name: form.uniform_bank_name || null,
          uniform_account_number: form.uniform_account_number || null,
          uniform_account_name: form.uniform_account_name || null,
          uniform_fee_note: form.uniform_fee_note || null,
          uniform_enabled: form.uniform_enabled,
          operational_hours_enabled: form.operational_hours_enabled,
          operational_weekday_start: form.operational_weekday_start || '07:00',
          operational_weekday_end: form.operational_weekday_end || '15:30',
          operational_saturday_enabled: form.operational_saturday_enabled,
          operational_saturday_start: form.operational_saturday_start || '07:30',
          operational_saturday_end: form.operational_saturday_end || '12:00',
          flow_steps: sanitizedSteps,
          track_cards: sanitizedTracks,
          program_quotas: form.program_quotas.map((p) => ({
            code: p.code,
            rombel_count: Math.max(0, Number(p.rombel_count || 0)),
            student_quota: Math.max(0, Number(p.student_quota || 0)),
            offline_filled_quota: Math.max(0, Number(p.offline_filled_quota || 0)),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan timeline SPMB.');
      const saved = json.data ?? {};
      setForm((prev) => ({
        ...prev,
        ...saved,
        flow_steps: Array.isArray(saved.flow_steps) && saved.flow_steps.length > 0 ? saved.flow_steps : prev.flow_steps,
        track_cards: Array.isArray(saved.track_cards) && saved.track_cards.length > 0 ? saved.track_cards : prev.track_cards,
        program_quotas: Array.isArray(saved.program_quotas) && saved.program_quotas.length > 0 ? saved.program_quotas : prev.program_quotas,
      }));
      setFeedback(json.message ?? 'Jadwal, Kuota, Alur, & Program SPMB berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan timeline SPMB.');
    } finally {
      setSaving(false);
    }
  }

  function updateProgramQuota(code: string, patch: Partial<SpmbProgramQuotaConfig>) {
    setForm((prev) => ({
      ...prev,
      program_quotas: prev.program_quotas.map((p) => (p.code === code ? { ...p, ...patch } : p)),
    }));
  }

  const systemFilled = form.quota_summary?.system_filled_quota ?? 0;
  const trackQuotaTotal = form.quota_summary?.track_quota_total ?? 0;
  const sumProgramRombel = form.program_quotas.reduce((acc, p) => acc + Math.max(0, Number(p.rombel_count || 0)), 0);
  const sumProgramStudentQuota = form.program_quotas.reduce((acc, p) => acc + Math.max(0, Number(p.student_quota || 0)), 0);
  const sumProgramOffline = form.program_quotas.reduce((acc, p) => acc + Math.max(0, Number(p.offline_filled_quota || 0)), 0);
  const effectiveTotalQuota =
    form.total_quota !== null && form.total_quota > 0
      ? form.total_quota
      : sumProgramStudentQuota > 0
        ? sumProgramStudentQuota
        : trackQuotaTotal;
  const globalOffline = Math.max(0, Number(form.offline_filled_quota || 0));
  const effectiveOffline = globalOffline > 0 ? globalOffline : sumProgramOffline;
  const effectiveFilled = systemFilled + effectiveOffline;
  const previewRemainingQuota =
    effectiveTotalQuota > 0 ? Math.max(0, effectiveTotalQuota - effectiveFilled) : null;

  const timeline = useMemo(
    () => [
      {
        label: 'Masa pendaftaran',
        value: `${formatTanggal(form.registration_start)} — ${formatTanggal(form.registration_end)}`,
      },
      {
        label: 'Verifikasi berkas',
        value:
          form.verification_start && form.verification_end && form.verification_end !== form.verification_start
            ? `${formatTanggal(form.verification_start)} — ${formatTanggal(form.verification_end)}`
            : formatTanggal(form.verification_start || form.verification_end),
      },
      {
        label: 'Ujian seleksi',
        value: `${formatTanggal(form.exam_date, form.exam_time)}${form.exam_location ? ` • ${form.exam_location}` : ''}`,
      },
      {
        label: 'Wawancara',
        value: `${formatTanggal(form.interview_date, form.interview_time)}${form.interview_location ? ` • ${form.interview_location}` : ''}`,
      },
      { label: 'Pengumuman kelulusan', value: formatTanggal(form.announcement_date) },
      {
        label: 'Daftar ulang',
        value: `${formatTanggal(form.re_registration_start)} — ${formatTanggal(form.re_registration_end)}`,
      },
    ],
    [form]
  );

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Memuat Timeline SPMB...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Timeline, Kuota &amp; Program SPMB</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Atur gelombang, kuota 256 murid / 8 rombel per program, nomor Virtual Account / rekening resmi, alur 6 tahap,
          serta kartu program (Reguler, ICP, Tahfiz, Inklusi) yang tampil di halaman publik SPMB dan Dashboard Calon Murid.
        </p>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Tab Switcher */}
          <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2 shadow-sm">
            {[
              { id: 'timeline' as const, label: '1. Jadwal, Kuota & VA' },
              { id: 'flow' as const, label: `2. Alur 6 Tahap (${form.flow_steps.length})` },
              { id: 'tracks' as const, label: `3. Program & Gambar (${form.track_cards.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'timeline' && (
            <>
          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">1. Gelombang, Kuota, &amp; Masa Pendaftaran</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Nama Gelombang / Timeline
                <input
                  type="text"
                  value={form.wave_name}
                  onChange={(e) => set('wave_name', e.target.value)}
                  placeholder="Contoh: Gelombang 1 (Januari - Februari 2027)"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tahun Ajaran
                <input
                  type="text"
                  value={form.academic_year}
                  onChange={(e) => set('academic_year', e.target.value)}
                  placeholder="2027/2028"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tanggal Buka Pendaftaran
                <input
                  type="date"
                  value={form.registration_start}
                  onChange={(e) => set('registration_start', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tanggal Tutup Pendaftaran
                <input
                  type="date"
                  value={form.registration_end}
                  onChange={(e) => set('registration_end', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Verifikasi Berkas Mulai
                <input
                  type="date"
                  value={form.verification_start}
                  onChange={(e) => set('verification_start', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Verifikasi Berkas Selesai
                <input
                  type="date"
                  value={form.verification_end}
                  onChange={(e) => set('verification_end', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Total Kuota Penerimaan (Kursi)
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.total_quota ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    set('total_quota', val === '' ? null : Math.max(0, Number(val)));
                  }}
                  placeholder={
                    sumProgramStudentQuota > 0
                      ? `Otomatis ${sumProgramStudentQuota} (total program)`
                      : trackQuotaTotal > 0
                        ? `Otomatis ${trackQuotaTotal} (total jalur aktif)`
                        : 'Contoh: 256'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Kosongkan untuk menjumlahkan otomatis kuota siswa semua program ({sumProgramStudentQuota} siswa).
                </span>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Kuota Terisi Offline / Penyesuaian
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.offline_filled_quota}
                  onChange={(e) => set('offline_filled_quota', Math.max(0, Number(e.target.value || 0)))}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Pendaftar aktif di sistem saat ini: <strong>{systemFilled}</strong> murid.
                </span>
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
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
                Bank / Kanal Virtual Account
                <input
                  type="text"
                  value={form.payment_bank_name}
                  onChange={(e) => set('payment_bank_name', e.target.value)}
                  placeholder="Contoh: Bank Jatim Virtual Account"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Nomor Virtual Account / Rekening
                <input
                  type="text"
                  value={form.payment_va_number}
                  onChange={(e) => set('payment_va_number', e.target.value)}
                  placeholder="Contoh: 88100020260001"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Atas Nama Rekening / VA Formulir (VA Statis BNI)
                <input
                  type="text"
                  value={form.payment_account_name}
                  onChange={(e) => set('payment_account_name', e.target.value)}
                  placeholder="SMP LAB UM MALANG"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Digunakan pada Formulir Pendaftaran Awal (Default: VA Statis Bank BNI 9888855521030001 a.n. SMP LAB UM MALANG).
                </span>
              </label>

              <div className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3 mt-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  Pengaturan Pembayaran Daftar Ulang: A. Pembayaran Daftar Ulang (Link Generate VA Sistem UM)
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700 sm:col-span-2">
                    Link Portal Generate VA Daftar Ulang (Sistem UM)
                    <input
                      type="url"
                      value={form.dpp_va_portal_url ?? ''}
                      onChange={(e) => set('dpp_va_portal_url', e.target.value)}
                      placeholder="https://va.um.ac.id/... (ditampilkan pada Pengumuman Lulus & Form Daftar Ulang)"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700 sm:col-span-2">
                    Keterangan Nominal / Panduan Pembayaran Daftar Ulang
                    <input
                      type="text"
                      value={form.dpp_fee_note ?? ''}
                      onChange={(e) => set('dpp_fee_note', e.target.value)}
                      placeholder="Contoh: Cek tagihan & generate VA melalui tautan UM di atas, lalu unggah bukti bayar."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2 rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-teal-900">
                  Pengaturan Pembayaran Daftar Ulang: B. Pembayaran Seragam (Rekening Sekolah Khusus Seragam)
                </h3>
                <label className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <input
                    type="checkbox"
                    checked={form.uniform_enabled}
                    onChange={(e) => set('uniform_enabled', e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong>Aktifkan modul seragam</strong><br />
                    Nonaktifkan selama seragam masih dikelola manual agar tidak memengaruhi progres daftar ulang.
                  </span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">
                    Nama Bank Seragam
                    <input
                      type="text"
                      value={form.uniform_bank_name ?? ''}
                      onChange={(e) => set('uniform_bank_name', e.target.value)}
                      placeholder="Contoh: Bank BNI / Bank Jatim (isi setelah dikonfirmasi Bu Ayun)"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Nomor Rekening Seragam
                    <input
                      type="text"
                      value={form.uniform_account_number ?? ''}
                      onChange={(e) => set('uniform_account_number', e.target.value)}
                      placeholder="Kosongkan bila menunggu konfirmasi Bendahara"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Atas Nama Rekening Seragam
                    <input
                      type="text"
                      value={form.uniform_account_name ?? ''}
                      onChange={(e) => set('uniform_account_name', e.target.value)}
                      placeholder="Contoh: Panitia Seragam SMP LAB UM"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Keterangan Nominal Seragam
                    <input
                      type="text"
                      value={form.uniform_fee_note ?? ''}
                      onChange={(e) => set('uniform_fee_note', e.target.value)}
                      placeholder="Contoh: Putra Rp 1.250.000 / Putri Rp 1.350.000"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Jam Operasional Pendaftaran Online (WIB)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Batasi pengajuan formulir `/spmb/daftar` hanya pada jam layanan panitia agar pekerjaan tidak menumpuk di pagi hari.
              </p>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs text-blue-950">
              <input
                type="checkbox"
                checked={form.operational_hours_enabled}
                onChange={(e) => set('operational_hours_enabled', e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Aktifkan pembatasan jam operasional pendaftaran</strong><br />
                Jika aktif, calon murid di luar jam layanan akan melihat informasi jam buka dan tidak dapat mengirim formulir sampai jam layanan dibuka.
              </span>
            </label>

            {form.operational_hours_enabled && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-700">
                  Jam Buka Senin – Jumat (WIB)
                  <input
                    type="time"
                    value={form.operational_weekday_start}
                    onChange={(e) => set('operational_weekday_start', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Jam Tutup Senin – Jumat (WIB)
                  <input
                    type="time"
                    value={form.operational_weekday_end}
                    onChange={(e) => set('operational_weekday_end', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.operational_saturday_enabled}
                    onChange={(e) => set('operational_saturday_enabled', e.target.checked)}
                  />
                  <span>Buka pendaftaran online pada hari Sabtu (Minggu selalu tutup)</span>
                </label>
                {form.operational_saturday_enabled && (
                  <>
                    <label className="text-xs font-medium text-slate-700">
                      Jam Buka Sabtu (WIB)
                      <input
                        type="time"
                        value={form.operational_saturday_start}
                        onChange={(e) => set('operational_saturday_start', e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Jam Tutup Sabtu (WIB)
                      <input
                        type="time"
                        value={form.operational_saturday_end}
                        onChange={(e) => set('operational_saturday_end', e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>
                  </>
                )}
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Kuota per Program (Jumlah Siswa &amp; Kelas Rombel)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Atur jumlah kelas rombel dan kuota siswa untuk tiap program. Sisa kursi dihitung otomatis dari pendaftar aktif.
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Total: {sumProgramRombel} Rombel • {sumProgramStudentQuota} Siswa
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {form.program_quotas.map((prog) => {
                const liveSummary = form.program_quotas_summary?.find((s) => s.code === prog.code);
                const progSys = liveSummary?.system_filled_quota ?? 0;
                const progOffline = Math.max(0, Number(prog.offline_filled_quota || 0));
                const progFilled = progSys + progOffline;
                const progRemaining = prog.student_quota > 0 ? Math.max(0, prog.student_quota - progFilled) : null;
                const avgPerRombel =
                  prog.rombel_count > 0 && prog.student_quota > 0
                    ? Math.round(prog.student_quota / prog.rombel_count)
                    : null;

                return (
                  <div
                    key={prog.code}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 grid gap-3 sm:grid-cols-[1.3fr_1fr_1fr_1fr] items-end"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{prog.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Terisi sistem: <strong>{progSys}</strong>
                        {progRemaining !== null && (
                          <>
                            {' • '}Sisa:{' '}
                            <strong className={progRemaining === 0 ? 'text-rose-600' : 'text-emerald-700'}>
                              {progRemaining} siswa
                            </strong>
                          </>
                        )}
                      </p>
                      {avgPerRombel !== null && (
                        <p className="text-[10px] text-slate-400">~{avgPerRombel} siswa / kelas rombel</p>
                      )}
                    </div>

                    <label className="text-xs font-medium text-slate-700">
                      Kelas Rombel
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={prog.rombel_count}
                        onChange={(e) =>
                          updateProgramQuota(prog.code, { rombel_count: Math.max(0, Number(e.target.value || 0)) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </label>

                    <label className="text-xs font-medium text-slate-700">
                      Kuota Siswa
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={prog.student_quota}
                        onChange={(e) =>
                          updateProgramQuota(prog.code, { student_quota: Math.max(0, Number(e.target.value || 0)) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </label>

                    <label className="text-xs font-medium text-slate-700">
                      Terisi Offline
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={prog.offline_filled_quota}
                        onChange={(e) =>
                          updateProgramQuota(prog.code, {
                            offline_filled_quota: Math.max(0, Number(e.target.value || 0)),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                );
              })}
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
                Catatan tambahan untuk calon murid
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
            </>
          )}

          {activeTab === 'flow' && (
            <SpmbFlowEditor
              flowTitle={form.flow_title}
              flowSubtitle={form.flow_subtitle}
              steps={form.flow_steps}
              onChangeTitle={(v) => set('flow_title', v)}
              onChangeSubtitle={(v) => set('flow_subtitle', v)}
              onChangeSteps={(next) => set('flow_steps', next)}
            />
          )}

          {activeTab === 'tracks' && (
            <SpmbTrackCardsEditor
              tracks={form.track_cards}
              onChangeTracks={(next) => set('track_cards', next)}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => set('is_published', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Tampilkan jadwal gelombang, kuota, alur &amp; program di halaman publik SPMB
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
            </button>
          </div>
        </form>

        <aside className="space-y-3">
          <div className="rounded-xl border bg-slate-50 p-5 space-y-4">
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

            {form.wave_name && (
              <p className="text-xs font-bold text-slate-800">{form.wave_name}</p>
            )}
            {form.academic_year && (
              <p className="text-xs font-semibold text-blue-700">Tahun Ajaran {form.academic_year}</p>
            )}

            <div className="rounded-lg border border-blue-200 bg-white p-3.5 text-xs space-y-1.5">
              <p className="font-bold text-slate-900">Ringkasan Kuota Penerimaan</p>
              <div className="flex items-center justify-between text-slate-600">
                <span>Total Kuota:</span>
                <span className="font-bold text-slate-900">
                  {effectiveTotalQuota > 0 ? `${effectiveTotalQuota} kursi` : 'Belum diatur'}
                </span>
              </div>
              {sumProgramRombel > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Total Rombel:</span>
                  <span className="font-semibold text-slate-900">{sumProgramRombel} kelas rombel</span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-600">
                <span>Terisi (Sistem + Offline):</span>
                <span className="font-semibold text-slate-800">
                  {effectiveFilled} ({systemFilled} + {effectiveOffline})
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                <span className="font-semibold text-emerald-700">Sisa Kuota Tersisa:</span>
                <span className="font-extrabold text-emerald-700">
                  {previewRemainingQuota !== null ? `${previewRemainingQuota} kursi` : '-'}
                </span>
              </div>
              {form.program_quotas.some((p) => p.student_quota > 0 || p.rombel_count > 0) && (
                <div className="border-t border-slate-100 pt-2 space-y-1">
                  <p className="text-[11px] font-semibold text-slate-500">Per Program:</p>
                  {form.program_quotas
                    .filter((p) => p.student_quota > 0 || p.rombel_count > 0)
                    .map((p) => {
                      const live = form.program_quotas_summary?.find((s) => s.code === p.code);
                      const filled = (live?.system_filled_quota ?? 0) + Math.max(0, Number(p.offline_filled_quota || 0));
                      const rem = p.student_quota > 0 ? Math.max(0, p.student_quota - filled) : null;
                      return (
                        <div key={p.code} className="flex items-center justify-between text-[11px] text-slate-600">
                          <span>
                            {p.code === 'icp' ? 'ICP' : p.label} ({p.rombel_count} Rombel)
                          </span>
                          <span className="font-semibold text-slate-800">
                            {rem !== null ? `Sisa ${rem}/${p.student_quota}` : `${p.rombel_count} rombel`}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <ol className="space-y-3">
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
            Perubahan jadwal langsung berlaku di Portal SPMB publik dan Dashboard Calon Murid setelah tombol Simpan
            ditekan — tidak perlu deploy ulang.
          </p>
        </aside>
      </div>
    </div>
  );
}
