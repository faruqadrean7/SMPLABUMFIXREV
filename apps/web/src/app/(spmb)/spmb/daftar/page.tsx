'use client';

import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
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

interface OperationalHoursStatus {
  enabled?: boolean;
  is_open?: boolean;
  timezone?: string;
  current_time?: string;
  schedule_label?: string;
  message?: string;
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
  operational_hours_status?: OperationalHoursStatus;
}

const FALLBACK_PROGRAMS: ProgramOption[] = [
  { code: 'reguler', label: 'Reguler' },
  { code: 'icp', label: 'ICP (International Class Program)' },
  { code: 'tahfidz', label: 'Tahfiz' },
  { code: 'inklusi', label: 'Inklusi' },
];

function normalizeProgramParam(raw: string | null): string | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === 'reguler') return 'reguler';
  if (val === 'icp') return 'icp';
  if (val === 'tahfidz' || val === 'tahfiz') return 'tahfidz';
  if (val === 'inklusi') return 'inklusi';
  return null;
}

function formatDate(value?: string): string | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function PpdbInitialRegisterContent() {
  const searchParams = useSearchParams();
  const lockedProgram = useMemo(
    () => normalizeProgramParam(searchParams.get('program')),
    [searchParams]
  );

  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [nisn, setNisn] = useState('');
  const [originSchool, setOriginSchool] = useState('');
  const [programChoice, setProgramChoice] = useState(lockedProgram ?? 'reguler');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [motherName, setMotherName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

  const [programs, setPrograms] = useState<ProgramOption[]>(FALLBACK_PROGRAMS);
  const [schedule, setSchedule] = useState<ScheduleInfo | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResult | null>(null);

  useEffect(() => {
    if (lockedProgram) {
      setProgramChoice(lockedProgram);
    }
  }, [lockedProgram]);

  useEffect(() => {
    fetch('/api/v1/public/spmb/programs', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data) && json.data.length > 0) setPrograms(json.data);
      })
      .catch(() => undefined);

    fetch('/api/v1/public/spmb/schedule', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setSchedule(json?.data ?? null))
      .catch(() => undefined);
  }, []);

  const selectedProgram = programs.find((p) => p.code === programChoice) ?? FALLBACK_PROGRAMS[0];
  const operationalStatus = schedule?.operational_hours_status;
  const isOutsideOperationalHours = operationalStatus?.is_open === false;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (isOutsideOperationalHours) {
      setError(
        operationalStatus?.message ??
          'Pendaftaran SPMB online hanya dibuka pada jam operasional sekolah (Senin–Jumat 07.00–15.30 WIB, Sabtu 07.30–12.00 WIB).'
      );
      return;
    }

    if (!gender) {
      setError('Mohon pilih jenis kelamin calon murid.');
      return;
    }

    if (!motherName.trim()) {
      setError('Mohon isi nama ibu kandung calon murid.');
      return;
    }

    if (!paymentProof) {
      setError('Mohon unggah bukti pembayaran formulir pendaftaran.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('full_name', fullName.trim().toUpperCase());
      formData.append('gender', gender);
      if (birthDate) {
        formData.append('birth_date', birthDate);
      }
      formData.append('nisn', nisn.trim());
      formData.append('origin_school', originSchool.trim());
      formData.append('program_choice', programChoice);
      formData.append('whatsapp_number', whatsappNumber.trim());
      formData.append('mother_name', motherName.trim().toUpperCase());
      if (fatherName.trim()) {
        formData.append('father_name', fatherName.trim().toUpperCase());
      }
      if (guardianName.trim()) {
        formData.append('guardian_name', guardianName.trim().toUpperCase());
      }
      formData.append('payment_proof', paymentProof);

      const res = await fetch('/api/v1/public/spmb/initial-register', {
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
              <p className="mt-1 text-[11px] text-emerald-700">
                Simpan nomor ini — sekaligus dipakai sebagai nomor daftar ulang dan konfirmasi ke panitia.
              </p>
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
                  Akun dan kata sandi Dashboard Calon Murid dikirim melalui WhatsApp ke nomor orang tua yang Anda daftarkan.
                </li>
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">3</span>
                  Login ke dashboard untuk melihat jadwal ujian, wawancara, dan status seleksi.
                </li>
              </ol>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/spmb/masuk"
                className="rounded-lg bg-[#0A3D62] px-4 py-2 text-sm font-semibold text-white hover:bg-[#062940]"
              >
                Ke Halaman Masuk
              </Link>
              <Link href="/spmb" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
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
        <Link href="/spmb" className="text-xs font-semibold text-[#0A3D62] hover:underline">
          ← Kembali ke Portal SPMB
        </Link>
        <h1 className="mt-2 font-pub-heading text-2xl font-bold text-[#062940] sm:text-3xl">
          Formulir Pendaftaran Awal SPMB
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Isi data calon murid dan unggah bukti pembayaran formulir pendaftaran. Data yang Anda kirim langsung masuk ke
          dashboard panitia SPMB.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        {/* Panel informasi */}
        <aside className="space-y-4">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Tahap 1 — Akun Pendaftaran</h2>
            <ol className="mt-3 space-y-3 text-xs text-slate-700">
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">1</span>
                Lengkapi data calon murid dan unggah bukti pembayaran formulir.
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">2</span>
                Panitia memverifikasi data dan pembayaran.
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A3D62] text-[11px] font-bold text-white">3</span>
                Akun Dashboard Calon Murid dikirim melalui WhatsApp orang tua.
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
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Jam Operasional Pendaftaran</h2>
            <p className="mt-2 text-xs font-semibold text-slate-800">
              {operationalStatus?.schedule_label ?? 'Senin–Jumat 07.00–15.30 WIB, Sabtu 07.30–12.00 WIB, Minggu Tutup'}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              Pendaftaran hanya dapat dikirim pada jam layanan agar pengajuan dapat langsung diperiksa panitia tanpa penumpukan antrean.
            </p>
          </div>

          <div className="rounded-2xl border bg-slate-50 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Berkas yang diunggah</h2>
            <p className="mt-2 text-xs text-slate-600">
              Bukti pembayaran formulir pendaftaran (foto/scan struk transfer). Format JPG, PNG, atau PDF, maksimal 5 MB.
              Berkas lain dilengkapi pada tahap pengumpulan berkas dan daftar ulang.
            </p>
          </div>
        </aside>

        {/* Formulir */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          {isOutsideOperationalHours && (
            <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1">
              <p className="font-bold text-sm text-amber-900">Pendaftaran Online Sedang Tutup (Di Luar Jam Operasional)</p>
              <p className="leading-relaxed">
                {operationalStatus?.message ??
                  'Pendaftaran SPMB online hanya dibuka pada jam operasional pelayanan agar data dapat langsung diproses oleh panitia.'}
              </p>
              {operationalStatus?.current_time && (
                <p className="text-[11px] font-medium text-amber-800">
                  Waktu server saat ini: {operationalStatus.current_time} WIB • Jam layanan: {operationalStatus.schedule_label}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                <span>
                  Nama Lengkap <span className="text-rose-500">*</span>{' '}
                  <span className="text-xs font-semibold text-[#0A3D62]">(gunakan huruf KAPITAL)</span>
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#0A3D62] focus:outline-none"
                  placeholder="CONTOH: AHMAD FAUZI"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Jenis Kelamin <span className="text-rose-500">*</span>
                <select
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                >
                  <option value="">-- Pilih Jenis Kelamin --</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Tanggal Lahir <span className="text-xs font-normal text-slate-500">(Untuk cek hasil mandiri)</span>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                />
              </label>

              <div className="text-sm font-medium text-slate-700">
                <label className="block">
                  NISN (Nomor Induk Siswa Nasional) <span className="text-rose-500">*</span>
                  <input
                    type="text"
                    required
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0A3D62] focus:outline-none"
                    placeholder="Masukkan NISN"
                  />
                </label>
                <p className="mt-1 text-[11px] font-normal text-slate-500">
                  Belum tahu NISN?{' '}
                  <a
                    href="https://nisn.data.kemdikbud.go.id/index.php/Cindex/formcaribynama"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0A3D62] underline hover:text-[#C89332]"
                  >
                    Cari NISN di Kemendikbud &rarr;
                  </a>
                </p>
              </div>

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

              <div className="text-sm font-medium text-slate-700">
                <span>
                  Program yang Dipilih <span className="text-rose-500">*</span>
                </span>
                {lockedProgram ? (
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-[#C8DFEE] bg-[#F4F9FD] px-3 py-2">
                    <span className="text-sm font-bold text-[#062940]">
                      {selectedProgram?.label || lockedProgram}
                    </span>
                    <Link
                      href="/spmb#program-pendaftaran"
                      className="text-[11px] font-semibold text-[#0A3D62] hover:underline shrink-0"
                    >
                      Ubah program
                    </Link>
                  </div>
                ) : (
                  <select
                    value={programChoice}
                    onChange={(e) => setProgramChoice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  >
                    {programs.map((p) => {
                      const rombelInfo = p.rombel_count && p.rombel_count > 0 ? `${p.rombel_count} Rombel` : '';
                      const quotaInfo =
                        p.student_quota && p.student_quota > 0 && p.remaining_quota !== null && p.remaining_quota !== undefined
                          ? `Sisa ${p.remaining_quota}/${p.student_quota} murid`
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
                )}
                {selectedProgram && (selectedProgram.rombel_count || selectedProgram.student_quota) ? (
                  <span className="mt-1 block text-[11px] font-medium text-[#0A3D62]">
                    {selectedProgram.rombel_count && selectedProgram.rombel_count > 0 ? `${selectedProgram.rombel_count} Kelas Rombel` : ''}
                    {selectedProgram.rombel_count && selectedProgram.student_quota ? ' • ' : ''}
                    {selectedProgram.student_quota &&
                    selectedProgram.student_quota > 0 &&
                    selectedProgram.remaining_quota !== null &&
                    selectedProgram.remaining_quota !== undefined
                      ? selectedProgram.remaining_quota === 0
                        ? `Kuota program penuh (${selectedProgram.student_quota} murid)`
                        : `Tersisa ${selectedProgram.remaining_quota} dari ${selectedProgram.student_quota} kuota murid`
                      : ''}
                  </span>
                ) : null}
              </div>

              <label className="text-sm font-medium text-slate-700">
                Nomor HP / WhatsApp Ortu Aktif <span className="text-rose-500">*</span>
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Contoh: 081234567890"
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Akun dan kata sandi akan dikirim ke nomor WhatsApp orang tua ini.
                </span>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Nama Ibu Kandung <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#0A3D62] focus:outline-none"
                  placeholder="CONTOH: SITI AMINAH"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Nama Ayah Kandung <span className="text-xs font-normal text-slate-500">(Opsional)</span>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#0A3D62] focus:outline-none"
                  placeholder="CONTOH: BUDI SANTOSO"
                />
              </label>

              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Nama Wali <span className="text-xs font-normal text-slate-500">(Opsional — isi bila calon murid tinggal bersama wali)</span>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#0A3D62] focus:outline-none"
                  placeholder="Kosongkan bila bersama Ayah & Ibu"
                />
              </label>
            </div>

            <CopyableVaBox
              bankName={schedule?.payment_bank_name ?? 'Bank BNI'}
              vaNumber={schedule?.payment_va_number ?? '9888855521030001'}
              accountName={schedule?.payment_account_name ?? 'SMP LAB UM MALANG'}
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
              disabled={submitting || isOutsideOperationalHours}
              className="w-full rounded-lg bg-[#0A3D62] px-4 py-3 text-sm font-semibold text-white hover:bg-[#062940] disabled:opacity-50"
            >
              {submitting
                ? 'Mengirim Pendaftaran...'
                : isOutsideOperationalHours
                  ? 'Pendaftaran Ditutup di Luar Jam Operasional'
                  : 'Kirim Pendaftaran'}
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

export default function PpdbInitialRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8 text-sm text-slate-500">
          Memuat formulir pendaftaran SPMB...
        </div>
      }
    >
      <PpdbInitialRegisterContent />
    </Suspense>
  );
}
