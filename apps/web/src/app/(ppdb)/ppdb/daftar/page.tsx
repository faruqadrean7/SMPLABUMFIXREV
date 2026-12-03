'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { CopyableVaBox } from '@/features/ppdb/public/copyable-va-box';

interface RegisterResult {
  id: string;
  registration_no: string;
  status: string;
}

interface ProgramOption {
  code: string;
  label: string;
  rombel_count?: number;
  student_quota?: number;
  filled_quota?: number;
  remaining_quota?: number | null;
}

interface ScheduleInfo {
  academic_year?: string;
  registration_start?: string;
  registration_end?: string;
  payment_bank_name?: string;
  payment_va_number?: string;
  payment_account_name?: string;
  registration_fee_note?: string;
  notes?: string;
  is_published?: boolean;
}

const FALLBACK_PROGRAMS: ProgramOption[] = [
  { code: 'reguler', label: 'Reguler' },
  { code: 'tahfidz', label: 'Tahfidz' },
  { code: 'icp', label: 'ICP (International Class Program)' },
  { code: 'inklusi', label: 'Inklusi' },
];

function formatDate(value?: string): string | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function PpdbInitialRegisterPage() {
  const [fullName, setFullName] = useState('');
  const [nis, setNis] = useState('');
  const [originSchool, setOriginSchool] = useState('');
  const [programChoice, setProgramChoice] = useState('reguler');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

  const [programs, setPrograms] = useState<ProgramOption[]>(FALLBACK_PROGRAMS);
  const [schedule, setSchedule] = useState<ScheduleInfo | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResult | null>(null);

  useEffect(() => {
    fetch('/api/v1/public/ppdb/programs', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data) && json.data.length > 0) setPrograms(json.data);
      })
      .catch(() => undefined);

    fetch('/api/v1/public/ppdb/schedule', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setSchedule(json?.data ?? null))
      .catch(() => undefined);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!paymentProof) {
      setError('Mohon unggah bukti pembayaran formulir pendaftaran.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('full_name', fullName);
      formData.append('nis', nis);
      formData.append('origin_school', originSchool);
      formData.append('program_choice', programChoice);
      formData.append('whatsapp_number', whatsappNumber);
      formData.append('payment_proof', paymentProof);

      const res = await fetch('/api/v1/public/ppdb/initial-register', {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message ?? 'Pendaftaran gagal dikirim.');
      }

      setResult(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm overflow-hidden">
          <div className="bg-emerald-600 px-6 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">Pendaftaran Terkirim</p>
            <h1 className="mt-1 font-pub-heading text-2xl font-bold">Formulir Pendaftaran Berhasil Dikirim</h1>
          </div>
          <div className="space-y-4 p-6">
            <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50 p-4 text-center">
              <p className="text-xs font-medium text-emerald-700">Nomor Pendaftaran Anda</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-emerald-900">{result.registration_no}</p>
              <p className="mt-1 text-[11px] text-emerald-700">Simpan nomor ini — dipakai untuk menanyakan status ke panitia.</p>
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">Langkah selanjutnya</h2>
              <ol className="mt-2 space-y-2 text-sm text-slate-700">
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">1</span>
                  Panitia memeriksa kelengkapan data dan bukti pembayaran formulir Anda.
                </li>
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">2</span>
                  Akun dan kata sandi Dashboard Calon Siswa dikirim melalui WhatsApp ke nomor yang Anda daftarkan.
                </li>
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">3</span>
                  Login ke dashboard untuk melihat jadwal ujian, wawancara, dan status seleksi.
                </li>
              </ol>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/ppdb/masuk"
                className="rounded-lg bg-[#0A3D62] px-4 py-2 text-sm font-semibold text-white hover:bg-[#062940]"
              >
                Ke Halaman Masuk
              </Link>
              <Link href="/ppdb" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Kembali ke Portal SPMB
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <div className="mb-6">
        <Link href="/ppdb" className="text-xs font-semibold text-[#0A3D62] hover:underline">
          ← Kembali ke Portal SPMB
        </Link>
        <h1 className="mt-2 font-pub-heading text-2xl font-bold text-[#062940] sm:text-3xl">
          Formulir Pendaftaran Awal SPMB
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Isi data calon siswa dan unggah bukti pembayaran formulir pendaftaran. Data yang Anda kirim langsung masuk ke
          dashboard panitia SPMB.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        {/* Panel informasi */}
        <aside className="space-y-4">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Tahap 1 — Pendaftaran Awal</h2>
            <ol className="mt-3 space-y-3 text-xs text-slate-700">
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">1</span>
                Lengkapi 5 data calon siswa dan unggah bukti pembayaran formulir.
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">2</span>
                Panitia memverifikasi data dan pembayaran.
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">3</span>
                Akun Dashboard Calon Siswa dikirim melalui WhatsApp.
              </li>
            </ol>
          </div>

          {(schedule?.registration_fee_note || schedule?.registration_start || schedule?.notes) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-800">Informasi Panitia</h2>
              {schedule?.registration_start && (
                <p className="mt-2 text-xs text-amber-900">
                  <span className="font-semibold">Periode pendaftaran:</span> {formatDate(schedule.registration_start)}
                  {schedule.registration_end ? ` — ${formatDate(schedule.registration_end)}` : ''}
                </p>
              )}
              {schedule?.registration_fee_note && (
                <p className="mt-1 text-xs text-amber-900">
                  <span className="font-semibold">Biaya formulir:</span> {schedule.registration_fee_note}
                </p>
              )}
              {schedule?.notes && <p className="mt-2 text-[11px] leading-relaxed text-amber-800">{schedule.notes}</p>}
            </div>
          )}

          <div className="rounded-2xl border bg-slate-50 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Berkas yang diunggah</h2>
            <p className="mt-2 text-xs text-slate-600">
              Bukti pembayaran formulir pendaftaran (foto/scan struk transfer). Format JPG, PNG, atau PDF, maksimal 5 MB.
              Berkas lain dilengkapi pada tahap daftar ulang.
            </p>
          </div>
        </aside>

        {/* Formulir */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Nama Lengkap <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Contoh: Ahmad Fauzi"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                NIS (Nomor Induk Siswa) <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Masukkan NIS"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Asal Sekolah <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={originSchool}
                  onChange={(e) => setOriginSchool(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Contoh: SDN Percobaan 1 Malang"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Program yang Dipilih <span className="text-rose-500">*</span>
                <select
                  value={programChoice}
                  onChange={(e) => setProgramChoice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                >
                  {programs.map((p) => {
                    const rombelInfo = p.rombel_count && p.rombel_count > 0 ? `${p.rombel_count} Rombel` : '';
                    const quotaInfo =
                      p.student_quota && p.student_quota > 0 && p.remaining_quota !== null && p.remaining_quota !== undefined
                        ? `Sisa ${p.remaining_quota}/${p.student_quota} siswa`
                        : '';
                    const detail = [rombelInfo, quotaInfo].filter(Boolean).join(' • ');
                    return (
                      <option key={p.code} value={p.code}>
                        {p.label}
                        {detail ? ` (${detail})` : ''}
                      </option>
                    );
                  })}
                </select>
                {(() => {
                  const selected = programs.find((p) => p.code === programChoice);
                  if (!selected || (!selected.rombel_count && !selected.student_quota)) return null;
                  return (
                    <span className="mt-1 block text-[11px] font-medium text-[#0A3D62]">
                      {selected.rombel_count && selected.rombel_count > 0 ? `${selected.rombel_count} Kelas Rombel` : ''}
                      {selected.rombel_count && selected.student_quota ? ' • ' : ''}
                      {selected.student_quota && selected.student_quota > 0 && selected.remaining_quota !== null && selected.remaining_quota !== undefined
                        ? selected.remaining_quota === 0
                          ? `Kuota program penuh (${selected.student_quota} siswa)`
                          : `Tersisa ${selected.remaining_quota} dari ${selected.student_quota} kuota siswa`
                        : ''}
                    </span>
                  );
                })()}
              </label>

              <label className="text-sm font-medium text-slate-700">
                Nomor HP / WhatsApp <span className="text-rose-500">*</span>
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Contoh: 081234567890"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Akun dan kata sandi akan dikirim ke nomor WhatsApp ini.
                </span>
              </label>
            </div>

            <CopyableVaBox
              bankName={schedule?.payment_bank_name}
              vaNumber={schedule?.payment_va_number}
              accountName={schedule?.payment_account_name}
              feeNote={schedule?.registration_fee_note}
            />

            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4">
              <label className="block text-sm font-medium text-slate-700">
                Upload Bukti Pembayaran Formulir <span className="text-rose-500">*</span>
              </label>
              <input
                type="file"
                required
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#0A3D62] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#062940]"
              />
              <p className="mt-2 text-[11px] text-slate-500">JPG, PNG, atau PDF — maksimal 5 MB.</p>
              {paymentProof && (
                <p className="mt-2 truncate text-[11px] font-medium text-emerald-700">Dipilih: {paymentProof.name}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0A3D62] px-4 py-3 text-sm font-semibold text-white hover:bg-[#062940] disabled:opacity-50"
            >
              {submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran'}
            </button>
            <p className="text-center text-[11px] text-slate-500">
              Dengan mengirim formulir, Anda menyetujui data digunakan untuk proses seleksi SPMB SMP Laboratorium UM.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
