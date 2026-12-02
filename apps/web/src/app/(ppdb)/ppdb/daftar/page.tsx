'use client';

import { FormEvent, useState } from 'react';

interface RegisterResult {
  id: string;
  registration_no: string;
  status: string;
}

export default function PpdbInitialRegisterPage() {
  const [fullName, setFullName] = useState('');
  const [nis, setNis] = useState('');
  const [originSchool, setOriginSchool] = useState('');
  const [programChoice, setProgramChoice] = useState('reguler');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResult | null>(null);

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
      <div className="mx-auto max-w-2xl p-6">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-emerald-900">Pendaftaran Awal Berhasil Dikirim</h1>
          <p className="mt-2 text-sm text-emerald-800">
            Nomor Pendaftaran Anda: <span className="font-mono font-bold">{result.registration_no}</span>
          </p>
          <p className="mt-2 text-sm text-emerald-800">
            Admin akan memeriksa kelengkapan data dan bukti pembayaran Anda. Akun dan kata sandi untuk login ke
            Dashboard Calon Siswa akan dikirimkan melalui WhatsApp.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <div className="rounded-xl border bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Pendaftaran Awal PPDB SMP LAB Malang</h1>
        <p className="mt-1 text-sm text-slate-600">
          Isi data calon siswa dan unggah bukti pembayaran formulir pendaftaran.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Nama Lengkap</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Contoh: Ahmad Fauzi"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">NIS (Nomor Induk Siswa)</label>
            <input
              type="text"
              required
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Masukkan NIS"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Asal Sekolah</label>
            <input
              type="text"
              required
              value={originSchool}
              onChange={(e) => setOriginSchool(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Contoh: SDN Percobaan 1 Malang"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Program yang Dipilih</label>
            <select
              value={programChoice}
              onChange={(e) => setProgramChoice(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="reguler">Reguler</option>
              <option value="tahfidz">Tahfidz</option>
              <option value="icp">ICP (International Class Program)</option>
              <option value="inklusi">Inklusi</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Nomor HP / WhatsApp</label>
            <input
              type="tel"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Contoh: 081234567890"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Upload Bukti Pembayaran Formulir (JPG/PNG/PDF, maks. 5MB)
            </label>
            <input
              type="file"
              required
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm text-slate-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran'}
          </button>
        </form>
      </div>
    </div>
  );
}
