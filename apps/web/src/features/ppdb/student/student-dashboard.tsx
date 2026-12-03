'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/features/ppdb/api-fetch';
import { CopyableVaBox } from '@/features/ppdb/public/copyable-va-box';
import { AddressPreviewMap } from './address-preview-map';

interface ParentFormRow {
  parent_type: 'ayah' | 'ibu' | 'wali';
  name: string;
  nik: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  education: string;
  occupation: string;
  income_range: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  ktp_address: string;
  ktp_latitude: string;
  ktp_longitude: string;
  domicile_same_as_ktp: boolean;
  domicile_same_as_father?: boolean;
  address: string;
  latitude: string;
  longitude: string;
  work_address: string;
  is_alive: boolean;
  is_primary_contact: boolean;
}

interface DocumentRow {
  id: string;
  document_type: string;
  status: string;
  reject_reason?: string | null;
  original_name?: string | null;
}

interface SelectionDashboardData {
  id: string;
  registration_no: string;
  full_name: string;
  nis: string | null;
  origin_school: string | null;
  program_choice: string | null;
  program_label?: string | null;
  whatsapp_number?: string | null;
  status: string;
  payment_status?: string | null;
  payment_reject_reason?: string | null;
  selection_status: 'pending' | 'scheduled' | 'passed' | 'failed';
  exam_schedule_at: string | null;
  exam_location: string | null;
  interview_schedule_at: string | null;
  interview_location: string | null;
  exam_score?: number | null;
  interview_score?: number | null;
  program_test_score?: number | null;
  final_selection_score?: number | null;
  scored_at?: string | null;
  selection_notes: string | null;
  can_re_register: boolean;
  schedule?: {
    academic_year?: string;
    registration_start?: string;
    registration_end?: string;
    exam_date?: string;
    exam_time?: string;
    exam_location?: string;
    interview_date?: string;
    interview_time?: string;
    interview_location?: string;
    announcement_date?: string;
    re_registration_start?: string;
    re_registration_end?: string;
    payment_bank_name?: string;
    payment_va_number?: string;
    payment_account_name?: string;
    registration_fee_note?: string;
    notes?: string;
    is_published?: boolean;
  } | null;
  step_data?: {
    personal?: Record<string, string | number | boolean | null | undefined>;
    origin_school?: Record<string, string | number | null | undefined>;
    grades?: Record<string, string | number | null | undefined>;
  };
  parents?: Array<Partial<ParentFormRow>>;
  documents?: DocumentRow[];
  re_registration?: {
    id: string;
    status: string;
    confirmed_at?: string | null;
    payment_status?: string | null;
    payment_amount?: number | string | null;
    has_payment_proof?: boolean;
    payment_reject_reason?: string | null;
    notes?: string | null;
  } | null;
  student?: {
    id: string;
    nis: string;
    nisn: string;
    program_type: string;
    status: string;
  } | null;
}

const SELECTION_BADGE: Record<string, { label: string; color: string }> = {
  pending: { label: 'Menunggu Jadwal Seleksi', color: 'bg-amber-100 text-amber-800' },
  scheduled: { label: 'Terjadwal Ujian & Wawancara', color: 'bg-blue-100 text-blue-800' },
  passed: { label: 'Lulus Seleksi — Siap Daftar Ulang', color: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Tidak Lulus Seleksi', color: 'bg-rose-100 text-rose-800' },
};

const DOC_TYPES = [
  { code: 'KK', label: 'Kartu Keluarga (KK)' },
  { code: 'AKTA', label: 'Akta Kelahiran' },
  { code: 'IJAZAH_SKL', label: 'Ijazah / SKL SD' },
  { code: 'PAS_FOTO', label: 'Pas Foto Siswa' },
  { code: 'RAPOR', label: 'Scan Rapor SD' },
  { code: 'KTP_AYAH', label: 'Scan / Foto KTP Ayah' },
  { code: 'KTP_IBU', label: 'Scan / Foto KTP Ibu' },
  { code: 'KTP_WALI', label: 'Scan / Foto KTP Wali (Opsional)' },
];

const emptyParent = (type: 'ayah' | 'ibu' | 'wali', primary = false): ParentFormRow => ({
  parent_type: type,
  name: '',
  nik: '',
  gender: type === 'ibu' ? 'P' : 'L',
  birth_place: '',
  birth_date: '',
  education: 'SMA',
  occupation: '',
  income_range: '',
  phone: '',
  whatsapp_number: '',
  email: '',
  ktp_address: '',
  ktp_latitude: '',
  ktp_longitude: '',
  domicile_same_as_ktp: true,
  domicile_same_as_father: false,
  address: '',
  latitude: '',
  longitude: '',
  work_address: '',
  is_alive: true,
  is_primary_contact: primary,
});

function formatDateOnly(value?: string | null): string {
  if (!value) return 'Belum ditetapkan';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Belum dijadwalkan';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' });
}

export default function StudentPpdbDashboard() {
  const [data, setData] = useState<SelectionDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form Tahap 3 (5 kategori + pembayaran daftar ulang)
  const [activeTab, setActiveTab] = useState<'personal' | 'parents' | 'school' | 'grades' | 'docs'>('personal');
  const [personal, setPersonal] = useState<Record<string, string>>({
    full_name: '',
    nik: '',
    kk_number: '',
    nisn: '',
    gender: 'L',
    birth_place: '',
    birth_date: '',
    religion: 'Islam',
    whatsapp_number: '',
    email: '',
    child_order: '1',
    siblings_count: '1',
    living_with: 'Orang Tua',
    address: '',
    rt_rw: '',
    village: '',
    district: '',
    city: 'Kota Malang',
    province: 'Jawa Timur',
    postal_code: '',
    latitude: '',
    longitude: '',
    domicile_same_as_ktp: 'false',
    ktp_address: '',
    ktp_rt_rw: '',
    ktp_village: '',
    ktp_district: '',
    ktp_city: 'Kota Malang',
    ktp_province: 'Jawa Timur',
    ktp_postal_code: '',
    ktp_latitude: '',
    ktp_longitude: '',
  });
  const [parents, setParents] = useState<ParentFormRow[]>([
    emptyParent('ayah', true),
    emptyParent('ibu', false),
  ]);
  const [originSchool, setOriginSchool] = useState<Record<string, string>>({
    school_name: '',
    npsn: '',
    school_address: '',
    graduation_year: String(new Date().getFullYear()),
    ijazah_number: '',
    skhun_number: '',
  });
  const [grades, setGrades] = useState<Record<string, string>>({
    matematika: '',
    bahasa_indonesia: '',
    ipa: '',
    bahasa_inggris: '',
    rata_rata: '',
  });
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/ppdb/student/selection-dashboard', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat data dashboard calon siswa. Pastikan Anda sudah login.');
      const json = await res.json();
      const d: SelectionDashboardData = json.data;
      setData(d);

      const sp = d.step_data?.personal ?? {};
      setPersonal((prev) => ({
        ...prev,
        full_name: String(sp.full_name ?? d.full_name ?? ''),
        nik: String(sp.nik ?? ''),
        kk_number: String(sp.kk_number ?? ''),
        nisn: String(sp.nisn ?? d.nis ?? ''),
        gender: String(sp.gender ?? 'L'),
        birth_place: String(sp.birth_place ?? ''),
        birth_date: String(sp.birth_date ?? ''),
        religion: String(sp.religion ?? 'Islam'),
        whatsapp_number: String(sp.whatsapp_number ?? d.whatsapp_number ?? ''),
        email: String(sp.email ?? ''),
        child_order: String(sp.child_order ?? '1'),
        siblings_count: String(sp.siblings_count ?? '1'),
        living_with: String(sp.living_with ?? 'Orang Tua'),
        address: String(sp.address ?? ''),
        rt_rw: String(sp.rt_rw ?? ''),
        village: String(sp.village ?? ''),
        district: String(sp.district ?? ''),
        city: String(sp.city ?? 'Kota Malang'),
        province: String(sp.province ?? 'Jawa Timur'),
        postal_code: String(sp.postal_code ?? ''),
        latitude: String(sp.latitude ?? ''),
        longitude: String(sp.longitude ?? ''),
        domicile_same_as_ktp: sp.domicile_same_as_ktp === true || sp.domicile_same_as_ktp === 'true' ? 'true' : 'false',
        ktp_address: String(sp.ktp_address ?? ''),
        ktp_rt_rw: String(sp.ktp_rt_rw ?? ''),
        ktp_village: String(sp.ktp_village ?? ''),
        ktp_district: String(sp.ktp_district ?? ''),
        ktp_city: String(sp.ktp_city ?? 'Kota Malang'),
        ktp_province: String(sp.ktp_province ?? 'Jawa Timur'),
        ktp_postal_code: String(sp.ktp_postal_code ?? ''),
        ktp_latitude: String(sp.ktp_latitude ?? ''),
        ktp_longitude: String(sp.ktp_longitude ?? ''),
      }));

      if (d.parents && d.parents.length > 0) {
        setParents(
          d.parents.map((p, idx) => ({
            ...emptyParent((p.parent_type as 'ayah' | 'ibu' | 'wali') ?? 'ayah', idx === 0),
            ...p,
            name: String(p.name ?? ''),
            nik: String(p.nik ?? ''),
            birth_place: String(p.birth_place ?? ''),
            birth_date: String(p.birth_date ?? ''),
            education: String(p.education ?? 'SMA'),
            occupation: String(p.occupation ?? ''),
            income_range: String(p.income_range ?? ''),
            phone: String(p.phone ?? ''),
            whatsapp_number: String(p.whatsapp_number ?? ''),
            email: String(p.email ?? ''),
            ktp_address: String(p.ktp_address ?? ''),
            ktp_latitude: String(p.ktp_latitude ?? ''),
            ktp_longitude: String(p.ktp_longitude ?? ''),
            domicile_same_as_ktp: Boolean(p.domicile_same_as_ktp),
            domicile_same_as_father: Boolean(p.domicile_same_as_father),
            address: String(p.address ?? ''),
            latitude: String(p.latitude ?? ''),
            longitude: String(p.longitude ?? ''),
            work_address: String(p.work_address ?? ''),
            is_alive: p.is_alive ?? true,
            is_primary_contact: Boolean(p.is_primary_contact),
          }))
        );
      }

      const ss = d.step_data?.origin_school ?? {};
      setOriginSchool((prev) => ({
        ...prev,
        school_name: String(ss.school_name ?? d.origin_school ?? ''),
        npsn: String(ss.npsn ?? ''),
        school_address: String(ss.school_address ?? ''),
        graduation_year: String(ss.graduation_year ?? new Date().getFullYear()),
        ijazah_number: String(ss.ijazah_number ?? ''),
        skhun_number: String(ss.skhun_number ?? ''),
      }));

      const sg = d.step_data?.grades ?? {};
      setGrades((prev) => ({
        ...prev,
        matematika: String(sg.matematika ?? ''),
        bahasa_indonesia: String(sg.bahasa_indonesia ?? ''),
        ipa: String(sg.ipa ?? ''),
        bahasa_inggris: String(sg.bahasa_inggris ?? ''),
        rata_rata: String(sg.rata_rata ?? ''),
      }));

      if (d.re_registration?.payment_amount) {
        setPaymentAmount(String(d.re_registration.payment_amount));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function updateParent(index: number, patch: Partial<ParentFormRow>) {
    setParents((prev) => {
      const updated = prev.map((row, idx) => {
        if (patch.is_primary_contact) {
          return idx === index ? { ...row, ...patch, is_primary_contact: true } : { ...row, is_primary_contact: false };
        }
        return idx === index ? { ...row, ...patch } : row;
      });

      // Jika data Ayah berubah, sinkronkan alamat domisili ke Ibu/Wali yang mencentang "Sama dengan alamat domisili Ayah"
      const father = updated.find((r) => r.parent_type === 'ayah');
      if (father) {
        const fatherAddr = father.domicile_same_as_ktp ? father.ktp_address : father.address;
        const fatherLat = father.domicile_same_as_ktp ? father.ktp_latitude : father.latitude;
        const fatherLng = father.domicile_same_as_ktp ? father.ktp_longitude : father.longitude;
        return updated.map((row) =>
          row.parent_type !== 'ayah' && row.domicile_same_as_father
            ? {
                ...row,
                domicile_same_as_ktp: false,
                address: fatherAddr,
                latitude: fatherLat,
                longitude: fatherLng,
              }
            : row
        );
      }

      return updated;
    });
  }

  async function handleUploadDocument(docType: string, file: File) {
    if (!data) return;
    setUploadingDoc(docType);
    setError(null);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('document_type', docType);
      fd.append('file', file);
      const res = await apiFetch(`/api/v1/ppdb/applications/${data.id}/documents`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal mengunggah berkas.');
      setFeedback(`Berkas ${docType} berhasil diunggah.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploadingDoc(null);
    }
  }

  async function handleSubmitReRegistration(e: FormEvent, isDraft: boolean) {
    e.preventDefault();
    if (!data) return;
    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append('is_draft', isDraft ? '1' : '0');
      if (paymentAmount) fd.append('payment_amount', paymentAmount);
      if (paymentProof) fd.append('payment_proof', paymentProof);

      fd.append(
        'personal',
        JSON.stringify({
          ...personal,
          domicile_same_as_ktp: personal.domicile_same_as_ktp === 'true',
          child_order: personal.child_order ? Number(personal.child_order) : null,
          siblings_count: personal.siblings_count ? Number(personal.siblings_count) : null,
        })
      );
      fd.append(
        'parents',
        JSON.stringify(parents.filter((p) => p.name.trim() !== ''))
      );
      fd.append(
        'origin_school',
        JSON.stringify({
          ...originSchool,
          graduation_year: originSchool.graduation_year ? Number(originSchool.graduation_year) : null,
        })
      );
      fd.append('grades', JSON.stringify(grades));

      const res = await apiFetch(`/api/v1/ppdb/applications/${data.id}/re-registration-data`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan data daftar ulang.');
      setFeedback(json.message ?? 'Data daftar ulang berhasil disimpan.');
      setPaymentProof(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">
          Memuat Dashboard Calon Siswa SPMB...
        </div>
      </div>
    );
  }

  if (error && !data) {
    const noApplicant = error.toLowerCase().includes('tidak ditemukan');
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          <p className="font-semibold">{noApplicant ? 'Belum ada data pendaftaran pada akun ini' : 'Dashboard gagal dimuat'}</p>
          <p className="mt-1">{error}</p>
          {noApplicant && (
            <div className="mt-3 space-y-2 text-rose-800">
              <p>
                Akun Dashboard Calon Siswa hanya diterbitkan panitia setelah formulir pendaftaran awal dan bukti
                pembayaran formulir diverifikasi. Jika Anda belum mendaftar, silakan isi formulir pendaftaran awal
                terlebih dahulu.
              </p>
              <Link
                href="/ppdb/daftar"
                className="inline-flex rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Isi Formulir Pendaftaran Awal
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const badge = SELECTION_BADGE[data.selection_status] ?? SELECTION_BADGE.pending;
  const isEnrolled = data.status === 'enrolled';
  const isAcceptedFinal = data.status === 'accepted_final';

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      {/* Header Status Calon Siswa */}
      <div className="rounded-xl border bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Dashboard Calon Siswa SPMB • {data.registration_no}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{data.full_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              Program: <span className="font-semibold">{data.program_label ?? data.program_choice ?? '-'}</span> • Asal Sekolah:{' '}
              <span className="font-semibold">{data.origin_school ?? '-'}</span>
            </p>
          </div>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badge.color}`}>
            {isEnrolled ? 'Resmi Peserta Didik SMP LAB Malang' : isAcceptedFinal ? 'Diterima Resmi — Menunggu Aktivasi Akun' : badge.label}
          </span>
        </div>
      </div>

      {/* Alur 4 Tahap: posisi calon siswa saat ini */}
      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-4">
          {(() => {
            const steps = [
              { label: '1. Bayar Formulir', done: data.payment_status === 'verified', active: data.payment_status !== 'verified' },
              {
                label: '2. Ujian & Wawancara',
                done: data.selection_status === 'passed' || data.selection_status === 'failed',
                active: data.payment_status === 'verified' && ['pending', 'scheduled'].includes(data.selection_status),
              },
              {
                label: '3. Daftar Ulang',
                done: data.status === 'accepted_final' || data.status === 'enrolled',
                active: data.selection_status === 'passed' && data.status !== 'accepted_final' && data.status !== 'enrolled',
              },
              { label: '4. Aktivasi Akun', done: data.status === 'enrolled', active: data.status === 'accepted_final' },
            ];
            return steps.map((step) => (
              <div
                key={step.label}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  step.done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : step.active
                      ? 'border-blue-300 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {step.label}
                <span className="ml-1 font-normal">
                  {step.done ? '✓' : step.active ? '(proses)' : ''}
                </span>
              </div>
            ));
          })()}
        </div>
      </div>

      {/* Jadwal resmi SPMB dari panitia */}
      {data.schedule?.is_published && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-blue-900">
              Jadwal Resmi SPMB {data.schedule.academic_year ? `Tahun Ajaran ${data.schedule.academic_year}` : ''}
            </h2>
            <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Pemberitahuan Panitia
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-white p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Pendaftaran</p>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {formatDateOnly(data.schedule.registration_start)} — {formatDateOnly(data.schedule.registration_end)}
              </p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Ujian Seleksi</p>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {formatDateOnly(data.schedule.exam_date)}
                {data.schedule.exam_time ? ` • ${data.schedule.exam_time} WIB` : ''}
              </p>
              {data.schedule.exam_location && (
                <p className="text-[11px] text-slate-500">{data.schedule.exam_location}</p>
              )}
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Wawancara</p>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {formatDateOnly(data.schedule.interview_date)}
                {data.schedule.interview_time ? ` • ${data.schedule.interview_time} WIB` : ''}
              </p>
              {data.schedule.interview_location && (
                <p className="text-[11px] text-slate-500">{data.schedule.interview_location}</p>
              )}
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Pengumuman Hasil</p>
              <p className="mt-1 text-xs font-medium text-slate-800">{formatDateOnly(data.schedule.announcement_date)}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Daftar Ulang</p>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {formatDateOnly(data.schedule.re_registration_start)} — {formatDateOnly(data.schedule.re_registration_end)}
              </p>
            </div>
            {data.schedule.registration_fee_note && (
              <div className="rounded-lg bg-amber-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-amber-700">Biaya Formulir</p>
                <p className="mt-1 text-xs font-medium text-amber-900">{data.schedule.registration_fee_note}</p>
              </div>
            )}
          </div>
          {data.schedule.notes && (
            <p className="mt-3 rounded-lg bg-white/70 p-3 text-[11px] text-blue-900">{data.schedule.notes}</p>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>
      )}

      {/* Tahap 4: Resmi Diterima & Aktif */}
      {isEnrolled && data.student && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-emerald-900">
            Selamat! Anda Resmi Diterima Sebagai Peserta Didik SMP LAB Malang
          </h2>
          <p className="mt-1 text-sm text-emerald-800">
            NIS Resmi: <span className="font-mono font-bold">{data.student.nis}</span> • Program:{' '}
            <span className="font-semibold uppercase">{data.student.program_type}</span>
          </p>
          <p className="mt-2 text-xs text-emerald-700">
            Informasi akun resmi Siswa &amp; akun Portal Orang Tua utama telah dikirimkan melalui WhatsApp.
          </p>
          <div className="mt-4">
            <Link
              href="/portal/siswa"
              className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Masuk ke Portal Siswa
            </Link>
          </div>
        </div>
      )}

      {/* Tahap 2: Jadwal Ujian & Wawancara */}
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
        <div className="rounded-xl border bg-slate-50 p-4 text-sm text-slate-700">
          <span className="font-semibold">Catatan Panitia Seleksi:</span> {data.selection_notes}
        </div>
      )}

      {/* Hasil Nilai Ujian & Wawancara dari Admin */}
      {(data.exam_score !== null && data.exam_score !== undefined) ||
      (data.interview_score !== null && data.interview_score !== undefined) ||
      (data.final_selection_score !== null && data.final_selection_score !== undefined) ? (
        <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Hasil Penilaian Seleksi</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Nilai Ujian</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {data.exam_score !== null && data.exam_score !== undefined ? Number(data.exam_score).toFixed(1) : '-'}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Nilai Wawancara</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {data.interview_score !== null && data.interview_score !== undefined ? Number(data.interview_score).toFixed(1) : '-'}
              </p>
            </div>
            {data.program_test_score !== null && data.program_test_score !== undefined && (
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Nilai Tes Program</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {Number(data.program_test_score).toFixed(1)}
                </p>
              </div>
            )}
            <div className="rounded-lg bg-blue-50 p-3 border border-blue-200">
              <p className="text-xs font-semibold text-blue-800">Nilai Akhir Seleksi</p>
              <p className="mt-1 text-xl font-bold text-blue-950">
                {data.final_selection_score !== null && data.final_selection_score !== undefined
                  ? Number(data.final_selection_score).toFixed(1)
                  : '-'}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tahap 3: Form Daftar Ulang & Pengisian Data Lengkap (hanya terbuka bila lulus seleksi) */}
      {data.can_re_register && !isEnrolled && (
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <div className="border-b pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Tahap 3: Daftar Ulang &amp; Pengisian Data Lengkap
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Lengkapi seluruh 5 kategori data di bawah ini dan unggah bukti pembayaran daftar ulang agar data Anda dan orang tua masuk ke database sekolah.
            </p>
            {data.status === 'revision' && data.re_registration?.notes && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Perlu Revisi dari Admin:</strong> {data.re_registration.notes}
              </div>
            )}
          </div>

          {/* Navigasi 5 Kategori */}
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              { id: 'personal', label: '1. Data Diri Siswa' },
              { id: 'parents', label: '2. Data Orang Tua' },
              { id: 'school', label: '3. Asal Sekolah' },
              { id: 'grades', label: '4. Data Nilai' },
              { id: 'docs', label: '5. Berkas & Bayar Daftar Ulang' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => handleSubmitReRegistration(e, false)} className="mt-5 space-y-5">
            {activeTab === 'personal' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                  <input value={personal.full_name} onChange={(e) => setPersonal({ ...personal, full_name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NIK Siswa (16 Digit)</label>
                  <input value={personal.nik} onChange={(e) => setPersonal({ ...personal, nik: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nomor Kartu Keluarga (KK)</label>
                  <input value={personal.kk_number} onChange={(e) => setPersonal({ ...personal, kk_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NISN</label>
                  <input value={personal.nisn} onChange={(e) => setPersonal({ ...personal, nisn: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jenis Kelamin</label>
                  <select value={personal.gender} onChange={(e) => setPersonal({ ...personal, gender: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Agama</label>
                  <input value={personal.religion} onChange={(e) => setPersonal({ ...personal, religion: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tempat Lahir</label>
                  <input value={personal.birth_place} onChange={(e) => setPersonal({ ...personal, birth_place: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tanggal Lahir</label>
                  <input type="date" value={personal.birth_date} onChange={(e) => setPersonal({ ...personal, birth_date: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nomor WhatsApp Siswa</label>
                  <input value={personal.whatsapp_number} onChange={(e) => setPersonal({ ...personal, whatsapp_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email Siswa</label>
                  <input type="email" value={personal.email} onChange={(e) => setPersonal({ ...personal, email: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Alamat Sesuai KTP / Kartu Keluarga (KK)
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700">Alamat Lengkap (Sesuai KTP/KK)</label>
                      <textarea
                        rows={2}
                        value={personal.ktp_address}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_address: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { address: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">RT / RW (KTP/KK)</label>
                      <input
                        placeholder="001 / 002"
                        value={personal.ktp_rt_rw}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_rt_rw: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { rt_rw: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kode Pos (KTP/KK)</label>
                      <input
                        value={personal.ktp_postal_code}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_postal_code: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { postal_code: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kelurahan / Desa (KTP/KK)</label>
                      <input
                        value={personal.ktp_village}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_village: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { village: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kecamatan (KTP/KK)</label>
                      <input
                        value={personal.ktp_district}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_district: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { district: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten (KTP/KK)</label>
                      <input
                        value={personal.ktp_city}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_city: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { city: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Provinsi (KTP/KK)</label>
                      <input
                        value={personal.ktp_province}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_province: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { province: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <AddressPreviewMap
                      title="Peta Cross-Check Alamat Sesuai KTP / KK"
                      address={personal.ktp_address}
                      village={personal.ktp_village}
                      district={personal.ktp_district}
                      city={personal.ktp_city}
                      province={personal.ktp_province}
                      latitude={personal.ktp_latitude}
                      longitude={personal.ktp_longitude}
                      onCoordinatesChange={(lat, lng) =>
                        setPersonal((prev) => ({
                          ...prev,
                          ktp_latitude: lat,
                          ktp_longitude: lng,
                          ...(prev.domicile_same_as_ktp === 'true' ? { latitude: lat, longitude: lng } : {}),
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      Alamat Domisili (Tempat Tinggal Saat Ini)
                    </h4>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={personal.domicile_same_as_ktp === 'true'}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPersonal((prev) => ({
                            ...prev,
                            domicile_same_as_ktp: checked ? 'true' : 'false',
                            ...(checked
                              ? {
                                  address: prev.ktp_address,
                                  rt_rw: prev.ktp_rt_rw,
                                  village: prev.ktp_village,
                                  district: prev.ktp_district,
                                  city: prev.ktp_city,
                                  province: prev.ktp_province,
                                  postal_code: prev.ktp_postal_code,
                                  latitude: prev.ktp_latitude,
                                  longitude: prev.ktp_longitude,
                                }
                              : {}),
                          }));
                        }}
                      />
                      Alamat domisili sama dengan alamat KTP / KK
                    </label>
                  </div>

                  {personal.domicile_same_as_ktp === 'true' ? (
                    <p className="text-xs text-slate-600">
                      Alamat domisili menggunakan alamat &amp; titik koordinat sesuai KTP/KK di atas. Hilangkan centang bila tempat tinggal saat ini berbeda.
                    </p>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-slate-700">Alamat Lengkap Domisili</label>
                        <textarea rows={2} value={personal.address} onChange={(e) => setPersonal({ ...personal, address: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">RT / RW Domisili</label>
                        <input placeholder="001 / 002" value={personal.rt_rw} onChange={(e) => setPersonal({ ...personal, rt_rw: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kode Pos Domisili</label>
                        <input value={personal.postal_code} onChange={(e) => setPersonal({ ...personal, postal_code: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kelurahan / Desa Domisili</label>
                        <input value={personal.village} onChange={(e) => setPersonal({ ...personal, village: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kecamatan Domisili</label>
                        <input value={personal.district} onChange={(e) => setPersonal({ ...personal, district: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten Domisili</label>
                        <input value={personal.city} onChange={(e) => setPersonal({ ...personal, city: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Provinsi Domisili</label>
                        <input value={personal.province} onChange={(e) => setPersonal({ ...personal, province: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <AddressPreviewMap
                        title="Peta Cross-Check Alamat Domisili"
                        address={personal.address}
                        village={personal.village}
                        district={personal.district}
                        city={personal.city}
                        province={personal.province}
                        latitude={personal.latitude}
                        longitude={personal.longitude}
                        onCoordinatesChange={(lat, lng) =>
                          setPersonal((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'parents' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600">
                  Seluruh data Ayah, Ibu, dan Wali akan disimpan lengkap ke database sekolah. Lengkapi biodata, alamat KTP &amp; domisili (dengan cross-check peta), serta unggah scan/foto KTP masing-masing. Pilih satu sebagai <strong>Kontak Utama</strong> untuk menerima <strong>1 akun Portal Orang Tua</strong>.
                </p>
                {parents.map((p, idx) => {
                  const ktpDocCode = `KTP_${p.parent_type.toUpperCase()}`;
                  const existingKtp = data.documents?.find((d) => d.document_type.toUpperCase() === ktpDocCode);
                  const studentKtpFull = [personal.ktp_address, personal.ktp_village, personal.ktp_district, personal.ktp_city, personal.ktp_province]
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join(', ');
                  const studentDomicileFull = [personal.address, personal.village, personal.district, personal.city, personal.province]
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold uppercase text-slate-800">
                            Data {p.parent_type}
                          </span>
                          <select
                            value={p.is_alive ? 'alive' : 'deceased'}
                            onChange={(e) => updateParent(idx, { is_alive: e.target.value === 'alive' })}
                            className="rounded-md border bg-white px-2 py-1 text-xs font-medium text-slate-700"
                          >
                            <option value="alive">Masih Hidup</option>
                            <option value="deceased">Almarhum / Almarhumah</option>
                          </select>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 cursor-pointer">
                          <input
                            type="radio"
                            name="primary_parent"
                            checked={p.is_primary_contact}
                            onChange={() => updateParent(idx, { is_primary_contact: true })}
                          />
                          Akun Portal Orang Tua Utama (WA)
                        </label>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                          <input placeholder="Nama sesuai KTP" value={p.name} onChange={(e) => updateParent(idx, { name: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">NIK (16 Digit)</label>
                          <input placeholder="16 digit NIK sesuai KTP" value={p.nik} onChange={(e) => updateParent(idx, { nik: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Jenis Kelamin</label>
                          <select value={p.gender} onChange={(e) => updateParent(idx, { gender: e.target.value as 'L' | 'P' })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                            <option value="L">Laki-laki</option>
                            <option value="P">Perempuan</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tempat Lahir</label>
                          <input placeholder="Kota/Kabupaten lahir" value={p.birth_place} onChange={(e) => updateParent(idx, { birth_place: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tanggal Lahir</label>
                          <input type="date" value={p.birth_date} onChange={(e) => updateParent(idx, { birth_date: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">No. HP / WhatsApp</label>
                          <input placeholder="08xxxxxxxxxx" value={p.whatsapp_number} onChange={(e) => updateParent(idx, { whatsapp_number: e.target.value, phone: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Email</label>
                          <input placeholder="email@contoh.com" type="email" value={p.email} onChange={(e) => updateParent(idx, { email: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Pendidikan Terakhir</label>
                          <select value={p.education} onChange={(e) => updateParent(idx, { education: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                            <option value="SD">SD / Sederajat</option>
                            <option value="SMP">SMP / Sederajat</option>
                            <option value="SMA">SMA / SMK / Sederajat</option>
                            <option value="D1">D1</option>
                            <option value="D2">D2</option>
                            <option value="D3">D3</option>
                            <option value="S1">S1 / D4</option>
                            <option value="S2">S2</option>
                            <option value="S3">S3</option>
                            <option value="Tidak Sekolah">Lainnya / Tidak Sekolah</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Pekerjaan</label>
                          <input placeholder="Contoh: Karyawan Swasta, Guru, Wiraswasta" value={p.occupation} onChange={(e) => updateParent(idx, { occupation: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Penghasilan per Bulan</label>
                          <input
                            list={`income-options-${idx}`}
                            placeholder="Pilih atau ketik nominal"
                            value={p.income_range}
                            onChange={(e) => updateParent(idx, { income_range: e.target.value })}
                            className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                          />
                          <datalist id={`income-options-${idx}`}>
                            <option value="< Rp 1.000.000" />
                            <option value="Rp 1.000.000 - Rp 2.500.000" />
                            <option value="Rp 2.500.000 - Rp 5.000.000" />
                            <option value="Rp 5.000.000 - Rp 10.000.000" />
                            <option value="> Rp 10.000.000" />
                            <option value="Tidak Berpenghasilan" />
                          </datalist>
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-slate-700">Alamat Tempat Kerja (Opsional)</label>
                          <input placeholder="Nama instansi / perusahaan & alamat kerja" value={p.work_address} onChange={(e) => updateParent(idx, { work_address: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>

                        {/* Alamat Sesuai KTP Orang Tua + Map */}
                        <div className="md:col-span-2 rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-800">
                              Alamat Sesuai KTP ({p.parent_type.toUpperCase()})
                            </label>
                            {studentKtpFull && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateParent(idx, {
                                    ktp_address: studentKtpFull,
                                    ktp_latitude: personal.ktp_latitude,
                                    ktp_longitude: personal.ktp_longitude,
                                    ...(p.domicile_same_as_ktp
                                      ? {
                                          address: studentKtpFull,
                                          latitude: personal.ktp_latitude,
                                          longitude: personal.ktp_longitude,
                                        }
                                      : {}),
                                  })
                                }
                                className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Salin Alamat KTP Siswa
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Jalan, No. Rumah, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten, Provinsi sesuai KTP"
                            value={p.ktp_address}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateParent(idx, {
                                ktp_address: val,
                                ...(p.domicile_same_as_ktp ? { address: val } : {}),
                              });
                            }}
                            className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                          />
                          <AddressPreviewMap
                            compact
                            title={`Peta Cross-Check Alamat KTP (${p.parent_type.toUpperCase()})`}
                            address={p.ktp_address}
                            latitude={p.ktp_latitude}
                            longitude={p.ktp_longitude}
                            onCoordinatesChange={(lat, lng) =>
                              updateParent(idx, {
                                ktp_latitude: lat,
                                ktp_longitude: lng,
                                ...(p.domicile_same_as_ktp ? { latitude: lat, longitude: lng } : {}),
                              })
                            }
                          />
                        </div>

                        {/* Alamat Domisili Orang Tua + Map */}
                        {(() => {
                          const father = parents.find((row) => row.parent_type === 'ayah');
                          const fatherDomicileAddress = father
                            ? (father.domicile_same_as_ktp ? father.ktp_address : father.address)
                            : '';
                          const fatherDomicileLat = father
                            ? (father.domicile_same_as_ktp ? father.ktp_latitude : father.latitude)
                            : '';
                          const fatherDomicileLng = father
                            ? (father.domicile_same_as_ktp ? father.ktp_longitude : father.longitude)
                            : '';

                          return (
                        <div className="md:col-span-2 rounded-lg border border-blue-200 bg-white p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-800">
                              Alamat Domisili Saat Ini ({p.parent_type.toUpperCase()})
                            </label>
                            <div className="flex flex-wrap items-center gap-3">
                              {p.parent_type !== 'ayah' && (
                                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(p.domicile_same_as_father)}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      updateParent(idx, {
                                        domicile_same_as_father: checked,
                                        domicile_same_as_ktp: checked ? false : p.domicile_same_as_ktp,
                                        ...(checked
                                          ? {
                                              address: fatherDomicileAddress,
                                              latitude: fatherDomicileLat,
                                              longitude: fatherDomicileLng,
                                            }
                                          : {}),
                                      });
                                    }}
                                  />
                                  Sama dengan alamat domisili Ayah
                                </label>
                              )}
                              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-800 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={p.domicile_same_as_ktp}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    updateParent(idx, {
                                      domicile_same_as_ktp: checked,
                                      domicile_same_as_father: checked ? false : p.domicile_same_as_father,
                                      ...(checked
                                        ? {
                                            address: p.ktp_address,
                                            latitude: p.ktp_latitude,
                                            longitude: p.ktp_longitude,
                                          }
                                        : {}),
                                    });
                                  }}
                                />
                                Sama dengan alamat KTP
                              </label>
                              {!p.domicile_same_as_ktp && !p.domicile_same_as_father && studentDomicileFull && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateParent(idx, {
                                      address: studentDomicileFull,
                                      latitude: personal.latitude,
                                      longitude: personal.longitude,
                                    })
                                  }
                                  className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Salin Domisili Siswa
                                </button>
                              )}
                            </div>
                          </div>

                          {p.domicile_same_as_father ? (
                            <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 space-y-1">
                              <p className="font-medium">
                                Alamat domisili mengikuti alamat &amp; koordinat domisili Ayah. Hilangkan centang bila berbeda.
                              </p>
                              {fatherDomicileAddress && (
                                <p className="text-[11px] text-emerald-800">
                                  Alamat Ayah: {fatherDomicileAddress}
                                  {fatherDomicileLat && fatherDomicileLng
                                    ? ` (${fatherDomicileLat}, ${fatherDomicileLng})`
                                    : ''}
                                </p>
                              )}
                            </div>
                          ) : p.domicile_same_as_ktp ? (
                            <p className="text-xs text-slate-500">
                              Alamat domisili mengikuti alamat &amp; koordinat KTP di atas. Hilangkan centang bila berbeda.
                            </p>
                          ) : (
                            <>
                              <textarea
                                rows={2}
                                placeholder="Jalan, No. Rumah, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten domisili sekarang"
                                value={p.address}
                                onChange={(e) => updateParent(idx, { address: e.target.value })}
                                className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                              />
                              <AddressPreviewMap
                                compact
                                title={`Peta Cross-Check Alamat Domisili (${p.parent_type.toUpperCase()})`}
                                address={p.address}
                                latitude={p.latitude}
                                longitude={p.longitude}
                                onCoordinatesChange={(lat, lng) =>
                                  updateParent(idx, { latitude: lat, longitude: lng })
                                }
                              />
                            </>
                          )}
                        </div>
                          );
                        })()}

                        {/* Upload Scan / Foto KTP Orang Tua */}
                        <div className="md:col-span-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 p-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-slate-800">
                              Upload Scan / Foto KTP ({p.parent_type.toUpperCase()})
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {existingKtp
                                ? `Terunggah: ${existingKtp.original_name ?? ktpDocCode} (Status: ${existingKtp.status})`
                                : 'Format JPG, PNG, atau PDF — maksimal 2 MB'}
                            </p>
                          </div>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            disabled={uploadingDoc === ktpDocCode}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadDocument(ktpDocCode, f);
                            }}
                            className="text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                {parents.length < 3 && (
                  <button
                    type="button"
                    onClick={() => setParents([...parents, emptyParent('wali', false)])}
                    className="rounded-lg border border-dashed border-slate-400 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    + Tambah Data Wali (Opsional)
                  </button>
                )}
              </div>
            )}

            {activeTab === 'school' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Sekolah Asal (SD/MI)</label>
                  <input value={originSchool.school_name} onChange={(e) => setOriginSchool({ ...originSchool, school_name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NPSN Sekolah Asal</label>
                  <input value={originSchool.npsn} onChange={(e) => setOriginSchool({ ...originSchool, npsn: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tahun Lulus</label>
                  <input type="number" value={originSchool.graduation_year} onChange={(e) => setOriginSchool({ ...originSchool, graduation_year: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nomor Ijazah</label>
                  <input value={originSchool.ijazah_number} onChange={(e) => setOriginSchool({ ...originSchool, ijazah_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Alamat Sekolah Asal</label>
                  <textarea rows={2} value={originSchool.school_address} onChange={(e) => setOriginSchool({ ...originSchool, school_address: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
              </div>
            )}

            {activeTab === 'grades' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Matematika</label>
                  <input type="number" step="0.1" value={grades.matematika} onChange={(e) => setGrades({ ...grades, matematika: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Bahasa Indonesia</label>
                  <input type="number" step="0.1" value={grades.bahasa_indonesia} onChange={(e) => setGrades({ ...grades, bahasa_indonesia: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai IPA</label>
                  <input type="number" step="0.1" value={grades.ipa} onChange={(e) => setGrades({ ...grades, ipa: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Bahasa Inggris</label>
                  <input type="number" step="0.1" value={grades.bahasa_inggris} onChange={(e) => setGrades({ ...grades, bahasa_inggris: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Rata-rata Rapor</label>
                  <input type="number" step="0.1" value={grades.rata_rata} onChange={(e) => setGrades({ ...grades, rata_rata: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
              </div>
            )}

            {activeTab === 'docs' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-blue-900">Bukti Pembayaran Daftar Ulang</h3>
                  {data.schedule?.payment_va_number && (
                    <CopyableVaBox
                      bankName={data.schedule.payment_bank_name}
                      vaNumber={data.schedule.payment_va_number}
                      accountName={data.schedule.payment_account_name}
                      title="Nomor Virtual Account / Rekening Tujuan"
                    />
                  )}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-blue-900">Nominal Pembayaran (Rp)</label>
                      <input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Contoh: 2500000" className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-blue-900">Upload Bukti Transfer (JPG/PNG/PDF)</label>
                      <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-xs text-slate-700" />
                    </div>
                  </div>
                  {data.re_registration?.has_payment_proof && (
                    <p className="text-xs text-emerald-700 font-medium">
                      Bukti pembayaran daftar ulang sudah terunggah (Status: {data.re_registration.payment_status}).
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Berkas Persyaratan Pendaftaran</h3>
                  {DOC_TYPES.map((dt) => {
                    const existing = data.documents?.find((d) => d.document_type.toUpperCase() === dt.code);
                    return (
                      <div key={dt.code} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                        <div>
                          <p className="text-sm font-medium text-slate-800">{dt.label}</p>
                          <p className="text-xs text-slate-500">
                            {existing ? `Terunggah: ${existing.original_name ?? dt.code} (${existing.status})` : 'Belum diunggah'}
                          </p>
                        </div>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf"
                          disabled={uploadingDoc === dt.code}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadDocument(dt.code, f);
                          }}
                          className="text-xs"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSubmitReRegistration(e, true)}
                className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Simpan Draf
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Mengirim...' : 'Kirim Data Lengkap Daftar Ulang'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
