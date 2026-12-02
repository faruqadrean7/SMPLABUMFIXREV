'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface ReRegistrationSummary {
  id: string;
  status: string;
  payment_status?: string | null;
  payment_amount?: number | string | null;
  payment_proof_file_id?: string | null;
  payment_reject_reason?: string | null;
  notes?: string | null;
}

interface ApplicantItem {
  id: string;
  registration_no: string;
  full_name: string;
  nis?: string | null;
  origin_school?: string | null;
  program_choice?: string | null;
  whatsapp_number?: string | null;
  status: string;
  payment_status?: string | null;
  payment_reject_reason?: string | null;
  payment_proof_file_id?: string | null;
  payment_verified_at?: string | null;
  selection_status?: string | null;
  exam_schedule_at?: string | null;
  exam_location?: string | null;
  interview_schedule_at?: string | null;
  interview_location?: string | null;
  exam_score?: number | string | null;
  interview_score?: number | string | null;
  program_test_score?: number | string | null;
  final_selection_score?: number | string | null;
  score?: number | string | null;
  scored_at?: string | null;
  selection_notes?: string | null;
  user_id?: string | null;
  student_id?: string | null;
  parents?: Array<{ id: string; parent_type: string; name: string }>;
  documents?: Array<{ id: string; document_type: string; status: string }>;
  re_registration?: ReRegistrationSummary | null;
}

interface IssuedAccountInfo {
  applicant_id: string;
  action?: 'approve' | 'reject';
  username?: string;
  email?: string;
  password?: string;
  whatsapp_number?: string;
  whatsapp_url: string | null;
  wa_status?: string;
}

interface SelectionWaBanner {
  full_name: string;
  selection_status: string;
  final_score?: number | string | null;
  whatsapp_url?: string | null;
  wa_status?: string;
}

interface EnrolledCredentialsInfo {
  nis?: string;
  student?: {
    username: string;
    email: string;
    password: string;
    whatsapp_url?: string | null;
    wa_status?: string;
  };
  guardian?: {
    full_name: string;
    username: string;
    email: string;
    password: string;
    whatsapp_url?: string | null;
    wa_status?: string;
  } | null;
}

type StageFilter = 'all' | 'stage1' | 'stage2' | 'stage3' | 'stage4';

export type WorkspaceMode = 'all' | 'payment' | 'selection' | 're_registration' | 'activation';

const MODE_META: Record<WorkspaceMode, { title: string; description: string; stage: StageFilter; query: string | null }> = {
  all: {
    title: 'Manajemen PPDB 4 Tahap',
    description:
      'Pantau seluruh pipeline: verifikasi pembayaran formulir, ujian & wawancara, daftar ulang, sampai aktivasi akun resmi siswa dan orang tua.',
    stage: 'all',
    query: null,
  },
  payment: {
    title: 'Verifikasi Pembayaran Formulir',
    description:
      'Tahap 1 — Periksa bukti pembayaran formulir pendaftaran. Jika valid, akun calon siswa diterbitkan dan siap dikirim melalui WhatsApp.',
    stage: 'stage1',
    query: 'payment',
  },
  selection: {
    title: 'Proses Seleksi — Ujian & Wawancara',
    description:
      'Tahap 2 — Atur jadwal ujian dan wawancara, masukkan nilai, lalu tetapkan calon siswa lulus atau tidak lulus seleksi.',
    stage: 'stage2',
    query: 'selection',
  },
  re_registration: {
    title: 'Verifikasi Daftar Ulang',
    description:
      'Tahap 3 — Periksa kelengkapan data lengkap, berkas dokumen, dan bukti pembayaran daftar ulang dari calon siswa yang sudah lulus seleksi.',
    stage: 'stage3',
    query: 're_registration',
  },
  activation: {
    title: 'Aktivasi Akun & Integrasi Master Data',
    description:
      'Tahap 4 — Aktifkan akun siswa dan orang tua, kirim kredensial via WhatsApp, lalu masukkan data ke master data sekolah.',
    stage: 'stage4',
    query: 'activation',
  },
};

const PROGRAM_LABELS: Record<string, string> = {
  reguler: 'Reguler',
  tahfidz: 'Tahfidz',
  icp: 'ICP',
  inklusi: 'Inklusi',
};

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-800' },
  verified: { label: 'Terverifikasi', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Ditolak', cls: 'bg-rose-100 text-rose-800' },
};

function formatScore(val?: number | string | null): string {
  if (val === null || val === undefined || val === '') return '-';
  const num = Number(val);
  return Number.isNaN(num) ? '-' : num.toFixed(1);
}

function formatRupiah(val?: number | string | null): string {
  if (val === null || val === undefined || val === '') return '-';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
}

function ProofPreviewBox({ applicantId, type }: { applicantId: string; type: 'initial' | 're-registration' }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const apiUrl = `/api/v1/ppdb/applications/${applicantId}/payment-proof/${type}`;

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setErr(null);

    apiFetch(apiUrl, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Bukti pembayaran belum diunggah atau tidak dapat diakses.');
        const ct = res.headers.get('content-type') || '';
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setMimeType(ct || blob.type);
          setBlobUrl(createdUrl);
        }
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat bukti pembayaran.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [apiUrl]);

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border bg-slate-50 text-xs text-slate-500">
        Memuat pratinjau bukti pembayaran...
      </div>
    );
  }

  if (err || !blobUrl) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
        {err ?? 'Pratinjau bukti pembayaran tidak tersedia.'}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border bg-slate-50">
        {mimeType.includes('pdf') ? (
          <iframe src={blobUrl} title="Pratinjau PDF Bukti Pembayaran" className="h-64 w-full" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={blobUrl}
            alt="Bukti Pembayaran Pendaftar"
            className="mx-auto max-h-64 w-auto object-contain"
          />
        )}
      </div>
      <div className="flex justify-end">
        <a
          href={blobUrl}
          target="_blank"
          rel="noreferrer"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          Buka Bukti Pembayaran di Tab Baru ↗
        </a>
      </div>
    </div>
  );
}

export function PpdbAdminWorkspace({ mode = 'all' }: { mode?: WorkspaceMode }) {
  const meta = MODE_META[mode];
  const focused = mode !== 'all';
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<StageFilter>(meta.stage);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [issuedInfo, setIssuedInfo] = useState<IssuedAccountInfo | null>(null);
  const [selectionWaInfo, setSelectionWaInfo] = useState<SelectionWaBanner | null>(null);
  const [enrolledInfo, setEnrolledInfo] = useState<EnrolledCredentialsInfo | null>(null);

  // Modal Tahap 1: Inspeksi & Verifikasi Pembayaran Formulir
  const [verifyingPayment, setVerifyingPayment] = useState<ApplicantItem | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [paymentRejectReason, setPaymentRejectReason] = useState('');

  // Modal Tahap 2: Jadwal, Nilai Ujian/Wawancara & Hasil Seleksi
  const [editing, setEditing] = useState<ApplicantItem | null>(null);
  const [examAt, setExamAt] = useState('');
  const [examLoc, setExamLoc] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewLoc, setInterviewLoc] = useState('');
  const [examScore, setExamScore] = useState('');
  const [interviewScore, setInterviewScore] = useState('');
  const [programTestScore, setProgramTestScore] = useState('');
  const [finalSelectionScore, setFinalSelectionScore] = useState('');
  const [selectionStatus, setSelectionStatus] = useState('scheduled');
  const [selectionNotes, setSelectionNotes] = useState('');

  // Modal Tahap 3: Verifikasi Pembayaran & Data Daftar Ulang
  const [verifyingReReg, setVerifyingReReg] = useState<ApplicantItem | null>(null);
  const [reRegDecision, setReRegDecision] = useState<'approve' | 'revision'>('approve');
  const [rejectReRegPayment, setRejectReRegPayment] = useState(false);
  const [reRegNotes, setReRegNotes] = useState('');

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '200' });
      if (meta.query) params.set('stage', meta.query);
      const res = await apiFetch(`/api/v1/ppdb/applications?${params.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat daftar pendaftar PPDB.');
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : json.data?.data ?? [];
      setApplicants(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, [meta.query]);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const stageCounts = useMemo(() => {
    const stage1 = applicants.filter((i) => i.payment_status !== 'verified' && !i.user_id).length;
    const stage2 = applicants.filter((i) => i.status === 'verified' || (i.payment_status === 'verified' && !['selected', 're_registration_submitted', 'accepted_final', 'enrolled', 'rejected'].includes(i.status))).length;
    const stage3 = applicants.filter((i) => ['selected', 're_registration_submitted', 'revision'].includes(i.status) && i.user_id).length;
    const stage4 = applicants.filter((i) => ['accepted_final', 'enrolled'].includes(i.status)).length;
    return { stage1, stage2, stage3, stage4 };
  }, [applicants]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applicants.filter((item) => {
      if (q) {
        const hay = `${item.full_name} ${item.registration_no} ${item.nis ?? ''} ${item.origin_school ?? ''} ${item.whatsapp_number ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (focused) return true;
      if (stageFilter === 'stage1') return item.payment_status !== 'verified' && !item.user_id;
      if (stageFilter === 'stage2') return item.status === 'verified' || (Boolean(item.user_id) && ['pending', 'scheduled'].includes(item.selection_status ?? 'pending') && item.status !== 'enrolled');
      if (stageFilter === 'stage3') {
        return ['selected', 're_registration_submitted', 'revision'].includes(item.status) && Boolean(item.user_id);
      }
      if (stageFilter === 'stage4') {
        return ['accepted_final', 'enrolled'].includes(item.status);
      }
      return true;
    });
  }, [applicants, stageFilter, searchQuery, focused]);

  // Preview live nilai akhir seleksi saat admin mengisi nilai ujian/wawancara/tes program
  const computedAutoFinalScore = useMemo(() => {
    const nums = [examScore, interviewScore, programTestScore]
      .filter((v) => v.trim() !== '')
      .map((v) => Number(v))
      .filter((n) => !Number.isNaN(n));
    if (nums.length === 0) return null;
    return (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
  }, [examScore, interviewScore, programTestScore]);

  function openPaymentModal(item: ApplicantItem) {
    setVerifyingPayment(item);
    setRejectMode(false);
    setPaymentRejectReason(item.payment_reject_reason ?? '');
  }

  async function handleSubmitPaymentVerification(action: 'approve' | 'reject') {
    if (!verifyingPayment) return;
    if (action === 'reject' && !paymentRejectReason.trim()) {
      setError('Alasan penolakan bukti pembayaran wajib diisi.');
      return;
    }

    setBusyId(verifyingPayment.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/ppdb/applications/${verifyingPayment.id}/issue-account`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          action,
          reject_reason: action === 'reject' ? paymentRejectReason.trim() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memproses verifikasi pembayaran.');
      setIssuedInfo({ ...json.data, action });
      setFeedback(json.message ?? 'Verifikasi pembayaran berhasil diproses.');
      setVerifyingPayment(null);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses verifikasi pembayaran.');
    } finally {
      setBusyId(null);
    }
  }

  function openSelectionModal(item: ApplicantItem) {
    setEditing(item);
    setExamAt(item.exam_schedule_at ? item.exam_schedule_at.slice(0, 16) : '');
    setExamLoc(item.exam_location ?? '');
    setInterviewAt(item.interview_schedule_at ? item.interview_schedule_at.slice(0, 16) : '');
    setInterviewLoc(item.interview_location ?? '');
    setExamScore(item.exam_score !== null && item.exam_score !== undefined ? String(item.exam_score) : '');
    setInterviewScore(item.interview_score !== null && item.interview_score !== undefined ? String(item.interview_score) : '');
    setProgramTestScore(item.program_test_score !== null && item.program_test_score !== undefined ? String(item.program_test_score) : '');
    setFinalSelectionScore(item.final_selection_score !== null && item.final_selection_score !== undefined ? String(item.final_selection_score) : '');
    setSelectionStatus(item.selection_status ?? 'scheduled');
    setSelectionNotes(item.selection_notes ?? '');
  }

  async function handleSaveSelection() {
    if (!editing) return;
    setBusyId(editing.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/ppdb/applications/${editing.id}/selection-stage`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          exam_schedule_at: examAt || null,
          exam_location: examLoc || null,
          interview_schedule_at: interviewAt || null,
          interview_location: interviewLoc || null,
          exam_score: examScore.trim() !== '' ? Number(examScore) : null,
          interview_score: interviewScore.trim() !== '' ? Number(interviewScore) : null,
          program_test_score: programTestScore.trim() !== '' ? Number(programTestScore) : null,
          final_selection_score: finalSelectionScore.trim() !== '' ? Number(finalSelectionScore) : null,
          selection_status: selectionStatus,
          selection_notes: selectionNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan jadwal & nilai ujian.');
      const wa = json.data?.whatsapp_notification;
      if (wa?.whatsapp_url) {
        setSelectionWaInfo({
          full_name: editing.full_name,
          selection_status: selectionStatus,
          final_score: json.data?.final_selection_score,
          whatsapp_url: wa.whatsapp_url,
          wa_status: wa.wa_status,
        });
      }
      setEditing(null);
      setFeedback(json.message ?? 'Jadwal, nilai ujian, dan status seleksi berhasil diperbarui.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal & nilai seleksi.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyReRegistration() {
    if (!verifyingReReg) return;
    setBusyId(verifyingReReg.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/ppdb/applications/${verifyingReReg.id}/re-registration/verify`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          decision: reRegDecision,
          reject_payment: reRegDecision === 'revision' ? rejectReRegPayment : false,
          notes: reRegNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memverifikasi daftar ulang.');
      setVerifyingReReg(null);
      setFeedback(json.message ?? 'Verifikasi daftar ulang berhasil.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi daftar ulang.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleActivateAndEnroll(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/ppdb/applications/${applicantId}/enroll`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal mengaktifkan akun & mengintegrasikan data siswa.');
      setEnrolledInfo({
        nis: json.data?.student?.nis,
        student: json.data?.credentials?.student,
        guardian: json.data?.credentials?.guardian,
      });
      setFeedback(json.message ?? 'Siswa resmi diterima & akun diaktifkan.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal aktivasi akun.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">{meta.description}</p>
        </div>
        <div className="rounded-xl border bg-white px-4 py-2 text-right shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Jumlah data</p>
          <p className="text-xl font-bold text-slate-900">{loading ? '...' : filtered.length}</p>
        </div>
      </div>

      {/* Ringkasan KPI 4 Tahap */}
      {!focused && (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-amber-50/60 p-4">
          <p className="text-xs font-semibold text-amber-800">Tahap 1 • Bayar Formulir</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">{stageCounts.stage1}</p>
          <p className="text-[11px] text-amber-700">Menunggu verifikasi pembayaran</p>
        </div>
        <div className="rounded-xl border bg-blue-50/60 p-4">
          <p className="text-xs font-semibold text-blue-800">Tahap 2 • Ujian &amp; Nilai</p>
          <p className="mt-1 text-2xl font-bold text-blue-950">{stageCounts.stage2}</p>
          <p className="text-[11px] text-blue-700">Siap dijadwalkan &amp; dinilai</p>
        </div>
        <div className="rounded-xl border bg-purple-50/60 p-4">
          <p className="text-xs font-semibold text-purple-800">Tahap 3 • Daftar Ulang</p>
          <p className="mt-1 text-2xl font-bold text-purple-950">{stageCounts.stage3}</p>
          <p className="text-[11px] text-purple-700">Lulus seleksi / verifikasi bayar &amp; berkas</p>
        </div>
        <div className="rounded-xl border bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold text-emerald-800">Tahap 4 • Resmi Diterima</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">{stageCounts.stage4}</p>
          <p className="text-[11px] text-emerald-700">Siap aktivasi / sudah masuk DB sekolah</p>
        </div>
      </div>

      )}
      {/* Filter 4 Tahap + Pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!focused && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `Semua (${applicants.length})` },
            { id: 'stage1', label: `1. Verifikasi Bayar (${stageCounts.stage1})` },
            { id: 'stage2', label: `2. Nilai & Seleksi (${stageCounts.stage2})` },
            { id: 'stage3', label: `3. Daftar Ulang (${stageCounts.stage3})` },
            { id: 'stage4', label: `4. Aktivasi (${stageCounts.stage4})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStageFilter(tab.id as StageFilter)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                stageFilter === tab.id ? 'bg-slate-900 text-white' : 'border bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        )}

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama, no. pendaftaran, NIS, sekolah..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:w-72"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>
      )}

      {/* Banner Kredensial / Penolakan Tahap 1 */}
      {issuedInfo && (
        <div className={`rounded-xl border p-5 space-y-2 ${issuedInfo.action === 'reject' ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
          <div className="flex items-start justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {issuedInfo.action === 'reject'
                ? 'Bukti Pembayaran Ditolak — Siap Kirim Catatan via WhatsApp'
                : 'Pembayaran Diverifikasi — Akun Calon Siswa Siap Dikirim via WhatsApp'}
            </h2>
            <button onClick={() => setIssuedInfo(null)} className="text-xs underline">Tutup</button>
          </div>
          {issuedInfo.action !== 'reject' && (
            <p className="text-sm text-emerald-900">
              Email/Login: <span className="font-mono font-bold">{issuedInfo.email}</span> • Password:{' '}
              <span className="font-mono font-bold">{issuedInfo.password}</span> • Gateway:{' '}
              <span className="font-semibold">{issuedInfo.wa_status ?? 'manual'}</span>
            </p>
          )}
          {issuedInfo.whatsapp_url && (
            <a
              href={issuedInfo.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Kirim / Buka WhatsApp Calon Siswa
            </a>
          )}
        </div>
      )}

      {/* Banner WA Hasil Seleksi Tahap 2 */}
      {selectionWaInfo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-blue-900">
            <p className="font-bold">
              Nilai &amp; Status Seleksi {selectionWaInfo.full_name} Tersimpan (Nilai Akhir: {formatScore(selectionWaInfo.final_score)})
            </p>
            <p className="mt-0.5 text-blue-800">
              Status WA Gateway: <strong>{selectionWaInfo.wa_status ?? 'manual'}</strong> (pesan WA tidak menampilkan angka nilai demi privasi).
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectionWaInfo.whatsapp_url && (
              <a
                href={selectionWaInfo.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Kirim Pemberitahuan WA
              </a>
            )}
            <button onClick={() => setSelectionWaInfo(null)} className="text-xs text-blue-800 underline">Tutup</button>
          </div>
        </div>
      )}

      {/* Banner Kredensial Tahap 4 (Siswa + 1 Akun Portal Ortu Utama) */}
      {enrolledInfo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 space-y-3">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-bold text-blue-900">
              Aktivasi Selesai! Siswa Resmi Terdaftar (NIS: {enrolledInfo.nis ?? '-'})
            </h2>
            <button onClick={() => setEnrolledInfo(null)} className="text-xs text-blue-800 underline">Tutup</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {enrolledInfo.student && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Resmi Siswa</p>
                <p>Email: <span className="font-mono font-semibold">{enrolledInfo.student.email}</span></p>
                <p>Password: <span className="font-mono font-semibold">{enrolledInfo.student.password}</span></p>
                {enrolledInfo.student.whatsapp_url && (
                  <a href={enrolledInfo.student.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
                    Kirim WA Akun Siswa
                  </a>
                )}
              </div>
            )}
            {enrolledInfo.guardian && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Portal Orang Tua Utama ({enrolledInfo.guardian.full_name})</p>
                <p>Email: <span className="font-mono font-semibold">{enrolledInfo.guardian.email}</span></p>
                <p>Password: <span className="font-mono font-semibold">{enrolledInfo.guardian.password}</span></p>
                {enrolledInfo.guardian.whatsapp_url && (
                  <a href={enrolledInfo.guardian.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">
                    Kirim WA Akun Orang Tua
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tabel Pendaftar */}
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Calon Siswa</th>
              <th className="px-4 py-3">Program &amp; Asal</th>
              <th className="px-4 py-3">Pembayaran Formulir</th>
              <th className="px-4 py-3">Nilai Ujian &amp; Seleksi</th>
              <th className="px-4 py-3">Status Tahap</th>
              <th className="px-4 py-3">Aksi Admin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Memuat data pendaftar...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Belum ada pendaftar pada filter ini.</td></tr>
            ) : (
              filtered.map((item) => {
                const payKey = item.payment_status || (item.user_id ? 'verified' : 'pending');
                const payBadge = PAYMENT_BADGE[payKey] ?? PAYMENT_BADGE.pending;
                const isPaymentVerified = payKey === 'verified' || Boolean(item.user_id);

                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.full_name}</div>
                      <div className="font-mono text-xs text-slate-500">{item.registration_no} • NIS: {item.nis ?? '-'}</div>
                      <div className="text-[11px] text-slate-500">WA: {item.whatsapp_number ?? '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{PROGRAM_LABELS[item.program_choice ?? ''] ?? item.program_choice ?? '-'}</div>
                      <div className="text-xs text-slate-500">{item.origin_school ?? '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${payBadge.cls}`}>
                        {payBadge.label}
                      </span>
                      {item.payment_reject_reason && payKey === 'rejected' && (
                        <div className="max-w-[180px] truncate text-[11px] text-rose-600" title={item.payment_reject_reason}>
                          {item.payment_reject_reason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        Akhir: {formatScore(item.final_selection_score ?? item.score)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Ujian: {formatScore(item.exam_score)} • Wwcr: {formatScore(item.interview_score)}
                        {item.program_test_score !== null && item.program_test_score !== undefined
                          ? ` • Prog: ${formatScore(item.program_test_score)}`
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {item.status}
                      </span>
                      {item.selection_status && (
                        <div className="mt-1 text-[11px] text-slate-500">Seleksi: {item.selection_status}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(mode === 'all' || mode === 'payment') && (
                        <button
                          type="button"
                          onClick={() => openPaymentModal(item)}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                            isPaymentVerified
                              ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {isPaymentVerified ? '1. Lihat Bayar / Kirim Ulang Akun' : '1. Verifikasi Pembayaran'}
                        </button>
                        )}

                        {(mode === 'all' || mode === 'selection') && isPaymentVerified && (
                          <button
                            type="button"
                            onClick={() => openSelectionModal(item)}
                            className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            2. Atur Nilai &amp; Seleksi
                          </button>
                        )}

                        {(mode === 'all' || mode === 're_registration') && ['re_registration_submitted', 'selected', 'revision'].includes(item.status) && isPaymentVerified && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyingReReg(item);
                              setReRegDecision('approve');
                              setRejectReRegPayment(false);
                              setReRegNotes(item.re_registration?.notes ?? '');
                            }}
                            className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            3. Verifikasi Daftar Ulang
                          </button>
                        )}

                        {(mode === 'all' || mode === 'activation') && item.status === 'accepted_final' && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleActivateAndEnroll(item.id)}
                            className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            4. Aktifkan Akun &amp; Integrasi DB
                          </button>
                        )}

                        {item.status === 'enrolled' && (
                          <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                            Resmi Siswa Aktif
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Tahap 1: Inspeksi & Verifikasi Pembayaran Formulir */}
      {verifyingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-xl rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tahap 1: Verifikasi Pembayaran Formulir
                </h3>
                <p className="text-xs text-slate-500">
                  {verifyingPayment.full_name} • {verifyingPayment.registration_no} • Program:{' '}
                  {PROGRAM_LABELS[verifyingPayment.program_choice ?? ''] ?? verifyingPayment.program_choice ?? '-'}
                </p>
              </div>
              <button onClick={() => setVerifyingPayment(null)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border bg-slate-50 p-3 text-xs">
              <div><span className="text-slate-400 block">Asal Sekolah</span><strong>{verifyingPayment.origin_school ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">WhatsApp</span><strong>{verifyingPayment.whatsapp_number ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">NIS</span><strong>{verifyingPayment.nis ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">Status Pembayaran</span><strong className="uppercase">{verifyingPayment.payment_status ?? 'pending'}</strong></div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">Bukti Pembayaran Formulir</p>
              <ProofPreviewBox applicantId={verifyingPayment.id} type="initial" />
            </div>

            {rejectMode && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 space-y-2">
                <label className="block text-xs font-semibold text-rose-900">
                  Alasan Penolakan Bukti Pembayaran (Wajib)
                </label>
                <textarea
                  rows={2}
                  value={paymentRejectReason}
                  onChange={(e) => setPaymentRejectReason(e.target.value)}
                  placeholder="Contoh: Nominal transfer belum sesuai / foto struk buram tidak terbaca."
                  className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
              {!rejectMode ? (
                <button
                  type="button"
                  onClick={() => setRejectMode(true)}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Tolak Bukti Pembayaran
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectMode(false)}
                    className="rounded-lg border px-3 py-2 text-xs font-semibold text-slate-600"
                  >
                    Batal Tolak
                  </button>
                  <button
                    type="button"
                    disabled={busyId === verifyingPayment.id}
                    onClick={() => handleSubmitPaymentVerification('reject')}
                    className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Konfirmasi Tolak &amp; Siapkan WA
                  </button>
                </div>
              )}

              <div className="flex gap-2">
                <button onClick={() => setVerifyingPayment(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={busyId === verifyingPayment.id}
                  onClick={() => handleSubmitPaymentVerification('approve')}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {verifyingPayment.user_id ? 'Setujui & Kirim Ulang Akun WA' : 'Setujui Pembayaran & Terbitkan Akun WA'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tahap 2: Atur Jadwal, Nilai Ujian & Hasil Seleksi */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tahap 2: Atur Jadwal, Nilai Ujian &amp; Hasil Seleksi
                </h3>
                <p className="text-xs text-slate-500">
                  {editing.full_name} • {editing.registration_no} • Program:{' '}
                  {PROGRAM_LABELS[editing.program_choice ?? ''] ?? editing.program_choice ?? '-'}
                </p>
              </div>
              <button onClick={() => setEditing(null)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            {/* Bagian 1: Jadwal */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">1. Jadwal Ujian &amp; Wawancara</h4>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jadwal Ujian</label>
                  <input type="datetime-local" value={examAt} onChange={(e) => setExamAt(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Lokasi Ujian</label>
                  <input value={examLoc} onChange={(e) => setExamLoc(e.target.value)} placeholder="Ruang Lab 1" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jadwal Wawancara</label>
                  <input type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Lokasi Wawancara</label>
                  <input value={interviewLoc} onChange={(e) => setInterviewLoc(e.target.value)} placeholder="Ruang BK / Kepsek" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
              </div>
            </div>

            {/* Bagian 2: Input Nilai Ujian Pendaftar */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  2. Penilaian Ujian &amp; Wawancara Pendaftar (Skala 0 – 100)
                </h4>
                <span className="rounded-full bg-white border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-blue-900">
                  Rata-rata Otomatis: {computedAutoFinalScore ?? '-'}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Ujian</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={examScore}
                    onChange={(e) => setExamScore(e.target.value)}
                    placeholder="0 - 100"
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Wawancara</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={interviewScore}
                    onChange={(e) => setInterviewScore(e.target.value)}
                    placeholder="0 - 100"
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tes Program (Opsional)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={programTestScore}
                    onChange={(e) => setProgramTestScore(e.target.value)}
                    placeholder="Tahfidz/ICP"
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nilai Akhir (Override)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={finalSelectionScore}
                    onChange={(e) => setFinalSelectionScore(e.target.value)}
                    placeholder={computedAutoFinalScore ?? 'Otomatis'}
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>
              <p className="text-[11px] text-blue-800">
                Kosongkan kolom <strong>Nilai Akhir (Override)</strong> jika ingin sistem menghitung rata-rata otomatis dari komponen nilai yang diisi.
              </p>
            </div>

            {/* Bagian 3: Keputusan Seleksi */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">3. Status Kelulusan Seleksi</h4>
              <div>
                <label className="block text-xs font-medium text-slate-700">Keputusan Hasil Seleksi</label>
                <select value={selectionStatus} onChange={(e) => setSelectionStatus(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="pending">Menunggu Jadwal</option>
                  <option value="scheduled">Terjadwal Ujian &amp; Wawancara</option>
                  <option value="passed">Lulus Seleksi (Buka Tahap Daftar Ulang)</option>
                  <option value="failed">Tidak Lulus Seleksi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Catatan Panitia</label>
                <textarea rows={2} value={selectionNotes} onChange={(e) => setSelectionNotes(e.target.value)} placeholder="Catatan evaluasi ujian / wawancara..." className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
              <button disabled={busyId === editing.id} onClick={handleSaveSelection} className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                Simpan Jadwal, Nilai &amp; Hasil Seleksi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tahap 3: Verifikasi Pembayaran & Data Daftar Ulang */}
      {verifyingReReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-xl rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Tahap 3: Verifikasi Daftar Ulang — {verifyingReReg.full_name}</h3>
                <p className="text-xs text-slate-500">
                  Nominal Bayar Daftar Ulang: <strong>{formatRupiah(verifyingReReg.re_registration?.payment_amount)}</strong> • Orang Tua Terdata: <strong>{verifyingReReg.parents?.length ?? 0}</strong> • Berkas: <strong>{verifyingReReg.documents?.length ?? 0}</strong>
                </p>
              </div>
              <button onClick={() => setVerifyingReReg(null)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">Bukti Pembayaran Daftar Ulang</p>
              <ProofPreviewBox applicantId={verifyingReReg.id} type="re-registration" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Keputusan Admin</label>
              <select value={reRegDecision} onChange={(e) => setReRegDecision(e.target.value as 'approve' | 'revision')} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                <option value="approve">Setujui Pembayaran &amp; Data → Diterima Resmi (Siap Aktivasi Akun)</option>
                <option value="revision">Kembalikan untuk Revisi Data / Berkas / Pembayaran</option>
              </select>
            </div>

            {reRegDecision === 'revision' && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-rose-700">
                <input
                  type="checkbox"
                  checked={rejectReRegPayment}
                  onChange={(e) => setRejectReRegPayment(e.target.checked)}
                />
                Tandai bukti pembayaran daftar ulang ditolak (minta unggah ulang bukti transfer)
              </label>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Catatan Verifikasi</label>
              <textarea rows={3} value={reRegNotes} onChange={(e) => setReRegNotes(e.target.value)} placeholder="Contoh: Berkas lengkap & pembayaran daftar ulang valid." className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <button onClick={() => setVerifyingReReg(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
              <button disabled={busyId === verifyingReReg.id} onClick={handleVerifyReRegistration} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Simpan Keputusan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
