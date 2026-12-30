'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PermissionGate } from '@/components/shared/permission-gate';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface ApplicantRow {
  id: string;
  full_name: string;
  registration_no: string;
  status: string;
  payment_status?: string | null;
  selection_status?: string | null;
  user_id?: string | null;
  created_at?: string | null;
}

const STAGES = [
  {
    key: 'wave_stages',
    step: '00',
    title: 'Klasifikasi Gelombang & Tahap',
    href: '/admin/spmb/tahapan',
    desc: 'Klasifikasikan pendaftar ke Gelombang & Tahap (Tahap 1, 2, 3), filter, dan ekspor Excel.',
    accent: 'border-sky-300 bg-sky-50 text-sky-900',
  },
  {
    key: 'payment',
    step: '01',
    title: 'Verifikasi Pembayaran',
    href: '/admin/spmb/pembayaran',
    desc: 'Periksa bukti pembayaran formulir, lalu terbitkan akun calon murid.',
    accent: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  {
    key: 'selection',
    step: '02',
    title: 'Seleksi Ujian & Wawancara',
    href: '/admin/spmb/seleksi',
    desc: 'Atur jadwal ujian/wawancara, masukkan nilai, tetapkan lulus atau tidak.',
    accent: 'border-blue-300 bg-blue-50 text-blue-900',
  },
  {
    key: 're_registration',
    step: '03',
    title: 'Verifikasi Daftar Ulang',
    href: '/admin/spmb/daftar-ulang',
    desc: 'Periksa data lengkap, berkas, dan bukti pembayaran daftar ulang.',
    accent: 'border-purple-300 bg-purple-50 text-purple-900',
  },
  {
    key: 'activation',
    step: '04',
    title: 'Aktivasi & Master Data',
    href: '/admin/spmb/aktivasi',
    desc: 'Aktifkan akun murid dan orang tua, kirim WhatsApp, masukkan ke master data.',
    accent: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  {
    key: 'uniform',
    step: '05',
    title: 'Seragam & Perlengkapan',
    href: '/admin/spmb/seragam',
    desc: 'Kelola item seragam, checklist seragam diterimakan ke orang tua, & rekap kekurangan.',
    accent: 'border-teal-300 bg-teal-50 text-teal-900',
  },
] as const;

export default function PpdbOverviewPage() {
  return (
    <PermissionGate permission={['ppdb.wave.manage', 'ppdb.applicant.read', 'ppdb.applicant.verify']}>
      <PpdbOverview />
    </PermissionGate>
  );
}

function PpdbOverview() {
  const [rows, setRows] = useState<ApplicantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uniformEnabled, setUniformEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/v1/public/ppdb/schedule', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) {
          setUniformEnabled(Boolean(json.data.uniform_enabled));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/v1/spmb/applications?limit=200');
        const json = await res.json();
        if (!res.ok) throw new Error(json.message ?? 'Gagal memuat data pendaftar.');
        const data = Array.isArray(json.data) ? json.data : (json.data?.data ?? []);
        if (active) setRows(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat data pendaftar.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const payment = rows.filter((r) => r.payment_status !== 'verified' && !r.user_id).length;
    const selection = rows.filter(
      (r) =>
        Boolean(r.user_id) &&
        !['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled', 'rejected'].includes(r.status)
    ).length;
    const reReg = rows.filter(
      (r) => Boolean(r.user_id) && ['selected', 're_registration_submitted', 'revision'].includes(r.status)
    ).length;
    const activation = rows.filter((r) => r.status === 'accepted_final').length;
    const enrolled = rows.filter((r) => r.status === 'enrolled').length;
    const uniform = rows.filter((r) => ['accepted', 'accepted_final', 're_registered', 'enrolled', 're_registration_submitted'].includes(r.status)).length;
    const waveStages = rows.length;
    return { wave_stages: waveStages, payment, selection, re_registration: reReg, activation, uniform, enrolled, total: rows.length };
  }, [rows]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sistem Penerimaan Murid Baru (SPMB) 2027/2028</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Alur admin 4 tahap (selaras 6 tahap publik): verifikasi pembayaran &amp; akun pendaftaran → seleksi tes akademik
            &amp; wawancara → verifikasi pengumpulan berkas &amp; daftar ulang → aktivasi master data &amp; pengambilan
            seragam. Nomor pendaftaran berurutan (<span className="font-mono">3599-27-01-001</span>) sekaligus sebagai nomor daftar ulang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/spmb/jadwal"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Atur Jadwal, Kuota &amp; Program
          </Link>
          <Link
            href="/spmb"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Buka Portal SPMB Publik
          </Link>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 sm:grid-cols-2">
        <div>
          <span className="font-bold text-slate-900 block">Jadwal Gelombang T.A. 2027/2028</span>
          <span>Gelombang 1 (Januari – Februari 2027) • Gelombang 2 (Maret 2027 – kuota terpenuhi)</span>
        </div>
        <div>
          <span className="font-bold text-slate-900 block">Target Pagu: 256 Murid (8 Rombel)</span>
          <span>Reguler 4 kelas (128) • ICP 2 kelas (64) • Tahfiz 2 kelas (64) • Inklusi 4 murid</span>
        </div>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.filter((stage) => uniformEnabled || stage.key !== 'uniform').map((stage) => (
          <Link
            key={stage.key}
            href={stage.href}
            className={`group rounded-xl border p-5 transition hover:shadow-md ${stage.accent}`}
          >
            <div className="flex items-start justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">Tahap {stage.step}</span>
              <span className="text-2xl font-bold">{loading ? '...' : counts[stage.key]}</span>
            </div>
            <p className="mt-2 text-sm font-bold">{stage.title}</p>
            <p className="mt-1 text-[11px] leading-relaxed opacity-80">{stage.desc}</p>
            <p className="mt-3 text-[11px] font-semibold underline-offset-2 group-hover:underline">Buka menu →</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pendaftar</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{loading ? '...' : counts.total}</p>
          <p className="mt-1 text-[11px] text-slate-500">Termasuk yang belum diverifikasi pembayarannya</p>
        </div>
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Siap Masuk Master Data</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{loading ? '...' : counts.activation}</p>
          <p className="mt-1 text-[11px] text-slate-500">Sudah lulus &amp; daftar ulang terverifikasi, menunggu aktivasi</p>
        </div>
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Resmi Jadi Peserta Didik</p>
          <p className="mt-1 text-2xl font-bold text-indigo-700">{loading ? '...' : counts.enrolled}</p>
          <p className="mt-1 text-[11px] text-slate-500">Akun murid &amp; orang tua aktif, data tersimpan di master data</p>
        </div>
      </div>

      <div className="rounded-xl border bg-slate-50 p-5">
        <h2 className="text-sm font-bold text-slate-900">Urutan kerja panitia</h2>
        <ol className="mt-3 grid gap-3 text-xs text-slate-700 sm:grid-cols-2 lg:grid-cols-4">
          <li className="rounded-lg bg-white p-3">
            <span className="font-bold text-slate-900">1.</span> Buka menu <em>Verifikasi Pembayaran</em>, periksa bukti
            bayar formulir. Setelah valid, akun calon murid terbit dan bisa dikirim via WhatsApp.
          </li>
          <li className="rounded-lg bg-white p-3">
            <span className="font-bold text-slate-900">2.</span> Di menu <em>Seleksi</em>, atur jadwal ujian dan
            wawancara, isi nilai, lalu tetapkan lulus/tidak lulus.
          </li>
          <li className="rounded-lg bg-white p-3">
            <span className="font-bold text-slate-900">3.</span> Calon murid yang lulus melengkapi data dan membayar
            daftar ulang; verifikasi di menu <em>Daftar Ulang</em>.
          </li>
          <li className="rounded-lg bg-white p-3">
            <span className="font-bold text-slate-900">4.</span> Terakhir, menu <em>Aktivasi</em> membuat akun murid dan
            orang tua serta memasukkan data ke master data sekolah.
          </li>
        </ol>
      </div>
    </div>
  );
}
