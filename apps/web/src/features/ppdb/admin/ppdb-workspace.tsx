'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface ReRegistrationSummary {
  id: string;
  status: string;
  payment_status?: string | null;
  payment_amount?: number | string | null;
  has_payment_proof?: boolean;
  payment_proof_file_id?: string | null;
  payment_reject_reason?: string | null;
  dpp_amount?: number | string | null;
  dpp_status?: string | null;
  has_dpp_proof?: boolean;
  dpp_paid_verified?: boolean;
  dpp_receipt_no?: string | null;
  dpp_reject_reason?: string | null;
  dpp_rejection_reason?: string | null;
  uniform_amount?: number | string | null;
  uniform_status?: string | null;
  has_uniform_proof?: boolean;
  uniform_paid_verified?: boolean;
  uniform_receipt_no?: string | null;
  uniform_reject_reason?: string | null;
  uniform_rejection_reason?: string | null;
  notes?: string | null;
}

interface ApplicantParentDetail {
  id: string;
  parent_type?: string;
  relationship?: string;
  name?: string;
  full_name?: string;
  nik?: string | null;
  gender?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  education?: string | null;
  occupation?: string | null;
  income_range?: string | null;
  income?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  email?: string | null;
  religion?: string | null;
  nationality?: string | null;
  special_needs?: string | null;
  ktp_address?: string | null;
  ktp_latitude?: string | null;
  ktp_longitude?: string | null;
  domicile_same_as_ktp?: boolean;
  domicile_same_as_father?: boolean;
  address?: string | null;
  rt_rw?: string | null;
  dusun?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  work_address?: string | null;
  is_alive?: boolean;
  is_primary_contact?: boolean;
}

interface ApplicantDocumentDetail {
  id: string;
  document_type: string;
  status: string;
  reject_reason?: string | null;
  file?: {
    id: string;
    filename?: string;
    original_name?: string;
    mime_type?: string;
    size?: number;
  } | null;
}

interface ApplicantUniformDetail {
  id: string;
  uniform_item_id?: string | null;
  item_name: string;
  size?: string | null;
  quantity?: number | null;
  is_delivered?: boolean;
  delivered_at?: string | null;
  received_by_name?: string | null;
  notes?: string | null;
}

interface ApplicantDetailData {
  id: string;
  registration_no: string;
  full_name: string;
  nis?: string | null;
  nisn?: string | null;
  nik?: string | null;
  gender?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  address?: string | null;
  school_origin?: string | null;
  origin_school?: string | null;
  step_data?: {
    personal?: Record<string, string | number | boolean | null | undefined>;
    origin_school?: Record<string, string | number | boolean | null | undefined>;
    school?: Record<string, string | number | boolean | null | undefined>;
    grades?: Record<string, string | number | null | undefined>;
    parents?: Array<Record<string, string | number | boolean | null | undefined>>;
  };
  parents?: ApplicantParentDetail[];
  documents?: ApplicantDocumentDetail[];
  uniforms?: ApplicantUniformDetail[];
  re_registration?: ReRegistrationSummary | null;
}

interface ApplicantItem {
  id: string;
  registration_no: string;
  full_name: string;
  gender?: string | null;
  nis?: string | null;
  nisn?: string | null;
  origin_school?: string | null;
  program_choice?: string | null;
  whatsapp_number?: string | null;
  mother_name?: string | null;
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
  account_issued_at?: string | null;
  document_deadline_at?: string | null;
  document_extension_until?: string | null;
  document_extension_count?: number;
  user_id?: string | null;
  student_id?: string | null;
  student_account?: {
    student_id: string;
    nis?: string | null;
    nisn?: string | null;
    username?: string | null;
    email?: string | null;
    status?: string | null;
    guardian_username?: string | null;
    guardian_name?: string | null;
    guardian_phone?: string | null;
  } | null;
  wave_id?: string | null;
  wave_stage?: string | null;
  wave?: { id: string; name?: string | null; stage_options?: string[] | null } | null;
  parents?: ApplicantParentDetail[];
  documents?: ApplicantDocumentDetail[];
  uniforms?: ApplicantUniformDetail[];
  step_data?: ApplicantDetailData['step_data'];
  documents_summary?: {
    is_complete: boolean;
    required_count: number;
    uploaded_count: number;
    valid_count: number;
    rejected_count: number;
    missing_labels: string[];
  } | null;
  re_registration?: ReRegistrationSummary | null;
}

interface GenericWaDispatchItem {
  id: string;
  title: string;
  subtitle: string;
  whatsapp_url: string | null;
  wa_status?: string | null;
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
  title?: string;
  full_name: string;
  selection_status: string;
  final_score?: number | string | null;
  whatsapp_url?: string | null;
  wa_status?: string;
}

interface GlobalScheduleHint {
  exam_date?: string | null;
  exam_time?: string | null;
  exam_location?: string | null;
  interview_date?: string | null;
  interview_time?: string | null;
  interview_location?: string | null;
  uniform_enabled?: boolean;
  dpp_va_portal_url?: string | null;
  dpp_fee_note?: string | null;
}

interface EnrolledCredentialsInfo {
  nis?: string;
  student?: {
    username: string;
    nis?: string;
    nisn?: string;
    email: string;
    password?: string;
    whatsapp_number?: string | null;
    whatsapp_url?: string | null;
    wa_status?: string;
  };
  guardian?: {
    full_name: string;
    username: string;
    email: string;
    password?: string;
    whatsapp_number?: string | null;
    whatsapp_url?: string | null;
    wa_status?: string;
  } | null;
}

interface SelectionImportPreviewRow {
  row_number: number;
  input_registration_no: string;
  input_name: string;
  input_decision: string;
  input_program: string;
  notes: string | null;
  applicant_id: string | null;
  registration_no: string | null;
  full_name: string | null;
  old_selection_status: string | null;
  new_selection_status: string | null;
  old_program_choice: string | null;
  new_program_choice: string | null;
  new_program_label: string | null;
  match_status: 'ready' | 'locked' | 'not_found' | 'ambiguous' | 'unverified' | 'error';
  error: string | null;
}

interface SelectionImportPreviewResult {
  source_type: string;
  total_rows: number;
  ready_count: number;
  locked_count: number;
  error_count: number;
  rows: SelectionImportPreviewRow[];
}

interface SelectionBulkUpdatedItem {
  applicant_id: string;
  registration_no: string;
  full_name: string;
  selection_status: string;
  program_choice: string;
  program_label: string;
  whatsapp_url?: string | null;
  wa_status?: string | null;
}

type StageFilter = 'all' | 'stage1' | 'stage2' | 'stage3' | 'stage4';
interface WaveOption {
  id: string;
  name: string;
  stage_options?: string[];
}

export type WorkspaceMode = 'all' | 'wave_stages' | 'payment' | 'selection' | 're_registration' | 'activation';

const MODE_META: Record<WorkspaceMode, { title: string; description: string; stage: StageFilter; query: string | null }> = {
  all: {
    title: 'Manajemen SPMB 4 Tahap',
    description:
      'Pantau seluruh pipeline: verifikasi pembayaran formulir, ujian & wawancara, daftar ulang, sampai aktivasi akun resmi murid dan orang tua.',
    stage: 'all',
    query: null,
  },
  wave_stages: {
    title: 'Klasifikasi Gelombang & Tahap SPMB',
    description:
      'Klasifikasikan pendaftar ke dalam Gelombang dan Tahap (mis. Gelombang 1 — Tahap 1, 2, 3), filter per gelombang/tahap, lalu ekspor rekap Excel.',
    stage: 'all',
    query: null,
  },
  payment: {
    title: 'Verifikasi Pembayaran Formulir',
    description:
      'Tahap 1 — Periksa bukti pembayaran formulir pendaftaran. Jika valid, akun calon murid diterbitkan dan siap dikirim melalui WhatsApp.',
    stage: 'stage1',
    query: 'payment',
  },
  selection: {
    title: 'Proses Seleksi — Ujian & Wawancara',
    description:
      'Tahap 2 — Atur jadwal ujian dan wawancara, masukkan nilai, lalu tetapkan calon murid lulus atau tidak lulus seleksi.',
    stage: 'stage2',
    query: 'selection',
  },
  re_registration: {
    title: 'Dashboard Daftar Ulang — Verifikasi 3 Hal',
    description:
      'Tahap 3 — Pantau & verifikasi kelengkapan daftar ulang dari satu dashboard: (1) Pembayaran Daftar Ulang, (2) Pembayaran Seragam, dan (3) Berkas & Data Calon Murid.',
    stage: 'stage3',
    query: 're_registration',
  },
  activation: {
    title: 'Aktivasi Akun & Integrasi Master Data',
    description:
      'Tahap 4 — Aktifkan akun murid dan orang tua, kirim kredensial via WhatsApp, lalu masukkan data ke master data sekolah.',
    stage: 'stage4',
    query: 'activation',
  },
};

const PROGRAM_LABELS: Record<string, string> = {
  reguler: 'Reguler',
  tahfidz: 'Tahfiz',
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

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 16);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalDateTimeInput(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return trimmed;
  return date.toISOString();
}

function formatScheduleDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DOC_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  valid: { label: 'Valid', cls: 'bg-emerald-100 text-emerald-800' },
  ditolak: { label: 'Ditolak', cls: 'bg-rose-100 text-rose-800' },
  menunggu: { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-800' },
};

function AuthFilePreviewBox({
  apiUrl,
  emptyMessage = 'Berkas belum diunggah atau tidak dapat diakses.',
  linkLabel = 'Buka Berkas di Tab Baru ↗',
  skipFetch = false,
}: {
  apiUrl: string;
  emptyMessage?: string;
  linkLabel?: string;
  skipFetch?: boolean;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [loading, setLoading] = useState(!skipFetch);
  const [err, setErr] = useState<string | null>(skipFetch ? emptyMessage : null);

  useEffect(() => {
    if (skipFetch) {
      setLoading(false);
      setBlobUrl(null);
      setErr(emptyMessage);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setErr(null);

    apiFetch(apiUrl, { credentials: 'include', headers: { Accept: '*/*' } })
      .then(async (res) => {
        if (!res.ok) throw new Error(emptyMessage);
        const ct = res.headers.get('content-type') || '';
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setMimeType(ct || blob.type);
          setBlobUrl(createdUrl);
        }
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : emptyMessage);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [apiUrl, emptyMessage, skipFetch]);

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border bg-slate-50 text-xs text-slate-500">
        Memuat pratinjau berkas...
      </div>
    );
  }

  if (err || !blobUrl) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
        {err ?? emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border bg-slate-50">
        {mimeType.includes('pdf') ? (
          <iframe src={blobUrl} title="Pratinjau PDF Berkas" className="h-64 w-full" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={blobUrl}
            alt="Pratinjau Berkas Pendaftar"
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
          {linkLabel}
        </a>
      </div>
    </div>
  );
}

function ProofPreviewBox({
  applicantId,
  type,
  hasProof,
}: {
  applicantId: string;
  type: 'initial' | 're-registration' | 'dpp' | 'uniform';
  hasProof?: boolean;
}) {
  return (
    <AuthFilePreviewBox
      apiUrl={`/api/v1/spmb/applications/${applicantId}/payment-proof/${type}`}
      emptyMessage="Bukti pembayaran belum diunggah oleh calon murid."
      linkLabel="Buka Bukti Pembayaran di Tab Baru ↗"
      skipFetch={hasProof === false}
    />
  );
}

function CopyCredentialButton({ value, label = 'Salin' }: { value?: string | null; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }).catch(() => {});
        }
      }}
      className="ml-1.5 inline-flex items-center rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
    >
      {copied ? 'Tersalin ✓' : label}
    </button>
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
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [waveFilter, setWaveFilter] = useState<string>('all');
  const [waveStageFilter, setWaveStageFilter] = useState<string>('all');
  const [waves, setWaves] = useState<WaveOption[]>([]);
  const [showHistoryInMode, setShowHistoryInMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [docBusyId, setDocBusyId] = useState<string | null>(null);
  const [deadlineBusyId, setDeadlineBusyId] = useState<string | null>(null);
  const [globalSchedule, setGlobalSchedule] = useState<GlobalScheduleHint | null>(null);

  const [issuedInfo, setIssuedInfo] = useState<IssuedAccountInfo | null>(null);
  const [selectionWaInfo, setSelectionWaInfo] = useState<SelectionWaBanner | null>(null);
  const [enrolledInfo, setEnrolledInfo] = useState<EnrolledCredentialsInfo | null>(null);

  // Modal Tahap 1: Inspeksi & Verifikasi Pembayaran Formulir
  const [verifyingPayment, setVerifyingPayment] = useState<ApplicantItem | null>(null);
  const [initialPaymentAmount, setInitialPaymentAmount] = useState('');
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
  const [selectionProgramChoice, setSelectionProgramChoice] = useState('reguler');
  const [selectionNotes, setSelectionNotes] = useState('');

  // Seleksi Massal & Impor Excel/CSV/Word/Google Sheet
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkProgramChoice, setBulkProgramChoice] = useState<string>('');
  const [bulkExamAt, setBulkExamAt] = useState('');
  const [bulkExamLoc, setBulkExamLoc] = useState('');
  const [bulkInterviewAt, setBulkInterviewAt] = useState('');
  const [bulkInterviewLoc, setBulkInterviewLoc] = useState('');
  const [bulkClassifyWaveId, setBulkClassifyWaveId] = useState('');
  const [bulkClassifyWaveStage, setBulkClassifyWaveStage] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkWaResults, setBulkWaResults] = useState<SelectionBulkUpdatedItem[] | null>(null);
  const [bulkGenericWaList, setBulkGenericWaList] = useState<GenericWaDispatchItem[] | null>(null);
  const [reRegQuickFilter, setReRegQuickFilter] = useState<'all' | 'pending_review' | 'not_submitted' | 'revision' | 'complete_3'>('all');
  const [viewLayout, setViewLayout] = useState<'table' | 'spreadsheet'>('table');
  const [vaBlastModalOpen, setVaBlastModalOpen] = useState(false);
  const [vaBlastLink, setVaBlastLink] = useState('');
  const [vaBlastNotes, setVaBlastNotes] = useState('');
  const [vaBlastSyncDashboard, setVaBlastSyncDashboard] = useState(true);
  const [vaBlastBusy, setVaBlastBusy] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importSourceMode, setImportSourceMode] = useState<'file' | 'sheet'>('file');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importSheetUrl, setImportSheetUrl] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<SelectionImportPreviewResult | null>(null);

  // Modal Tahap 3: Verifikasi Pembayaran & Data Daftar Ulang
  const [verifyingReReg, setVerifyingReReg] = useState<ApplicantItem | null>(null);
  const [reRegDetail, setReRegDetail] = useState<ApplicantDetailData | null>(null);
  const [reRegDetailLoading, setReRegDetailLoading] = useState(false);
  const [reRegDetailError, setReRegDetailError] = useState<string | null>(null);
  const [reRegTab, setReRegTab] = useState<'all' | 'payment' | 'personal' | 'parents' | 'school' | 'docs'>('all');
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [showAllDocPreviews, setShowAllDocPreviews] = useState(false);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [docRejectReason, setDocRejectReason] = useState('');
  const [reRegDecision, setReRegDecision] = useState<'approve' | 'revision'>('approve');
  const [rejectReRegPayment, setRejectReRegPayment] = useState(false);
  const [reRegPaymentAmount, setReRegPaymentAmount] = useState('');
  const [reRegNotes, setReRegNotes] = useState('');
  const [dppPaidVerified, setDppPaidVerified] = useState(false);
  const [dppAmountInput, setDppAmountInput] = useState('');
  const [uniformPaidVerified, setUniformPaidVerified] = useState(false);
  const [uniformAmountInput, setUniformAmountInput] = useState('');
  const [savingSplitPayments, setSavingSplitPayments] = useState(false);

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (meta.query) params.set('stage', meta.query);
      if (waveFilter !== 'all') params.set('wave_id', waveFilter);
      if (waveStageFilter !== 'all') params.set('wave_stage', waveStageFilter);
      if (mode === 'payment' && showHistoryInMode) params.set('include_verified', '1');
      if (mode === 'selection' && showHistoryInMode) params.set('include_rejected', '1');
      const res = await apiFetch(`/api/v1/spmb/applications?${params.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat daftar pendaftar SPMB.');
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : json.data?.data ?? [];
      setApplicants(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, [meta.query, mode, showHistoryInMode, waveFilter, waveStageFilter]);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/v1/public/spmb/schedule', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) {
          setGlobalSchedule(json.data);
        }
      })
      .catch(() => {
        // Optional hint
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch('/api/v1/spmb/waves?limit=100', { credentials: 'include', headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        const rows = Array.isArray(json?.data) ? json.data : json?.data?.data ?? [];
        setWaves(
          rows
            .filter((wave: { id?: string; name?: string }) => wave.id)
            .map((wave: { id: string; name?: string; stage_options?: string[] }) => ({
              id: wave.id,
              name: wave.name || 'Gelombang tanpa nama',
              stage_options: Array.isArray(wave.stage_options) && wave.stage_options.length > 0 ? wave.stage_options : ['Tahap 1', 'Tahap 2', 'Tahap 3'],
            }))
        );
      })
      .catch(() => {
        if (active) setWaves([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const stageCounts = useMemo(() => {
    const stage1 = applicants.filter((i) => i.payment_status !== 'verified' && !i.user_id).length;
    const stage2 = applicants.filter(
      (i) =>
        Boolean(i.user_id) &&
        !['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled', 'rejected'].includes(i.status)
    ).length;
    const stage3 = applicants.filter((i) => ['selected', 're_registration_submitted', 'revision'].includes(i.status) && i.user_id).length;
    const stage4 = applicants.filter((i) => ['accepted_final', 'enrolled'].includes(i.status)).length;
    return { stage1, stage2, stage3, stage4 };
  }, [applicants]);

  const reRegSummary = useMemo(() => {
    const total = applicants.length;
    const submitted = applicants.filter((a) => ['re_registration_submitted', 'accepted_final', 'enrolled'].includes(a.status)).length;
    const notSubmitted = applicants.filter((a) => a.status === 'selected').length;
    const revision = applicants.filter((a) => a.status === 'revision').length;
    const dppVerified = applicants.filter((a) => Boolean(a.re_registration?.dpp_paid_verified)).length;
    const uniformVerified = applicants.filter((a) => Boolean(a.re_registration?.uniform_paid_verified)).length;
    const docsComplete = applicants.filter((a) => {
      const docs = a.documents ?? [];
      return docs.length > 0 && !docs.some((d) => d.status === 'ditolak');
    }).length;
    const threeComplete = applicants.filter((a) => {
      const dppOk = Boolean(a.re_registration?.dpp_paid_verified);
      const uniformOk = globalSchedule?.uniform_enabled === false || Boolean(a.re_registration?.uniform_paid_verified);
      const docs = a.documents ?? [];
      const docsOk = docs.length > 0 && !docs.some((d) => d.status === 'ditolak');
      return dppOk && uniformOk && docsOk && ['re_registration_submitted', 'accepted_final', 'enrolled'].includes(a.status);
    }).length;

    return { total, submitted, notSubmitted, revision, dppVerified, uniformVerified, docsComplete, threeComplete };
  }, [applicants, globalSchedule?.uniform_enabled]);

  const availableWaveStages = useMemo(() => {
    const selectedWave = waves.find((w) => w.id === waveFilter);
    const base = selectedWave?.stage_options ?? waves.flatMap((w) => w.stage_options ?? []);
    const fromApplicants = applicants.map((a) => a.wave_stage).filter((s): s is string => Boolean(s));
    const merged = Array.from(new Set([...(base.length > 0 ? base : ['Tahap 1', 'Tahap 2', 'Tahap 3']), ...fromApplicants]));
    return merged.length > 0 ? merged : ['Tahap 1', 'Tahap 2', 'Tahap 3'];
  }, [waves, waveFilter, applicants]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applicants.filter((item) => {
      if (waveFilter !== 'all' && item.wave_id !== waveFilter && item.wave?.id !== waveFilter) {
        return false;
      }
      if (waveStageFilter === '__unassigned__' && item.wave_stage) {
        return false;
      }
      if (waveStageFilter !== 'all' && waveStageFilter !== '__unassigned__' && item.wave_stage !== waveStageFilter) {
        return false;
      }
      if (programFilter !== 'all' && (item.program_choice ?? 'reguler') !== programFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.full_name} ${item.registration_no} ${item.nisn ?? ''} ${item.nis ?? ''} ${item.origin_school ?? ''} ${item.whatsapp_number ?? ''} ${item.mother_name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (mode === 're_registration' && reRegQuickFilter !== 'all') {
        const dppOk = Boolean(item.re_registration?.dpp_paid_verified);
        const uniformOk = globalSchedule?.uniform_enabled === false || Boolean(item.re_registration?.uniform_paid_verified);
        const docs = item.documents ?? [];
        const docsOk = docs.length > 0 && !docs.some((d) => d.status === 'ditolak');
        if (reRegQuickFilter === 'pending_review' && item.status !== 're_registration_submitted') return false;
        if (reRegQuickFilter === 'not_submitted' && item.status !== 'selected') return false;
        if (reRegQuickFilter === 'revision' && item.status !== 'revision') return false;
        if (reRegQuickFilter === 'complete_3' && !(dppOk && uniformOk && docsOk)) return false;
      }
      if (focused) return true;
      if (stageFilter === 'stage1') return item.payment_status !== 'verified' && !item.user_id;
      if (stageFilter === 'stage2') {
        return (
          Boolean(item.user_id) &&
          !['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled', 'rejected'].includes(item.status)
        );
      }
      if (stageFilter === 'stage3') {
        return ['selected', 're_registration_submitted', 'revision'].includes(item.status) && Boolean(item.user_id);
      }
      if (stageFilter === 'stage4') {
        return ['accepted_final', 'enrolled'].includes(item.status);
      }
      return true;
    });
  }, [
    applicants,
    stageFilter,
    programFilter,
    waveFilter,
    waveStageFilter,
    searchQuery,
    focused,
    mode,
    reRegQuickFilter,
    globalSchedule?.uniform_enabled,
  ]);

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
    setInitialPaymentAmount('');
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
      const parsedAmount =
        initialPaymentAmount.trim() !== '' && !Number.isNaN(Number(initialPaymentAmount))
          ? Number(initialPaymentAmount)
          : undefined;
      const res = await apiFetch(`/api/v1/spmb/applications/${verifyingPayment.id}/issue-account`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          action,
          reject_reason: action === 'reject' ? paymentRejectReason.trim() : null,
          ...(action === 'approve' && parsedAmount !== undefined ? { payment_amount: parsedAmount } : {}),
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

  async function handleExtendDocumentDeadline(item: ApplicantItem) {
    if ((item.document_extension_count ?? 0) >= 1) return;
    setDeadlineBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${item.id}/document-deadline/extend`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memperpanjang batas berkas.');
      setFeedback(json.message ?? 'Batas berkas berhasil diperpanjang.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperpanjang batas berkas.');
    } finally {
      setDeadlineBusyId(null);
    }
  }

  function openSelectionModal(item: ApplicantItem) {
    setEditing(item);
    setExamAt(toLocalDateTimeInput(item.exam_schedule_at));
    setExamLoc(item.exam_location ?? '');
    setInterviewAt(toLocalDateTimeInput(item.interview_schedule_at));
    setInterviewLoc(item.interview_location ?? '');
    setExamScore(item.exam_score !== null && item.exam_score !== undefined ? String(item.exam_score) : '');
    setInterviewScore(item.interview_score !== null && item.interview_score !== undefined ? String(item.interview_score) : '');
    setProgramTestScore(item.program_test_score !== null && item.program_test_score !== undefined ? String(item.program_test_score) : '');
    setFinalSelectionScore(item.final_selection_score !== null && item.final_selection_score !== undefined ? String(item.final_selection_score) : '');
    setSelectionStatus(item.selection_status ?? 'scheduled');
    setSelectionProgramChoice(item.program_choice ?? 'reguler');
    setSelectionNotes(item.selection_notes ?? '');
  }

  function applyGlobalScheduleToSelection() {
    if (!globalSchedule) return;
    if (globalSchedule.exam_date) {
      const time = (globalSchedule.exam_time || '08:00').slice(0, 5);
      setExamAt(`${globalSchedule.exam_date.slice(0, 10)}T${time}`);
    }
    if (globalSchedule.exam_location) {
      setExamLoc(globalSchedule.exam_location);
    }
    if (globalSchedule.interview_date) {
      const time = (globalSchedule.interview_time || '09:00').slice(0, 5);
      setInterviewAt(`${globalSchedule.interview_date.slice(0, 10)}T${time}`);
    }
    if (globalSchedule.interview_location) {
      setInterviewLoc(globalSchedule.interview_location);
    }
  }

  async function handleSaveSelection() {
    if (!editing) return;
    if (selectionStatus === 'scheduled' && editing.documents_summary && !editing.documents_summary.is_complete) {
      const missing = editing.documents_summary.missing_labels.join(', ');
      setError(`Tidak dapat menjadwalkan ujian karena berkas persyaratan ${editing.full_name} belum lengkap${missing ? ` (${missing})` : ''}.`);
      return;
    }
    setBusyId(editing.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${editing.id}/selection-stage`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          exam_schedule_at: fromLocalDateTimeInput(examAt),
          exam_location: examLoc || null,
          interview_schedule_at: fromLocalDateTimeInput(interviewAt),
          interview_location: interviewLoc || null,
          exam_score: examScore.trim() !== '' ? Number(examScore) : null,
          interview_score: interviewScore.trim() !== '' ? Number(interviewScore) : null,
          program_test_score: programTestScore.trim() !== '' ? Number(programTestScore) : null,
          final_selection_score: finalSelectionScore.trim() !== '' ? Number(finalSelectionScore) : null,
          selection_status: selectionStatus,
          program_choice: selectionProgramChoice,
          selection_notes: selectionNotes || null,
          ...(selectionStatus === 'scheduled' ? { enforce_complete_documents: true } : {}),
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
      setFeedback(json.message ?? 'Keputusan hasil seleksi berhasil diperbarui.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal & hasil seleksi.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleExportSelectionTemplate(format: 'xlsx' | 'csv' = 'xlsx') {
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('format', format);
      if (waveFilter !== 'all') params.set('wave_id', waveFilter);
      if (waveStageFilter !== 'all') params.set('wave_stage', waveStageFilter);
      const query = params.toString();
      const res = await apiFetch(`/api/v1/spmb/selection-stage/template${query ? `?${query}` : ''}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Gagal mengunduh template kelulusan.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `template-hasil-seleksi-spmb-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh template kelulusan.');
    }
  }

  async function handleExportReRegistration() {
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('format', 'xlsx');
      if (waveFilter !== 'all') params.set('wave_id', waveFilter);
      if (waveStageFilter !== 'all') params.set('wave_stage', waveStageFilter);
      const query = params.toString();
      const res = await apiFetch(`/api/v1/spmb/re-registration/export${query ? `?${query}` : ''}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Gagal mengunduh rekap daftar ulang.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rekap-daftar-ulang-spmb-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh rekap daftar ulang.');
    }
  }

  async function handleExportStage(stage: 'all' | Exclude<WorkspaceMode, 'all' | 'wave_stages'>) {
    const stageName = stage === 'payment' ? 'payment' : stage === 'selection' ? 'selection' : stage;
    setError(null);
    try {
      const params = new URLSearchParams({ stage: stageName });
      params.set('format', 'xlsx');
      if (waveFilter !== 'all') params.set('wave_id', waveFilter);
      if (waveStageFilter !== 'all') params.set('wave_stage', waveStageFilter);
      const res = await apiFetch(`/api/v1/spmb/exports/applications?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Gagal mengunduh rekap tahap SPMB.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rekap-spmb-${stageName}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh rekap tahap SPMB.');
    }
  }

  async function handleBulkClassifyWaveStage() {
    if (selectedIds.length === 0) return;
    if (!bulkClassifyWaveId && !bulkClassifyWaveStage) {
      setError('Pilih Gelombang dan/atau Tahap tujuan klasifikasi terlebih dahulu.');
      return;
    }

    setBulkBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/spmb/applications/classify-wave-stage', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          applicant_ids: selectedIds,
          wave_id: bulkClassifyWaveId || null,
          wave_stage: bulkClassifyWaveStage === '__clear__' ? null : bulkClassifyWaveStage || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.message || 'Gagal mengklasifikasikan tahap pendaftar.');
      setFeedback(json?.message || `Berhasil mengklasifikasikan ${selectedIds.length} pendaftar.`);
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengklasifikasikan tahap pendaftar.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function submitBulkSelectionItems(
    items: Array<{
      applicant_id: string;
      selection_status: string;
      program_choice?: string | null;
      selection_notes?: string | null;
      exam_schedule_at?: string | null;
      exam_location?: string | null;
      interview_schedule_at?: string | null;
      interview_location?: string | null;
    }>
  ) {
    setBulkBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const hasScheduled = items.some((i) => i.selection_status === 'scheduled');
      const res = await apiFetch('/api/v1/spmb/selection-stage/bulk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          items,
          ...(hasScheduled ? { enforce_complete_documents: true } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menerapkan hasil seleksi massal.');
      const skippedItems: Array<{ registration_no?: string; reason?: string }> = Array.isArray(json.data?.skipped) ? json.data.skipped : [];
      if ((json.data?.updated_count ?? 0) === 0 && skippedItems.length > 0) {
        throw new Error(skippedItems[0]?.reason ?? 'Tidak ada pendaftar yang memenuhi syarat penjadwalan.');
      }
      const skippedSuffix = skippedItems.length > 0
        ? ` (${skippedItems.length} pendaftar dilewati karena berkas/syarat belum lengkap)`
        : '';
      setFeedback((json.message ?? `Berhasil memperbarui ${json.data?.updated_count ?? items.length} pendaftar.`) + skippedSuffix);
      if (Array.isArray(json.data?.updated) && json.data.updated.length > 0) {
        setBulkWaResults(json.data.updated);
      }
      setSelectedIds([]);
      setBulkProgramChoice('');
      setImportModalOpen(false);
      setImportPreview(null);
      setImportError(null);
      await fetchApplicants();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menerapkan hasil seleksi massal.';
      setError(msg);
      if (importModalOpen) setImportError(msg);
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDirectDecision(status: 'passed' | 'failed') {
    if (selectedIds.length === 0) return;
    await submitBulkSelectionItems(
      selectedIds.map((id) => ({
        applicant_id: id,
        selection_status: status,
        ...(bulkProgramChoice ? { program_choice: bulkProgramChoice } : {}),
      }))
    );
  }

  function handleCopyGlobalToBulkSchedule() {
    if (!globalSchedule) return;
    if (globalSchedule.exam_date) {
      const time = (globalSchedule.exam_time || '08:00').slice(0, 5);
      setBulkExamAt(`${globalSchedule.exam_date.slice(0, 10)}T${time}`);
    }
    if (globalSchedule.exam_location) setBulkExamLoc(globalSchedule.exam_location);
    if (globalSchedule.interview_date) {
      const time = (globalSchedule.interview_time || '09:00').slice(0, 5);
      setBulkInterviewAt(`${globalSchedule.interview_date.slice(0, 10)}T${time}`);
    }
    if (globalSchedule.interview_location) setBulkInterviewLoc(globalSchedule.interview_location);
  }

  async function handleBulkInterviewSchedule() {
    if (selectedIds.length === 0) return;
    const hasExam = Boolean(bulkExamAt);
    const hasInterview = Boolean(bulkInterviewAt);
    if (!hasExam && !hasInterview) {
      setError('Isi minimal salah satu waktu Ujian atau Wawancara terlebih dahulu.');
      return;
    }
    if (hasExam && !bulkExamLoc.trim()) {
      setError('Isi lokasi ujian massal terlebih dahulu.');
      return;
    }
    if (hasInterview && !bulkInterviewLoc.trim()) {
      setError('Isi lokasi wawancara massal terlebih dahulu.');
      return;
    }
    await submitBulkSelectionItems(
      selectedIds.map((applicant_id) => ({
        applicant_id,
        selection_status: 'scheduled',
        ...(hasExam ? { exam_schedule_at: fromLocalDateTimeInput(bulkExamAt), exam_location: bulkExamLoc.trim() } : {}),
        ...(hasInterview ? { interview_schedule_at: fromLocalDateTimeInput(bulkInterviewAt), interview_location: bulkInterviewLoc.trim() } : {}),
      }))
    );
    setBulkExamAt('');
    setBulkExamLoc('');
    setBulkInterviewAt('');
    setBulkInterviewLoc('');
  }

  function isRowBulkSelectable(item: ApplicantItem): boolean {
    const payKey = item.payment_status || (item.user_id ? 'verified' : 'pending');
    const isPaymentVerified = payKey === 'verified' || Boolean(item.user_id);
    return (
      mode === 'wave_stages' ||
      mode === 'payment' ||
      mode === 'activation' ||
      mode === 're_registration' ||
      (isPaymentVerified && !['accepted_final', 'enrolled'].includes(item.status))
    );
  }

  function handleSelectFirstN(limitCount: number) {
    const eligible = filtered.filter(isRowBulkSelectable).slice(0, limitCount).map((a) => a.id);
    setSelectedIds(eligible);
  }

  async function handleBulkApproveReRegistration() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/spmb/applications/bulk-reregistration-verify', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ applicant_ids: selectedIds, decision: 'approve' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyetujui daftar ulang secara massal.');
      const items = Array.isArray(json.data?.items) ? json.data.items : [];
      setBulkGenericWaList(
        items.map((item: { applicant_id: string; full_name?: string; registration_no: string; whatsapp_url?: string | null; wa_status?: string }) => ({
          id: item.applicant_id,
          title: item.full_name ?? item.registration_no,
          subtitle: `No. ${item.registration_no} • Daftar Ulang Disetujui`,
          whatsapp_url: item.whatsapp_url ?? null,
          wa_status: item.wa_status,
        }))
      );
      const skipped = Number(json.data?.skipped_count ?? 0);
      setFeedback(
        (json.message ?? `Berhasil menyetujui daftar ulang ${items.length} pendaftar.`) +
          (skipped > 0 ? ` (${skipped} dilewati — periksa status berkas ditolak)` : '')
      );
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui daftar ulang massal.');
    } finally {
      setBulkBusy(false);
    }
  }

  function openVaBlastModal() {
    setError(null);
    setVaBlastLink(globalSchedule?.dpp_va_portal_url ?? '');
    setVaBlastNotes(globalSchedule?.dpp_fee_note ?? '');
    setVaBlastSyncDashboard(true);
    setVaBlastModalOpen(true);
  }

  async function handleSubmitVaBlast() {
    if (selectedIds.length === 0) return;
    if (!vaBlastLink.trim()) {
      setError('Masukkan link atau nomor VA Daftar Ulang terlebih dahulu.');
      return;
    }
    setVaBlastBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/spmb/applications/bulk-va-blast', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          applicant_ids: selectedIds,
          va_link: vaBlastLink.trim(),
          notes: vaBlastNotes.trim() || null,
          sync_to_dashboard: vaBlastSyncDashboard,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memproses WA Blast Link VA Daftar Ulang.');
      const items = Array.isArray(json.data?.items) ? json.data.items : [];
      setBulkGenericWaList(
        items.map((item: { applicant_id: string; full_name?: string; registration_no: string; whatsapp_url?: string | null; wa_status?: string }) => ({
          id: `${item.applicant_id}-va`,
          title: item.full_name ?? item.registration_no,
          subtitle: `No. ${item.registration_no} • VA Daftar Ulang`,
          whatsapp_url: item.whatsapp_url ?? null,
          wa_status: item.wa_status,
        }))
      );
      setVaBlastModalOpen(false);
      setFeedback(json.message ?? `WA Blast Link VA diproses untuk ${items.length} peserta.`);
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim WA Blast Link VA.');
    } finally {
      setVaBlastBusy(false);
    }
  }

  async function handleBulkIssueAccounts() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/spmb/applications/bulk-issue-account', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ applicant_ids: selectedIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menerbitkan & mengirim akun massal.');
      const items = Array.isArray(json.data?.items) ? json.data.items : [];
      setBulkGenericWaList(
        items.map((item: { applicant_id: string; full_name?: string; registration_no: string; username?: string; password?: string; whatsapp_url?: string | null; wa_status?: string }) => ({
          id: item.applicant_id,
          title: item.full_name ?? item.registration_no,
          subtitle: `No. ${item.registration_no} • Akun: ${item.username ?? '-'}`,
          whatsapp_url: item.whatsapp_url ?? null,
          wa_status: item.wa_status,
        }))
      );
      setFeedback(json.message ?? `Berhasil menerbitkan ${items.length} akun calon murid.`);
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menerbitkan akun massal.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkEnrollAndSend() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/v1/spmb/applications/bulk-enroll', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ applicant_ids: selectedIds, resend_if_enrolled: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memproses aktivasi & kirim akun massal.');
      const items = Array.isArray(json.data?.items) ? json.data.items : [];
      const waEntries: GenericWaDispatchItem[] = [];
      for (const item of items) {
        const stu = item.credentials?.student;
        const gua = item.credentials?.guardian;
        if (stu) {
          waEntries.push({
            id: `${item.applicant_id}-stu`,
            title: `${item.full_name ?? item.registration_no} (Akun Siswa)`,
            subtitle: `NIS: ${stu.nis ?? item.student?.nis ?? '-'} • NISN: ${stu.username ?? '-'}`,
            whatsapp_url: stu.whatsapp_url ?? null,
            wa_status: stu.wa_status,
          });
        }
        if (gua) {
          waEntries.push({
            id: `${item.applicant_id}-gua`,
            title: `${gua.full_name ?? 'Orang Tua'} (Wali ${item.full_name ?? ''})`,
            subtitle: `Username: ${gua.username ?? '-'}`,
            whatsapp_url: gua.whatsapp_url ?? null,
            wa_status: gua.wa_status,
          });
        }
      }
      setBulkGenericWaList(waEntries);
      setFeedback(
        `Selesai memproses ${json.data?.processed_count ?? items.length} pendaftar` +
          (json.data?.skipped_count ? ` (${json.data.skipped_count} dilewati).` : '.')
      );
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses aktivasi massal.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function handlePreviewSelectionImport() {
    setImportLoading(true);
    setError(null);
    setImportError(null);
    setImportPreview(null);
    try {
      let res: Response;
      if (importSourceMode === 'file') {
        if (!importFile) throw new Error('Silakan pilih berkas Excel (.xlsx), CSV (.csv), atau Word (.docx) terlebih dahulu.');
        const fd = new FormData();
        fd.append('file', importFile);
        res = await apiFetch('/api/v1/spmb/selection-stage/import-preview', {
          method: 'POST',
          credentials: 'include',
          body: fd,
        });
      } else {
        if (!importSheetUrl.trim()) throw new Error('Masukkan tautan Google Sheet terlebih dahulu.');
        res = await apiFetch('/api/v1/spmb/selection-stage/import-preview', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ sheet_url: importSheetUrl.trim() }),
        });
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal membaca berkas / sheet hasil seleksi.');
      setImportPreview(json.data ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses pratinjau impor.';
      setImportError(msg);
    } finally {
      setImportLoading(false);
    }
  }

  async function handleApplyImportPreview() {
    if (!importPreview) return;
    const readyItems = importPreview.rows
      .filter((r) => r.match_status === 'ready' && r.applicant_id && r.new_selection_status)
      .map((r) => ({
        applicant_id: r.applicant_id as string,
        selection_status: r.new_selection_status as string,
        program_choice: r.new_program_choice,
        selection_notes: r.notes,
      }));
    if (readyItems.length === 0) {
      setError('Tidak ada baris valid yang siap diterapkan.');
      return;
    }
    await submitBulkSelectionItems(readyItems);
  }

  async function openReRegModal(item: ApplicantItem) {
    setVerifyingReReg(item);
    setReRegDetail(null);
    setReRegDetailError(null);
    setReRegTab('all');
    setPreviewDocId(null);
    setShowAllDocPreviews(false);
    setRejectingDocId(null);
    setDocRejectReason('');
    setReRegDecision('approve');
    setRejectReRegPayment(false);
    setReRegPaymentAmount(
      item.re_registration?.payment_amount !== null && item.re_registration?.payment_amount !== undefined
        ? String(item.re_registration.payment_amount)
        : ''
    );
    setReRegNotes(item.re_registration?.notes ?? '');
    setDppPaidVerified(Boolean(item.re_registration?.dpp_paid_verified));
    setDppAmountInput(
      item.re_registration?.dpp_amount !== null && item.re_registration?.dpp_amount !== undefined
        ? String(item.re_registration.dpp_amount)
        : ''
    );
    setUniformPaidVerified(Boolean(item.re_registration?.uniform_paid_verified));
    setUniformAmountInput(
      item.re_registration?.uniform_amount !== null && item.re_registration?.uniform_amount !== undefined
        ? String(item.re_registration.uniform_amount)
        : ''
    );
    setReRegDetailLoading(true);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${item.id}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        const detail: ApplicantDetailData | null = json.data ?? null;
        setReRegDetail(detail);
        if (detail?.re_registration) {
          setDppPaidVerified(Boolean(detail.re_registration.dpp_paid_verified));
          if (detail.re_registration.dpp_amount != null) {
            setDppAmountInput(String(detail.re_registration.dpp_amount));
          }
          setUniformPaidVerified(Boolean(detail.re_registration.uniform_paid_verified));
          if (detail.re_registration.uniform_amount != null) {
            setUniformAmountInput(String(detail.re_registration.uniform_amount));
          }
        }
      } else {
        setReRegDetailError('Gagal memuat detail lengkap pendaftar. Menampilkan data ringkas.');
      }
    } catch {
      setReRegDetailError('Koneksi terputus saat memuat detail pendaftar. Menampilkan data ringkas.');
    } finally {
      setReRegDetailLoading(false);
    }
  }

  async function handleVerifyIndividualDocument(documentId: string, status: 'valid' | 'ditolak') {
    if (status === 'ditolak' && !docRejectReason.trim()) {
      setError('Alasan penolakan berkas wajib diisi.');
      return;
    }

    setDocBusyId(documentId);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/documents/${documentId}/verify`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          status,
          reject_reason: status === 'ditolak' ? docRejectReason.trim() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? json?.message ?? 'Gagal memverifikasi berkas.');
      }

      const updatedDoc = json.data;
      setReRegDetail((prev) =>
        prev
          ? {
              ...prev,
              documents: (prev.documents ?? []).map((doc) =>
                doc.id === documentId
                  ? {
                      ...doc,
                      status: updatedDoc?.status ?? status,
                      reject_reason: updatedDoc?.reject_reason ?? (status === 'ditolak' ? docRejectReason.trim() : null),
                    }
                  : doc
              ),
            }
          : prev
      );
      setApplicants((prev) =>
        prev.map((app) =>
          app.id === verifyingReReg?.id
            ? {
                ...app,
                documents: (app.documents ?? []).map((doc) =>
                  doc.id === documentId ? { ...doc, status: updatedDoc?.status ?? status } : doc
                ),
              }
            : app
        )
      );
      if (status === 'ditolak') {
        setRejectingDocId(null);
        setDocRejectReason('');
        setReRegDecision('revision');
      }
      setFeedback(
        status === 'valid'
          ? 'Berkas dokumen ditandai Valid.'
          : 'Berkas dokumen ditandai Ditolak. Anda dapat melanjutkan ke status Revisi daftar ulang.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi berkas dokumen.');
    } finally {
      setDocBusyId(null);
    }
  }

  async function handleVerifyReRegistration() {
    if (!verifyingReReg) return;
    setBusyId(verifyingReReg.id);
    setError(null);
    setFeedback(null);
    try {
      const parsedAmount =
        reRegPaymentAmount.trim() !== '' && !Number.isNaN(Number(reRegPaymentAmount))
          ? Number(reRegPaymentAmount)
          : undefined;
      const res = await apiFetch(`/api/v1/spmb/applications/${verifyingReReg.id}/re-registration/verify`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          decision: reRegDecision,
          reject_payment: reRegDecision === 'revision' ? rejectReRegPayment : false,
          ...(reRegDecision === 'approve' && parsedAmount !== undefined ? { payment_amount: parsedAmount } : {}),
          dpp_paid_verified: reRegDecision === 'approve' ? true : dppPaidVerified,
          uniform_paid_verified: uniformPaidVerified,
          notes: reRegNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memverifikasi daftar ulang.');
      const wa = json.data?.whatsapp_notification;
      if (wa?.whatsapp_url) {
        setSelectionWaInfo({
          title:
            reRegDecision === 'approve'
              ? `Daftar Ulang ${verifyingReReg.full_name} Disetujui`
              : `Permintaan Revisi Daftar Ulang ${verifyingReReg.full_name}`,
          full_name: verifyingReReg.full_name,
          selection_status: reRegDecision,
          final_score: null,
          whatsapp_url: wa.whatsapp_url,
          wa_status: wa.wa_status,
        });
      }
      setVerifyingReReg(null);
      setFeedback(json.message ?? 'Verifikasi daftar ulang berhasil.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi daftar ulang.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSplitPayments() {
    if (!verifyingReReg) return;
    setSavingSplitPayments(true);
    setError(null);
    setFeedback(null);
    try {
      const parsedDpp =
        dppAmountInput.trim() !== '' && !Number.isNaN(Number(dppAmountInput)) ? Number(dppAmountInput) : undefined;
      const parsedUniform =
        uniformAmountInput.trim() !== '' && !Number.isNaN(Number(uniformAmountInput)) ? Number(uniformAmountInput) : undefined;

      const res = await apiFetch(`/api/v1/spmb/applications/${verifyingReReg.id}/re-registration-payments`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          dpp_paid_verified: true,
          ...(parsedDpp !== undefined ? { dpp_amount: parsedDpp } : {}),
          uniform_paid_verified: uniformPaidVerified,
          ...(parsedUniform !== undefined ? { uniform_amount: parsedUniform } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan verifikasi pembayaran Daftar Ulang & Seragam.');
      const updatedReReg = json.data?.re_registration;
      if (updatedReReg) {
        setReRegDetail((prev) => (prev ? { ...prev, re_registration: updatedReReg } : prev));
        setVerifyingReReg((prev) => (prev ? { ...prev, re_registration: updatedReReg } : prev));
      }
      setFeedback('Status pembayaran Daftar Ulang & Seragam diperbarui. Kwitansi digital otomatis tersedia di akun orang tua.');
      const waPay = json.data?.whatsapp_notification;
      if (waPay?.whatsapp_url) {
        setSelectionWaInfo({
          title: `Kwitansi Digital ${verifyingReReg.full_name}`,
          full_name: verifyingReReg.full_name,
          selection_status: 'approved_receipts',
          final_score: null,
          whatsapp_url: waPay.whatsapp_url,
          wa_status: waPay.wa_status,
        });
      }
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan verifikasi pembayaran.');
    } finally {
      setSavingSplitPayments(false);
    }
  }

  async function handleActivateAndEnroll(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${applicantId}/enroll`, {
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

  async function handleResendPortalAccounts(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${applicantId}/send-portal-accounts`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyiapkan pengiriman akun WA.');
      setEnrolledInfo({
        nis: json.data?.student?.nis,
        student: json.data?.credentials?.student,
        guardian: json.data?.credentials?.guardian,
      });
      setFeedback(json.message ?? 'Kredensial akun belajar siswa & akun orang tua siap dikirim via WhatsApp.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyiapkan pengiriman akun WA.');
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

      {/* Dashboard Ringkas Daftar Ulang: 1 Layar untuk Verifikasi 3 Hal */}
      {mode === 're_registration' && (
        <div className="space-y-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-blue-50/60 p-4 shadow-xs">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status Pengiriman Data</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {reRegSummary.submitted} <span className="text-xs font-medium text-slate-500">/ {reRegSummary.total} Terkirim</span>
              </p>
              <p className="mt-0.5 text-[11px] text-amber-700">
                Belum kirim: {reRegSummary.notSubmitted} • Revisi: {reRegSummary.revision}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-800">1. Pembayaran Daftar Ulang</p>
              <p className="mt-1 text-2xl font-bold text-blue-950">{reRegSummary.dppVerified}</p>
              <p className="mt-0.5 text-[11px] text-blue-700">Lunas &amp; kwitansi daftar ulang terbit</p>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">2. Pembayaran Seragam</p>
              <p className="mt-1 text-2xl font-bold text-teal-950">{reRegSummary.uniformVerified}</p>
              <p className="mt-0.5 text-[11px] text-teal-700">Lunas &amp; kwitansi Seragam terbit</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">3. Berkas &amp; 3 Hal Lengkap</p>
              <p className="mt-1 text-2xl font-bold text-emerald-950">{reRegSummary.threeComplete}</p>
              <p className="mt-0.5 text-[11px] text-emerald-700">Berkas valid: {reRegSummary.docsComplete} pendaftar</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `Semua (${reRegSummary.total})` },
              { id: 'pending_review', label: `Perlu Verifikasi (${applicants.filter((a) => a.status === 're_registration_submitted').length})` },
              { id: 'not_submitted', label: `Belum Kirim (${reRegSummary.notSubmitted})` },
              { id: 'revision', label: `Revisi (${reRegSummary.revision})` },
              { id: 'complete_3', label: `3 Hal Lengkap (${reRegSummary.threeComplete})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setReRegQuickFilter(pill.id as typeof reRegQuickFilter)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  reRegQuickFilter === pill.id
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            ))}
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

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Gelombang SPMB"
            value={waveFilter}
            onChange={(e) => setWaveFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Gelombang</option>
            {waves.map((wave) => (
              <option key={wave.id} value={wave.id}>{wave.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter Tahap Gelombang"
            value={waveStageFilter}
            onChange={(e) => setWaveStageFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Tahap</option>
            {availableWaveStages.map((stageLabel) => (
              <option key={stageLabel} value={stageLabel}>{stageLabel}</option>
            ))}
            <option value="__unassigned__">Belum Diklasifikasi</option>
          </select>
          <select
            aria-label="Filter Program SPMB"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Program</option>
            <option value="reguler">Reguler</option>
            <option value="icp">ICP</option>
            <option value="tahfidz">Tahfiz</option>
            <option value="inklusi">Inklusi</option>
          </select>

          {(mode === 'payment' || mode === 'selection') && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={showHistoryInMode}
                onChange={(e) => setShowHistoryInMode(e.target.checked)}
              />
              <span>
                {mode === 'payment'
                  ? 'Tampilkan yang sudah terverifikasi'
                  : 'Tampilkan juga yang tidak lulus'}
              </span>
            </label>
          )}

          {(mode === 'selection' || mode === 'all') && (
            <>
              <button
                type="button"
                onClick={() => handleExportSelectionTemplate('xlsx')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Unduh Template Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportPreview(null);
                  setImportError(null);
                  setImportModalOpen(true);
                }}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Impor / Link Rekap Kelulusan
              </button>
            </>
          )}

          {(mode === 're_registration' || mode === 'all') && (
            <button
              type="button"
              onClick={handleExportReRegistration}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Ekspor Rekap Daftar Ulang
            </button>
          )}

          <button
            type="button"
            onClick={() => handleExportStage(mode === 'all' || mode === 'wave_stages' ? 'all' : mode)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {mode === 'all' || mode === 'wave_stages' ? 'Ekspor Excel (Filter Ini)' : 'Ekspor Rekap Tahap Ini'}
          </button>

          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewLayout('table')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewLayout === 'table' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Tabel Ringkas
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('spreadsheet')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewLayout === 'spreadsheet' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Monitoring Spreadsheet
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
            <span className="text-[11px] font-medium text-slate-500">Pilih Cepat:</span>
            <button
              type="button"
              onClick={() => handleSelectFirstN(25)}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              25 Siswa
            </button>
            <button
              type="button"
              onClick={() => handleSelectFirstN(50)}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              50 Siswa
            </button>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, no. 3599-..., NISN, sekolah..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:w-72"
          />
        </div>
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
                : 'Pembayaran Diverifikasi — Akun Calon Murid Siap Dikirim via WhatsApp'}
            </h2>
            <button onClick={() => setIssuedInfo(null)} className="text-xs underline">Tutup</button>
          </div>
          {issuedInfo.action !== 'reject' && (
            <p className="text-sm text-emerald-900">
              Email/Login: <span className="font-mono font-bold">{issuedInfo.email}</span>
              <CopyCredentialButton value={issuedInfo.email} label="Salin Email" /> • Password:{' '}
              <span className="font-mono font-bold">{issuedInfo.password}</span>
              <CopyCredentialButton value={issuedInfo.password} label="Salin Sandi" /> • Gateway:{' '}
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
              Kirim / Buka WhatsApp Calon Murid
            </a>
          )}
        </div>
      )}

      {/* Banner WA Hasil Seleksi / Daftar Ulang */}
      {selectionWaInfo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-blue-900">
            <p className="font-bold">
              {selectionWaInfo.title
                ? selectionWaInfo.title
                : `Nilai & Status Seleksi ${selectionWaInfo.full_name} Tersimpan (Nilai Akhir: ${formatScore(selectionWaInfo.final_score)})`}
            </p>
            <p className="mt-0.5 text-blue-800">
              Status WA Gateway: <strong>{selectionWaInfo.wa_status ?? 'manual'}</strong>
              {!selectionWaInfo.title ? ' (pesan WA tidak menampilkan angka nilai demi privasi).' : '.'}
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
              Aktivasi Selesai! Murid Resmi Terdaftar (NIS: {enrolledInfo.nis ?? '-'})
            </h2>
            <button onClick={() => setEnrolledInfo(null)} className="text-xs text-blue-800 underline">Tutup</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {enrolledInfo.student && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Belajar Resmi Murid</p>
                <p>NIS: <span className="font-mono font-semibold text-slate-800">{enrolledInfo.student.nis ?? enrolledInfo.nis ?? '-'}</span></p>
                <p>Username (NISN): <span className="font-mono font-bold text-blue-700">{enrolledInfo.student.username}</span><CopyCredentialButton value={enrolledInfo.student.username} /></p>
                <p>Email Portal: <span className="font-mono text-slate-700">{enrolledInfo.student.email || '-'}</span></p>
                {enrolledInfo.student.password ? (
                  <p>Password Awal Acak: <span className="font-mono font-semibold">{enrolledInfo.student.password}</span><CopyCredentialButton value={enrolledInfo.student.password} /> <span className="text-slate-400">(bisa diganti murid)</span></p>
                ) : (
                  <p className="text-[11px] text-slate-500">Password tidak diubah. Klik &quot;Kirim Akun WA (Murid &amp; Ortu)&quot; bila ingin menerbitkan password baru.</p>
                )}
                <p>No. WA Murid: <span className="font-mono">{enrolledInfo.student.whatsapp_number || '-'}</span></p>
                {enrolledInfo.student.whatsapp_url && (
                  <a href={enrolledInfo.student.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
                    Kirim Akun Belajar Murid via WA
                  </a>
                )}
              </div>
            )}
            {enrolledInfo.guardian && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Portal Orang Tua Utama ({enrolledInfo.guardian.full_name})</p>
                <p>Username (No. WA): <span className="font-mono font-bold text-blue-700">{enrolledInfo.guardian.username}</span><CopyCredentialButton value={enrolledInfo.guardian.username} /></p>
                <p>Email Portal: <span className="font-mono text-slate-700">{enrolledInfo.guardian.email || '-'}</span></p>
                {enrolledInfo.guardian.password ? (
                  <p>Password Awal Acak: <span className="font-mono font-semibold">{enrolledInfo.guardian.password}</span><CopyCredentialButton value={enrolledInfo.guardian.password} /> <span className="text-slate-400">(bisa diganti ortu)</span></p>
                ) : (
                  <p className="text-[11px] text-slate-500">Gunakan &quot;Kirim Akun WA&quot; untuk reset sandi awal baru.</p>
                )}
                <p>No. WA Orang Tua: <span className="font-mono">{enrolledInfo.guardian.whatsapp_number || '-'}</span></p>
                {enrolledInfo.guardian.whatsapp_url && (
                  <a href={enrolledInfo.guardian.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">
                    Kirim Akun Orang Tua via WA
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {bulkGenericWaList && bulkGenericWaList.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-emerald-950">
              Antrean Kirim Massal WhatsApp ({bulkGenericWaList.length} pesan siap)
            </p>
            <button type="button" onClick={() => setBulkGenericWaList(null)} className="text-xs text-emerald-800 underline">
              Tutup
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {bulkGenericWaList.map((row) => (
              <div key={row.id} className="flex items-center justify-between rounded-lg border border-emerald-100 bg-white px-2.5 py-1.5 text-xs">
                <div className="truncate pr-2">
                  <span className="font-semibold text-slate-800">{row.title}</span>
                  <span className="block text-[10px] text-slate-500">{row.subtitle}</span>
                  <span className="block text-[10px] text-emerald-700">
                    {row.wa_status === 'sent' ? 'Terkirim otomatis gateway' : 'Siap kirim lewat WhatsApp'}
                  </span>
                </div>
                {row.whatsapp_url && (
                  <a
                    href={row.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                  >
                    WA
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {bulkWaResults && bulkWaResults.length > 0 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-indigo-950">
              Hasil Seleksi Massal Tersimpan ({bulkWaResults.length} pendaftar) — Kirim Pengumuman via WhatsApp
            </p>
            <button type="button" onClick={() => setBulkWaResults(null)} className="text-xs text-indigo-700 underline">
              Tutup
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {bulkWaResults.map((row) => (
              <div key={row.applicant_id} className="flex items-center justify-between rounded-lg border border-indigo-100 bg-white px-2.5 py-1.5 text-xs">
                <div className="truncate pr-2">
                  <span className="font-semibold text-slate-800">{row.full_name}</span>
                  <span className="block text-[10px] text-slate-500">
                    {row.selection_status === 'passed' ? 'LULUS' : row.selection_status === 'failed' ? 'TIDAK DITERIMA' : row.selection_status} • {row.program_label}
                  </span>
                </div>
                {row.whatsapp_url && (
                  <a
                    href={row.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                  >
                    WA
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'payment' && selectedIds.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-emerald-950">
            {selectedIds.length} pendaftar dipilih (Tahap 1 • Pembayaran &amp; Kirim Akun Massal)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkIssueAccounts}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Verifikasi &amp; Kirim Akun Massal ({selectedIds.length})
            </button>
            <button type="button" onClick={() => setSelectedIds([])} className="text-xs text-slate-600 underline">
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {mode === 'activation' && selectedIds.length > 0 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-indigo-950">
            {selectedIds.length} murid dipilih (Tahap 4 • Aktivasi &amp; Kirim Massal Akun Sekolah)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkEnrollAndSend}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Aktivasi &amp; Kirim Akun Massal ({selectedIds.length})
            </button>
            <button type="button" onClick={() => setSelectedIds([])} className="text-xs text-slate-600 underline">
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {mode === 're_registration' && selectedIds.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-amber-950">
            {selectedIds.length} calon murid dipilih (Tahap 3 • Setujui Daftar Ulang Massal)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={openVaBlastModal}
              className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              Kirim Link VA Daftar Ulang ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkApproveReRegistration}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Setujui Daftar Ulang Massal ({selectedIds.length})
            </button>
            <button type="button" onClick={() => setSelectedIds([])} className="text-xs text-slate-600 underline">
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {(mode === 'selection' || mode === 'all' || mode === 'wave_stages') && selectedIds.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-blue-950">
            {selectedIds.length} pendaftar dipilih untuk aksi massal
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih Gelombang Klasifikasi Massal"
              value={bulkClassifyWaveId}
              onChange={(e) => setBulkClassifyWaveId(e.target.value)}
              className="rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">Pertahankan Gelombang Saat Ini</option>
              {waves.map((wave) => (
                <option key={wave.id} value={wave.id}>{wave.name}</option>
              ))}
            </select>
            <select
              aria-label="Pilih Tahap Klasifikasi Massal"
              value={bulkClassifyWaveStage}
              onChange={(e) => setBulkClassifyWaveStage(e.target.value)}
              className="rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">Pilih Tahap (mis. Tahap 1)</option>
              {availableWaveStages.map((stageLabel) => (
                <option key={stageLabel} value={stageLabel}>{stageLabel}</option>
              ))}
              <option value="__clear__">Kosongkan Tahap</option>
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkClassifyWaveStage}
              className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              Klasifikasikan Tahap ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={openVaBlastModal}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              Kirim Link VA Daftar Ulang ({selectedIds.length})
            </button>
            {(mode === 'selection' || mode === 'all') && (
              <>
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-blue-200 bg-white/90 px-2.5 py-1.5">
                  <span className="text-[11px] font-bold text-slate-700">Ujian:</span>
                  <input
                    type="datetime-local"
                    aria-label="Waktu ujian massal"
                    value={bulkExamAt}
                    onChange={(e) => setBulkExamAt(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                  />
                  <input
                    type="text"
                    aria-label="Lokasi ujian massal"
                    placeholder="Lokasi ujian"
                    value={bulkExamLoc}
                    onChange={(e) => setBulkExamLoc(e.target.value)}
                    className="w-32 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                  />
                  <span className="ml-1 text-[11px] font-bold text-slate-700">Wawancara:</span>
                  <input
                    type="datetime-local"
                    aria-label="Waktu wawancara massal"
                    value={bulkInterviewAt}
                    onChange={(e) => setBulkInterviewAt(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                  />
                  <input
                    type="text"
                    aria-label="Lokasi wawancara massal"
                    placeholder="Lokasi wawancara"
                    value={bulkInterviewLoc}
                    onChange={(e) => setBulkInterviewLoc(e.target.value)}
                    className="w-32 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                  />
                  {globalSchedule && (
                    <button
                      type="button"
                      onClick={handleCopyGlobalToBulkSchedule}
                      className="rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                    >
                      Salin Jadwal Umum
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={handleBulkInterviewSchedule}
                    className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Jadwalkan Ujian &amp; Wawancara ({selectedIds.length})
                  </button>
                </div>
                <select
                  aria-label="Program Diterima Massal"
                  value={bulkProgramChoice}
                  onChange={(e) => setBulkProgramChoice(e.target.value)}
                  className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">Pertahankan Program Pilihan Awal</option>
                  <option value="reguler">Tetapkan Program: Reguler</option>
                  <option value="tahfidz">Tetapkan Program: Tahfiz</option>
                  <option value="icp">Tetapkan Program: ICP</option>
                  <option value="inklusi">Tetapkan Program: Inklusi</option>
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => handleBulkDirectDecision('passed')}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Tetapkan Lulus ({selectedIds.length})
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => handleBulkDirectDecision('failed')}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Tidak Diterima ({selectedIds.length})
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-600 underline"
            >
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {/* Tabel Pendaftar / Monitoring Spreadsheet 1 Layar */}
      {viewLayout === 'spreadsheet' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white shadow-sm">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-900 text-[11px] font-semibold uppercase tracking-wide text-white">
              <tr>
                <th className="sticky left-0 z-20 w-10 border border-slate-700 bg-slate-900 px-2.5 py-2.5 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua baris spreadsheet"
                    checked={
                      filtered.some(isRowBulkSelectable) &&
                      filtered.filter(isRowBulkSelectable).every((a) => selectedIds.includes(a.id))
                    }
                    onChange={(e) => {
                      setSelectedIds(e.target.checked ? filtered.filter(isRowBulkSelectable).map((a) => a.id) : []);
                    }}
                  />
                </th>
                <th className="sticky left-10 z-20 border border-slate-700 bg-slate-900 px-3 py-2.5 whitespace-nowrap">No. Pendaftaran</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Nama Siswa</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Program</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Gelombang / Tahap</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Tahap 1: Bayar Form</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Kelengkapan Berkas</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Tahap 2: Ujian &amp; Wawancara</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Status Seleksi</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Tahap 3: Data Daftar Ulang</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Bayar Daftar Ulang</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Bayar Seragam</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Tahap 4: Akun Siswa</th>
                <th className="border border-slate-700 px-3 py-2.5 whitespace-nowrap">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={14} className="border border-slate-200 px-4 py-6 text-center text-slate-500">Memuat data spreadsheet...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={14} className="border border-slate-200 px-4 py-6 text-center text-slate-500">Belum ada data pendaftar pada filter ini.</td></tr>
              ) : (
                filtered.map((item, idx) => {
                  const payKey = item.payment_status || (item.user_id ? 'verified' : 'pending');
                  const isPayOk = payKey === 'verified' || Boolean(item.user_id);
                  const rr = item.re_registration;
                  const docs = item.documents ?? [];
                  const docSum = item.documents_summary;
                  const docLabel = docSum
                    ? docSum.is_complete
                      ? `Lengkap (${docSum.uploaded_count}/${docSum.required_count})`
                      : `Kurang (${docSum.uploaded_count}/${docSum.required_count})`
                    : `${docs.filter((d) => d.status === 'valid').length}/${docs.length} berkas`;

                  return (
                    <tr key={item.id} className={idx % 2 === 0 ? 'bg-white hover:bg-sky-50/50' : 'bg-slate-50/60 hover:bg-sky-50/50'}>
                      <td className="sticky left-0 z-10 border border-slate-200 bg-inherit px-2.5 py-2 text-center">
                        {isRowBulkSelectable(item) ? (
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${item.full_name}`}
                            checked={selectedIds.includes(item.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, item.id] : prev.filter((id) => id !== item.id)
                              )
                            }
                          />
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="sticky left-10 z-10 border border-slate-200 bg-inherit px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {item.registration_no}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                        {item.full_name}
                        <span className="block text-[10px] font-normal text-slate-500">WA: {item.whatsapp_number ?? '-'}</span>
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {PROGRAM_LABELS[item.program_choice ?? ''] ?? item.program_choice ?? '-'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {item.wave?.name ?? '-'} • {item.wave_stage ?? 'Belum'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        <span className={`inline-flex rounded px-1.5 py-0.5 font-semibold ${isPayOk ? 'bg-emerald-100 text-emerald-800' : payKey === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                          {isPayOk ? 'Terverifikasi' : payKey === 'rejected' ? 'Ditolak' : 'Menunggu'}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded px-1.5 py-0.5 font-semibold ${
                            docSum?.is_complete
                              ? 'bg-emerald-100 text-emerald-800'
                              : docSum
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                          title={docSum?.missing_labels?.length ? `Kurang: ${docSum.missing_labels.join(', ')}` : undefined}
                        >
                          {docLabel}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap text-[11px]">
                        {item.exam_schedule_at || item.interview_schedule_at ? (
                          <div>
                            {item.exam_schedule_at ? `Tes: ${formatScheduleDateTime(item.exam_schedule_at)}` : ''}
                            {item.exam_schedule_at && item.interview_schedule_at ? ' | ' : ''}
                            {item.interview_schedule_at ? `Wwcr: ${formatScheduleDateTime(item.interview_schedule_at)}` : ''}
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum dijadwalkan</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        <span className={`inline-flex rounded px-1.5 py-0.5 font-semibold ${
                          item.selection_status === 'passed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.selection_status === 'failed'
                              ? 'bg-rose-100 text-rose-800'
                              : item.selection_status === 'scheduled'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}>
                          {item.selection_status === 'passed'
                            ? 'LULUS'
                            : item.selection_status === 'failed'
                              ? 'TIDAK DITERIMA'
                              : item.selection_status === 'scheduled'
                                ? 'TERJADWAL'
                                : 'MENUNGGU'}
                        </span>
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {['re_registration_submitted', 'accepted_final', 'enrolled'].includes(item.status)
                          ? 'Sudah Kirim'
                          : item.status === 'revision'
                            ? 'Revisi'
                            : item.selection_status === 'passed'
                              ? 'Belum Kirim'
                              : '-'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {rr?.dpp_paid_verified ? (
                          <span className="font-mono text-emerald-700 font-semibold">{rr.dpp_receipt_no ?? 'Lunas'}</span>
                        ) : rr?.has_dpp_proof ? (
                          <span className="text-amber-700">Menunggu Cek</span>
                        ) : (
                          <span className="text-slate-400">Belum</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {globalSchedule?.uniform_enabled === false ? (
                          <span className="text-slate-400">Nonaktif</span>
                        ) : rr?.uniform_paid_verified ? (
                          <span className="font-mono text-teal-700 font-semibold">{rr.uniform_receipt_no ?? 'Lunas'}</span>
                        ) : rr?.has_uniform_proof ? (
                          <span className="text-amber-700">Menunggu Cek</span>
                        ) : (
                          <span className="text-slate-400">Belum</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        {item.student_account ? (
                          <span className="font-mono text-emerald-800 font-semibold">
                            NIS {item.student_account.nis} / {item.student_account.username}
                          </span>
                        ) : item.status === 'accepted_final' ? (
                          <span className="text-indigo-700 font-semibold">Siap Aktivasi</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 whitespace-nowrap">
                        <div className="flex gap-1">
                          {isPayOk && (
                            <button
                              type="button"
                              onClick={() => openSelectionModal(item)}
                              className="rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-blue-700"
                            >
                              Seleksi
                            </button>
                          )}
                          {['selected', 're_registration_submitted', 'revision', 'accepted_final'].includes(item.status) && (
                            <button
                              type="button"
                              onClick={() => openReRegModal(item)}
                              className="rounded bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-amber-700"
                            >
                              Daftar Ulang
                            </button>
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
      ) : (
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            {mode === 're_registration' ? (
              <tr>
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua daftar ulang"
                    checked={filtered.length > 0 && filtered.every((a) => selectedIds.includes(a.id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((a) => a.id) : [])}
                  />
                </th>
                <th className="px-4 py-3 whitespace-nowrap">No. Pendaftaran</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">1. Pembayaran Daftar Ulang</th>
                <th className="px-4 py-3">2. Pembayaran Seragam</th>
                <th className="px-4 py-3">3. Berkas &amp; Data Lengkap</th>
                <th className="px-4 py-3">Aksi Admin</th>
              </tr>
            ) : (
            <tr>
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua pendaftar eligible"
                    checked={
                      filtered.some((a) =>
                        mode === 'wave_stages' || mode === 'payment' || mode === 'activation'
                          ? true
                          : (a.payment_status === 'verified' || Boolean(a.user_id)) && !['accepted_final', 'enrolled'].includes(a.status)
                      ) &&
                      filtered
                        .filter((a) =>
                          mode === 'wave_stages' || mode === 'payment' || mode === 'activation'
                            ? true
                            : (a.payment_status === 'verified' || Boolean(a.user_id)) && !['accepted_final', 'enrolled'].includes(a.status)
                        )
                        .every((a) => selectedIds.includes(a.id))
                    }
                    onChange={(e) => {
                      const eligibleIds = filtered
                        .filter((a) =>
                          mode === 'wave_stages' || mode === 'payment' || mode === 'activation'
                            ? true
                            : (a.payment_status === 'verified' || Boolean(a.user_id)) && !['accepted_final', 'enrolled'].includes(a.status)
                        )
                        .map((a) => a.id);
                      setSelectedIds(e.target.checked ? eligibleIds : []);
                    }}
                  />
                </th>
              <th className="px-4 py-3 whitespace-nowrap">No. Pendaftaran</th>
              <th className="px-4 py-3">Nama Siswa</th>
              <th className="px-4 py-3">Program &amp; Asal</th>
              <th className="px-4 py-3">Pembayaran Formulir</th>
              <th className="px-4 py-3">Jadwal &amp; Hasil Seleksi</th>
              <th className="px-4 py-3">Status Tahap</th>
              <th className="px-4 py-3">Aksi Admin</th>
            </tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={mode === 're_registration' ? 7 : 8} className="px-4 py-6 text-center text-slate-500">Memuat data pendaftar...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={mode === 're_registration' ? 7 : 8} className="px-4 py-6 text-center text-slate-500">Belum ada pendaftar pada filter ini.</td></tr>
            ) : (
              filtered.map((item) => {
                const payKey = item.payment_status || (item.user_id ? 'verified' : 'pending');
                const payBadge = PAYMENT_BADGE[payKey] ?? PAYMENT_BADGE.pending;
                const isPaymentVerified = payKey === 'verified' || Boolean(item.user_id);
                const canBulkSelect =
                  mode === 'wave_stages' ||
                  mode === 'payment' ||
                  mode === 'activation' ||
                  (isPaymentVerified && !['accepted_final', 'enrolled'].includes(item.status));

                if (mode === 're_registration') {
                  const rr = item.re_registration;
                  const docs = item.documents ?? [];
                  const validDocs = docs.filter((d) => d.status === 'valid').length;
                  const rejectedDocs = docs.filter((d) => d.status === 'ditolak').length;
                  const dppVerified = Boolean(rr?.dpp_paid_verified);
                  const dppHasProof = Boolean(rr?.has_dpp_proof);
                  const uniformVerified = Boolean(rr?.uniform_paid_verified);
                  const uniformHasProof = Boolean(rr?.has_uniform_proof);
                  const submittedData = ['re_registration_submitted', 'accepted_final', 'enrolled'].includes(item.status);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.full_name}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, item.id] : prev.filter((id) => id !== item.id)
                            )
                          }
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {item.registration_no}
                        <span className="block text-[11px] font-normal text-slate-500">NISN: {item.nisn ?? item.nis ?? '-'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {item.full_name}
                          {item.gender && (
                            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {item.gender === 'P' ? 'P' : 'L'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {PROGRAM_LABELS[item.program_choice ?? ''] ?? item.program_choice ?? '-'} • WA: {item.whatsapp_number ?? '-'}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {item.wave?.name ?? 'Tanpa Gelombang'}
                          </span>
                          <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${item.wave_stage ? 'bg-sky-100 text-sky-800' : 'bg-amber-50 text-amber-700'}`}>
                            {item.wave_stage ?? 'Belum Diklasifikasi'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs space-y-1">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${dppVerified ? 'bg-emerald-100 text-emerald-800' : rr?.dpp_status === 'ditolak' ? 'bg-rose-100 text-rose-800' : dppHasProof ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                          {dppVerified ? 'Lunas Terverifikasi' : rr?.dpp_status === 'ditolak' ? 'Ditolak' : dppHasProof ? 'Menunggu Cek Bukti' : 'Belum Bayar'}
                        </span>
                        <div className="text-[11px] text-slate-600">{formatRupiah(rr?.dpp_amount)}</div>
                        {rr?.dpp_receipt_no && (
                          <div className="font-mono text-[10px] text-emerald-700">{rr.dpp_receipt_no}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs space-y-1">
                        {globalSchedule?.uniform_enabled === false ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            Nonaktif oleh Panitia
                          </span>
                        ) : (
                          <>
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${uniformVerified ? 'bg-emerald-100 text-emerald-800' : rr?.uniform_status === 'ditolak' ? 'bg-rose-100 text-rose-800' : uniformHasProof ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                              {uniformVerified ? 'Lunas Terverifikasi' : rr?.uniform_status === 'ditolak' ? 'Ditolak' : uniformHasProof ? 'Menunggu Cek Bukti' : 'Belum Bayar'}
                            </span>
                            <div className="text-[11px] text-slate-600">{formatRupiah(rr?.uniform_amount)}</div>
                            {rr?.uniform_receipt_no && (
                              <div className="font-mono text-[10px] text-teal-700">{rr.uniform_receipt_no}</div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs space-y-1">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                          item.status === 'accepted_final' || item.status === 'enrolled'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'revision'
                              ? 'bg-rose-100 text-rose-800'
                              : submittedData
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}>
                          {item.status === 'accepted_final'
                            ? 'Disetujui Final'
                            : item.status === 'enrolled'
                              ? 'Resmi Siswa Aktif'
                              : item.status === 'revision'
                                ? 'Perlu Revisi'
                                : submittedData
                                  ? 'Data Terkirim'
                                  : 'Belum Kirim Data'}
                        </span>
                        <div className="text-[11px] text-slate-600">
                          Berkas: <strong>{validDocs}/{docs.length}</strong> valid
                          {rejectedDocs > 0 ? <span className="ml-1 font-semibold text-rose-600">({rejectedDocs} ditolak)</span> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReRegModal(item)}
                            className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            3. Verifikasi Daftar Ulang
                          </button>
                          {item.user_id && item.account_issued_at && !['accepted_final', 'enrolled'].includes(item.status) && (
                            <button
                              type="button"
                              disabled={deadlineBusyId === item.id || (item.document_extension_count ?? 0) >= 1}
                              onClick={() => handleExtendDocumentDeadline(item)}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {(item.document_extension_count ?? 0) >= 1 ? 'Batas Diperpanjang' : 'Perpanjang Batas'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 text-center">
                      {canBulkSelect ? (
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.full_name}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, item.id] : prev.filter((id) => id !== item.id)
                            )
                          }
                        />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {item.registration_no}
                      <span className="block text-[11px] font-normal text-slate-500">NISN: {item.nisn ?? item.nis ?? '-'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {item.full_name}
                        {item.gender && (
                          <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {item.gender === 'P' ? 'P' : 'L'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        WA Ortu: {item.whatsapp_number ?? '-'}
                        {item.mother_name ? ` • Ibu: ${item.mother_name}` : ''}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {item.wave?.name ?? 'Tanpa Gelombang'}
                        </span>
                        <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${item.wave_stage ? 'bg-sky-100 text-sky-800' : 'bg-amber-50 text-amber-700'}`}>
                          {item.wave_stage ?? 'Belum Diklasifikasi'}
                        </span>
                        {item.documents_summary && (
                          <span
                            className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              item.documents_summary.is_complete ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                            title={item.documents_summary.missing_labels.length ? `Kurang: ${item.documents_summary.missing_labels.join(', ')}` : 'Berkas Lengkap'}
                          >
                            {item.documents_summary.is_complete
                              ? `Berkas Lengkap (${item.documents_summary.uploaded_count}/${item.documents_summary.required_count})`
                              : `Berkas Kurang (${item.documents_summary.uploaded_count}/${item.documents_summary.required_count})`}
                          </span>
                        )}
                      </div>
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
                        {item.selection_status === 'passed'
                          ? `Lulus (${PROGRAM_LABELS[item.program_choice ?? ''] ?? item.program_choice ?? '-'})`
                          : item.selection_status === 'failed'
                            ? 'Tidak Diterima'
                            : item.selection_status === 'scheduled'
                              ? 'Terjadwal Seleksi'
                              : 'Menunggu Seleksi'}
                      </div>
                      {(item.final_selection_score !== null && item.final_selection_score !== undefined) ||
                      (item.exam_score !== null && item.exam_score !== undefined) ? (
                        <div className="text-[11px] text-slate-500">
                          Arsip Akhir: {formatScore(item.final_selection_score ?? item.score)}
                          {item.exam_score !== null && item.exam_score !== undefined ? ` • Ujian: ${formatScore(item.exam_score)}` : ''}
                          {item.interview_score !== null && item.interview_score !== undefined ? ` • Wwcr: ${formatScore(item.interview_score)}` : ''}
                        </div>
                      ) : null}
                      {(item.exam_schedule_at || item.interview_schedule_at) && (
                        <div className="mt-0.5 text-[11px] text-blue-700">
                          {item.exam_schedule_at ? `Tes: ${formatScheduleDateTime(item.exam_schedule_at)}` : ''}
                          {item.exam_schedule_at && item.interview_schedule_at ? ' • ' : ''}
                          {item.interview_schedule_at ? `Wwcr: ${formatScheduleDateTime(item.interview_schedule_at)}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {item.status}
                      </span>
                      {item.selection_status && (
                        <div className="mt-1 text-[11px] text-slate-500">Seleksi: {item.selection_status}</div>
                      )}
                      {item.student_account && (
                        <div className="mt-1 space-y-0.5 rounded bg-emerald-50 px-2 py-1 text-[10px] text-emerald-900">
                          <div>NIS: <strong className="font-mono">{item.student_account.nis ?? '-'}</strong></div>
                          <div>User Siswa: <strong className="font-mono">{item.student_account.username ?? '-'}</strong></div>
                          <div>Email: <span className="font-mono">{item.student_account.email ?? '-'}</span></div>
                        </div>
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

                        {item.user_id && item.account_issued_at && !['accepted_final', 'enrolled'].includes(item.status) && (
                          <button
                            type="button"
                            disabled={deadlineBusyId === item.id || (item.document_extension_count ?? 0) >= 1}
                            onClick={() => handleExtendDocumentDeadline(item)}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                            title={item.document_extension_until ? `Batas diperpanjang sampai ${formatScheduleDateTime(item.document_extension_until)}` : 'Perpanjang 3 x 24 jam'}
                          >
                            {(item.document_extension_count ?? 0) >= 1 ? 'Batas Sudah Diperpanjang' : 'Perpanjang Batas Berkas'}
                          </button>
                        )}

                        {(mode === 'all' || mode === 'selection') && isPaymentVerified && (
                          <button
                            type="button"
                            onClick={() => openSelectionModal(item)}
                            className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            2. Atur Hasil &amp; Jadwal
                          </button>
                        )}

                        {mode === 'all' &&
                          (['re_registration_submitted', 'selected', 'revision'].includes(item.status) ||
                            (item.status === 'accepted_final' &&
                              (!item.re_registration?.dpp_paid_verified ||
                                (globalSchedule?.uniform_enabled !== false && !item.re_registration?.uniform_paid_verified)))) &&
                          isPaymentVerified && (
                          <button
                            type="button"
                            onClick={() => openReRegModal(item)}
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                              Resmi Murid Aktif
                            </span>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleResendPortalAccounts(item.id)}
                              className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                            >
                              Kirim Akun WA (Murid &amp; Ortu)
                            </button>
                          </div>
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
      )}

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
              <div><span className="text-slate-400 block">WhatsApp Ortu</span><strong>{verifyingPayment.whatsapp_number ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">NISN</span><strong className="font-mono">{verifyingPayment.nisn ?? verifyingPayment.nis ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">Jenis Kelamin</span><strong>{verifyingPayment.gender === 'P' ? 'Perempuan' : verifyingPayment.gender === 'L' ? 'Laki-laki' : '-'}</strong></div>
              <div><span className="text-slate-400 block">Nama Ibu Kandung</span><strong>{verifyingPayment.mother_name ?? '-'}</strong></div>
              <div><span className="text-slate-400 block">Status Pembayaran</span><strong className="uppercase">{verifyingPayment.payment_status ?? 'pending'}</strong></div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">Bukti Pembayaran Formulir</p>
              <ProofPreviewBox applicantId={verifyingPayment.id} type="initial" />
            </div>

            {!rejectMode && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Nominal Pembayaran Formulir (Rp — Opsional untuk Jurnal Keuangan)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={initialPaymentAmount}
                  onChange={(e) => setInitialPaymentAmount(e.target.value)}
                  placeholder="Kosongkan untuk menggunakan tarif default biaya pendaftaran"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-xs"
                />
              </div>
            )}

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
                  Tahap 2: Atur Hasil Seleksi, Program &amp; Jadwal
                </h3>
                <p className="text-xs text-slate-500">
                  {editing.full_name} • {editing.registration_no} • Program:{' '}
                  {PROGRAM_LABELS[editing.program_choice ?? ''] ?? editing.program_choice ?? '-'}
                </p>
              </div>
              <button onClick={() => setEditing(null)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            {editing.documents_summary && !editing.documents_summary.is_complete && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>Berkas Persyaratan Belum Lengkap ({editing.documents_summary.uploaded_count}/{editing.documents_summary.required_count}):</strong>{' '}
                {editing.documents_summary.missing_labels.join(', ') || 'Ada berkas ditolak'}. Peserta harus melengkapi berkas terlebih dahulu sebelum dijadwalkan ujian.
              </div>
            )}

            {/* Bagian 1: Jadwal */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">1. Jadwal Ujian &amp; Wawancara</h4>
                {globalSchedule && (globalSchedule.exam_date || globalSchedule.interview_date) && (
                  <button
                    type="button"
                    onClick={applyGlobalScheduleToSelection}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Salin dari Jadwal Umum SPMB
                  </button>
                )}
              </div>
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

            {/* Bagian 2: Keputusan Kelulusan & Program Diterima */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">2. Keputusan Kelulusan &amp; Program Diterima</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Keputusan Hasil Seleksi</label>
                  <select value={selectionStatus} onChange={(e) => setSelectionStatus(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="pending">Menunggu Jadwal</option>
                    <option value="scheduled">Terjadwal Ujian &amp; Wawancara</option>
                    <option value="passed">Lulus &amp; Diterima (Buka Daftar Ulang)</option>
                    <option value="failed">Tidak Diterima</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Program Diterima</label>
                  <select value={selectionProgramChoice} onChange={(e) => setSelectionProgramChoice(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="reguler">Reguler</option>
                    <option value="tahfidz">Tahfiz</option>
                    <option value="icp">ICP (International Class Program)</option>
                    <option value="inklusi">Inklusi</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Catatan Panitia (Opsional)</label>
                <textarea rows={2} value={selectionNotes} onChange={(e) => setSelectionNotes(e.target.value)} placeholder="Catatan evaluasi / informasi untuk pendaftar..." className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
            </div>

            {/* Bagian 3 (Opsional): Arsip Nilai Internal Sekolah — tidak ditampilkan ke siswa */}
            <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <summary className="cursor-pointer text-xs font-bold text-slate-700">
                3. Arsip Nilai Internal Sekolah (Opsional — tidak ditampilkan ke siswa)
              </summary>
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Nilai di sini hanya untuk catatan internal admin, tidak wajib diisi.</span>
                  <span className="font-semibold text-slate-700">Rata-rata: {computedAutoFinalScore ?? '-'}</span>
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
                    <label className="block text-xs font-medium text-slate-700">Tes Program</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={programTestScore}
                      onChange={(e) => setProgramTestScore(e.target.value)}
                      placeholder="Tahfiz/ICP"
                      className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Nilai Akhir</label>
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
              </div>
            </details>

            <div className="flex justify-end gap-2 border-t pt-4">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
              <button disabled={busyId === editing.id} onClick={handleSaveSelection} className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                Simpan Keputusan &amp; Jadwal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tahap 3: Verifikasi Pembayaran & Seluruh Data Daftar Ulang */}
      {verifyingReReg && (() => {
        const stepData = reRegDetail?.step_data ?? verifyingReReg.step_data;
        const personal = stepData?.personal ?? {};
        const originSchool = {
          ...(stepData?.school ?? {}),
          ...(stepData?.origin_school ?? {}),
        };
        const grades = stepData?.grades ?? {};
        const detailParents = reRegDetail?.parents ?? verifyingReReg.parents ?? [];
        const detailDocs = reRegDetail?.documents ?? verifyingReReg.documents ?? [];
        const detailUniforms = reRegDetail?.uniforms ?? verifyingReReg.uniforms ?? [];
        const effectiveReReg = reRegDetail?.re_registration ?? verifyingReReg.re_registration;
        const effectiveGenderCode = String(personal.gender || reRegDetail?.gender || verifyingReReg.gender || '').toUpperCase();
        const effectiveGenderLabel = effectiveGenderCode === 'P' ? 'Perempuan' : effectiveGenderCode === 'L' ? 'Laki-laki' : '-';

        const ktpFullAddr = [
          personal.ktp_address,
          personal.ktp_rt_rw ? `RT/RW ${personal.ktp_rt_rw}` : null,
          personal.ktp_village,
          personal.ktp_district,
          personal.ktp_city,
          personal.ktp_province,
          personal.ktp_postal_code,
        ]
          .filter(Boolean)
          .join(', ');

        const domFullAddr = [
          personal.address || reRegDetail?.address,
          personal.rt_rw ? `RT/RW ${personal.rt_rw}` : null,
          personal.village,
          personal.district,
          personal.city,
          personal.province,
          personal.postal_code,
        ]
          .filter(Boolean)
          .join(', ');

        const showAll = reRegTab === 'all';

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-6 w-full max-w-5xl rounded-xl bg-white p-6 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tahap 3: Verifikasi Daftar Ulang — {verifyingReReg.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  No. Reg: <span className="font-mono">{verifyingReReg.registration_no}</span> • Nominal Bayar:{' '}
                  <strong>{formatRupiah(effectiveReReg?.payment_amount)}</strong> • Orang Tua Terdata:{' '}
                  <strong>{detailParents.length}</strong> • Berkas:{' '}
                  <strong>{detailDocs.length}</strong> • Seragam:{' '}
                  <strong>{detailUniforms.length}</strong>
                </p>
              </div>
              <button onClick={() => setVerifyingReReg(null)} className="text-sm text-slate-500 hover:text-slate-800">✕</button>
            </div>

            {reRegDetailError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>{reRegDetailError}</span>
                <button
                  type="button"
                  onClick={() => openReRegModal(verifyingReReg)}
                  className="rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
                >
                  Muat Ulang Detail
                </button>
              </div>
            )}

            {/* Ringkasan Checklist 3 Hal Wajib Daftar Ulang */}
            <div className="grid gap-2 sm:grid-cols-3">
              <div className={`rounded-lg border px-3 py-2 text-xs ${dppPaidVerified || effectiveReReg?.has_dpp_proof ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
                <p className="font-bold">1. Pembayaran Daftar Ulang</p>
                <p className="text-[11px]">{dppPaidVerified ? 'Sudah Lunas & Kwitansi Siap' : 'Otomatis diverifikasi saat disetujui'}</p>
              </div>
              <div className={`rounded-lg border px-3 py-2 text-xs ${globalSchedule?.uniform_enabled === false || uniformPaidVerified ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                <p className="font-bold">2. Pembayaran Seragam</p>
                <p className="text-[11px]">
                  {globalSchedule?.uniform_enabled === false
                    ? 'Nonaktif di Jadwal'
                    : uniformPaidVerified
                      ? 'Sudah Lunas & Kwitansi Siap'
                      : 'Belum Diverifikasi Lunas'}
                </p>
              </div>
              <div className={`rounded-lg border px-3 py-2 text-xs ${detailDocs.length > 0 && !detailDocs.some((d) => d.status === 'ditolak') ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                <p className="font-bold">3. Berkas &amp; Data Lengkap</p>
                <p className="text-[11px]">
                  {detailDocs.filter((d) => d.status === 'valid').length}/{detailDocs.length} berkas valid • {detailParents.length} ortu
                </p>
              </div>
            </div>

            {/* Tab Pemeriksaan Data & Berkas */}
            <div className="flex flex-wrap gap-2 border-b pb-3">
              {[
                { id: 'all', label: 'Semua Data (Lengkap)' },
                { id: 'payment', label: '1. Bukti Bayar & Seragam' },
                { id: 'personal', label: '2. Data Diri & Alamat' },
                { id: 'parents', label: `3. Orang Tua (${detailParents.length})` },
                { id: 'school', label: '4. Asal Sekolah & Nilai' },
                { id: 'docs', label: `5. Berkas & KTP (${detailDocs.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setReRegTab(t.id as typeof reRegTab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    reRegTab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {reRegDetailLoading && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                Memuat detail lengkap biodata, orang tua, seragam &amp; berkas pendaftar...
              </div>
            )}

            {(showAll || reRegTab === 'payment') && (
              <div className="space-y-4">
                {showAll && (
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 border-b pb-1">
                    1. Pembayaran Daftar Ulang, Seragam &amp; Pilihan Ukuran
                  </h4>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  {/* A. Pembayaran Daftar Ulang (VA Sistem UM) */}
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-blue-950">A. Pembayaran Daftar Ulang (VA Sistem UM)</p>
                        {effectiveReReg?.dpp_receipt_no && (
                          <p className="mt-0.5 text-[11px] font-mono text-emerald-700">
                            Kwitansi Digital: {effectiveReReg.dpp_receipt_no}
                          </p>
                        )}
                      </div>
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${dppPaidVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                        {dppPaidVerified ? 'Lunas Terverifikasi' : 'Otomatis Terbit saat Disetujui'}
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700">Nominal Pembayaran Daftar Ulang (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        value={dppAmountInput}
                        onChange={(e) => setDppAmountInput(e.target.value)}
                        placeholder="Nominal Daftar Ulang"
                        className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <ProofPreviewBox
                      applicantId={verifyingReReg.id}
                      type="dpp"
                      hasProof={effectiveReReg?.has_dpp_proof}
                    />
                  </div>

                  {/* B. Verifikasi Pembayaran Seragam */}
                  {globalSchedule?.uniform_enabled !== false && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-teal-950">B. Verifikasi Pembayaran Seragam (Rekening Sekolah)</p>
                        {effectiveReReg?.uniform_receipt_no && (
                          <p className="mt-0.5 text-[11px] font-mono text-emerald-700">
                            Kwitansi Digital: {effectiveReReg.uniform_receipt_no}
                          </p>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-teal-200 px-2.5 py-1 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={uniformPaidVerified}
                          onChange={(e) => setUniformPaidVerified(e.target.checked)}
                          className="h-4 w-4 rounded text-emerald-600"
                        />
                        <span>Seragam Sudah Bayar</span>
                      </label>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700">Nominal Seragam (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        value={uniformAmountInput}
                        onChange={(e) => setUniformAmountInput(e.target.value)}
                        placeholder="Nominal Seragam"
                        className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <ProofPreviewBox
                      applicantId={verifyingReReg.id}
                      type="uniform"
                      hasProof={effectiveReReg?.has_uniform_proof}
                    />
                  </div>
                  )}
                </div>

                {/* Pilihan Ukuran Seragam Siswa */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                  <p className="font-bold text-slate-800">Pilihan Ukuran Seragam Calon Murid ({detailUniforms.length} item)</p>
                  {detailUniforms.length === 0 ? (
                    <p className="text-slate-500">Calon murid belum memilih ukuran seragam.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {detailUniforms.map((u) => (
                        <div key={u.id} className="flex items-center justify-between rounded-lg border bg-white px-3 py-2">
                          <div>
                            <p className="font-semibold text-slate-900">{u.item_name}</p>
                            <p className="text-[11px] text-slate-500">Jumlah: {u.quantity ?? 1}{u.notes ? ` • ${u.notes}` : ''}</p>
                          </div>
                          <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                            {u.size || '-'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <p className="text-xs text-emerald-950">
                    Pembayaran Daftar Ulang diverifikasi otomatis saat daftar ulang disetujui — tanpa perlu centang manual berulang. Anda juga bisa langsung menerbitkan kwitansi digital sekarang.
                  </p>
                  <button
                    type="button"
                    disabled={savingSplitPayments}
                    onClick={handleSaveSplitPayments}
                    className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {savingSplitPayments ? 'Menyimpan...' : globalSchedule?.uniform_enabled !== false ? 'Simpan Pembayaran Daftar Ulang & Seragam' : 'Simpan Pembayaran Daftar Ulang'}
                  </button>
                </div>

                {effectiveReReg?.has_payment_proof && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-700">Lampiran Bukti Daftar Ulang Gabungan (Bila Ada)</p>
                    <ProofPreviewBox
                      applicantId={verifyingReReg.id}
                      type="re-registration"
                      hasProof={effectiveReReg.has_payment_proof}
                    />
                  </div>
                )}
              </div>
            )}

            {(showAll || reRegTab === 'personal') && (
              <div className="space-y-2">
                {showAll && (
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 border-b pb-1">
                    2. Data Diri &amp; Alamat Siswa
                  </h4>
                )}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div><span className="text-slate-400 block">Nama Lengkap</span><strong className="text-slate-900">{String(personal.full_name || reRegDetail?.full_name || verifyingReReg.full_name || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Nama Panggilan</span><strong className="text-slate-900">{String(personal.nickname || '-')}</strong></div>
                    <div><span className="text-slate-400 block">NIK Siswa</span><strong className="font-mono text-slate-900">{String(personal.nik || reRegDetail?.nik || '-')}</strong></div>
                    <div><span className="text-slate-400 block">No. KK</span><strong className="font-mono text-slate-900">{String(personal.kk_number || '-')}</strong></div>
                    <div><span className="text-slate-400 block">No. Reg. Akta Lahir</span><strong className="font-mono text-slate-900">{String(personal.akta_reg_no || '-')}</strong></div>
                    <div><span className="text-slate-400 block">NISN</span><strong className="font-mono text-slate-900">{String(personal.nisn || reRegDetail?.nisn || verifyingReReg.nisn || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Jenis Kelamin</span><strong className="text-slate-900">{effectiveGenderLabel}</strong></div>
                    <div><span className="text-slate-400 block">Agama / Kewarganegaraan</span><strong className="text-slate-900">{String(personal.religion || reRegDetail?.religion || '-')} • {String(personal.nationality || 'WNI')}</strong></div>
                    <div><span className="text-slate-400 block">Tempat, Tanggal Lahir</span><strong className="text-slate-900">{String(personal.birth_place || reRegDetail?.birth_place || '-')}, {String(personal.birth_date || reRegDetail?.birth_date || '-')}</strong></div>
                    <div><span className="text-slate-400 block">No. WhatsApp Siswa</span><strong className="font-mono text-slate-900">{String(personal.whatsapp_number || personal.phone || reRegDetail?.whatsapp_number || reRegDetail?.phone || verifyingReReg.whatsapp_number || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Email Siswa</span><strong className="text-slate-900">{String(personal.email || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Berkebutuhan Khusus</span><strong className="text-slate-900">{String(personal.special_needs || 'Tidak Ada')}</strong></div>
                    <div><span className="text-slate-400 block">Gol. Darah / Status Yatim</span><strong className="text-slate-900">{String(personal.blood_type || '-')} • {String(personal.orphan_status || 'Tidak')}</strong></div>
                    <div><span className="text-slate-400 block">Anak ke- / Saudara (Kandung/Tiri/Angkat)</span><strong className="text-slate-900">{String(personal.child_order ?? '-')} / {String(personal.siblings_count ?? '0')} • {String(personal.siblings_step_count ?? '0')} • {String(personal.siblings_foster_count ?? '0')}</strong></div>
                    <div><span className="text-slate-400 block">Bahasa di Rumah</span><strong className="text-slate-900">{String(personal.home_language || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Tinggal Bersama</span><strong className="text-slate-900">{String(personal.living_with || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Jarak / Waktu Tempuh / Transportasi</span><strong className="text-slate-900">{String(personal.distance_km ?? '-')} km • {String(personal.travel_time_minutes ?? '-')} mnt • {String(personal.transportation_mode || '-')}</strong></div>
                    <div><span className="text-slate-400 block">Tinggi / Berat / Lingkar Kepala</span><strong className="text-slate-900">{String(personal.height_cm ?? '-')} cm / {String(personal.weight_kg ?? '-')} kg / {String(personal.head_circumference_cm ?? '-')} cm</strong></div>
                    <div><span className="text-slate-400 block">Riwayat Penyakit / Kelainan Jasmani</span><strong className="text-slate-900">{String(personal.medical_history || '-')} • {String(personal.physical_disability || '-')}</strong></div>
                    <div className="col-span-2 sm:col-span-3"><span className="text-slate-400 block">Hobi / Cita-cita / Minat (Seni, Olahraga, Organisasi)</span><strong className="text-slate-900">{String(personal.hobby || '-')} • {String(personal.aspiration || '-')} • Seni: {String(personal.arts_interest || '-')} • Olahraga: {String(personal.sports_interest || '-')} • Organisasi: {String(personal.organization_interest || '-')}</strong></div>
                  </div>
                  <div className="border-t border-slate-200 pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-400 font-medium">Alamat Sesuai KTP / KK</span>
                      {personal.ktp_latitude && personal.ktp_longitude && (
                        <a
                          href={`https://www.google.com/maps?q=${personal.ktp_latitude},${personal.ktp_longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Lihat Titik Peta KTP ({String(personal.ktp_latitude)}, {String(personal.ktp_longitude)}) ↗
                        </a>
                      )}
                    </div>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {ktpFullAddr || '-'}
                      {personal.ktp_dusun ? ` (Dusun: ${String(personal.ktp_dusun)})` : ''}
                    </p>
                  </div>
                  <div className="border-t border-slate-200 pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-400 font-medium">
                        Alamat Domisili Saat Ini{personal.domicile_same_as_ktp ? ' (Sama dengan KTP/KK)' : ''}
                      </span>
                      {personal.latitude && personal.longitude && (
                        <a
                          href={`https://www.google.com/maps?q=${personal.latitude},${personal.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Lihat Titik Peta Domisili ({String(personal.latitude)}, {String(personal.longitude)}) ↗
                        </a>
                      )}
                    </div>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {domFullAddr || '-'}
                      {personal.dusun ? ` (Dusun: ${String(personal.dusun)})` : ''}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {(showAll || reRegTab === 'parents') && (
              <div className="space-y-3 text-xs">
                {showAll && (
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 border-b pb-1">
                    3. Data Orang Tua / Wali ({detailParents.length})
                  </h4>
                )}
                <div className="flex flex-wrap gap-2">
                  {(['ayah', 'ibu', 'wali'] as const).map((role) => {
                    const filled = detailParents.some((p) => p.parent_type === role && (p.name || p.full_name));
                    return (
                      <span
                        key={role}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          filled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {role}: {filled ? 'Terisi' : 'Belum diisi'}
                      </span>
                    );
                  })}
                </div>
                {detailParents.length === 0 ? (
                  <div className="rounded-lg border bg-slate-50 p-4 text-slate-500">
                    Calon murid belum mengisi data Ayah, Ibu, maupun Wali.
                  </div>
                ) : (
                  detailParents.map((p) => (
                    <div key={p.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold uppercase text-slate-900">
                            {p.parent_type || p.relationship || 'Wali'}: {p.full_name || p.name}
                          </span>
                          <span className="rounded bg-white border px-2 py-0.5 text-[11px]">
                            {p.is_alive === false ? 'Almarhum/ah' : 'Masih Hidup'}
                          </span>
                        </div>
                        {p.is_primary_contact && (
                          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            Kontak Utama (Akun Portal Ortu)
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div><span className="text-slate-400 block">NIK</span><strong className="font-mono text-slate-800">{p.nik || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Jenis Kelamin</span><strong className="text-slate-800">{p.gender === 'P' ? 'Perempuan' : p.gender === 'L' ? 'Laki-laki' : '-'}</strong></div>
                        <div><span className="text-slate-400 block">Agama / Kewarganegaraan</span><strong className="text-slate-800">{p.religion || '-'} • {p.nationality || 'WNI'}</strong></div>
                        <div><span className="text-slate-400 block">TTL</span><strong className="text-slate-800">{p.birth_place || '-'}, {p.birth_date || '-'}</strong></div>
                        <div><span className="text-slate-400 block">No. HP / WhatsApp</span><strong className="font-mono text-slate-800">{p.whatsapp_number || p.phone || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Email</span><strong className="text-slate-800">{p.email || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Pendidikan</span><strong className="text-slate-800">{p.education || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Pekerjaan</span><strong className="text-slate-800">{p.occupation || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Penghasilan</span><strong className="text-slate-800">{p.income_range || p.income || '-'}</strong></div>
                        <div><span className="text-slate-400 block">Berkebutuhan Khusus</span><strong className="text-slate-800">{p.special_needs || 'Tidak Ada'}</strong></div>
                        <div className="sm:col-span-2"><span className="text-slate-400 block">Alamat Kerja</span><strong className="text-slate-800">{p.work_address || '-'}</strong></div>
                      </div>
                      <div className="border-t border-slate-200 pt-2 space-y-1.5">
                        <div>
                          <span className="text-slate-400">Alamat KTP: </span>
                          <strong className="text-slate-800">{p.ktp_address || '-'}</strong>
                          {p.ktp_latitude && p.ktp_longitude && (
                            <a
                              href={`https://www.google.com/maps?q=${p.ktp_latitude},${p.ktp_longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 font-semibold text-blue-600 hover:underline"
                            >
                              (Peta KTP ↗)
                            </a>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400">
                            Alamat Domisili{p.domicile_same_as_father ? ' (Sama dgn Ayah)' : p.domicile_same_as_ktp ? ' (Sama dgn KTP)' : ''}:{' '}
                          </span>
                          <strong className="text-slate-800">
                            {[p.address, p.rt_rw ? `RT/RW ${p.rt_rw}` : '', p.dusun ? `Dusun ${p.dusun}` : '', p.village, p.district, p.city, p.province, p.postal_code]
                              .filter(Boolean)
                              .join(', ') || '-'}
                          </strong>
                          {p.latitude && p.longitude && (
                            <a
                              href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 font-semibold text-blue-600 hover:underline"
                            >
                              (Peta Domisili ↗)
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {(showAll || reRegTab === 'school') && (
              <div className="space-y-2">
                {showAll && (
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 border-b pb-1">
                    4. Asal Sekolah &amp; Nilai Rapor
                  </h4>
                )}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div><span className="text-slate-400 block">D.5 Jenis Pendaftaran (Semua)</span><strong className="text-slate-900">{String(originSchool.admission_type || 'Baru')}</strong></div>
                    <div><span className="text-slate-400 block">D.5 Diterima Tingkat / SK</span><strong className="text-slate-900">Kelas {String(originSchool.admission_grade_level || 'VII')} {originSchool.acceptance_decree_no ? `• SK: ${String(originSchool.acceptance_decree_no)}` : ''}</strong></div>
                    <div><span className="text-slate-400 block">D.1 PAUD Formal / Nonformal</span><strong className="text-slate-900">{originSchool.paud_formal ? 'Ya' : 'Tidak'} / {originSchool.paud_nonformal ? 'Ya' : 'Tidak'}{originSchool.paud_school_name ? ` (${String(originSchool.paud_school_name)})` : ''}</strong></div>
                    <div><span className="text-slate-400 block">D.2 Lama Belajar SD/MI</span><strong className="text-slate-900">{String(originSchool.sd_study_duration_years ?? '-')} tahun</strong></div>
                    <div><span className="text-slate-400 block">D.2 Nama Sekolah Asal SD/MI</span><strong className="text-slate-900">{String(originSchool.school_name || originSchool.origin_school || reRegDetail?.school_origin || reRegDetail?.origin_school || verifyingReReg.origin_school || '-')}</strong></div>
                    <div><span className="text-slate-400 block">D.2 NPSN SD/MI</span><strong className="font-mono text-slate-900">{String(originSchool.npsn || '-')}</strong></div>
                    <div><span className="text-slate-400 block">D.3 Tahun Lulus</span><strong className="text-slate-900">{String(originSchool.graduation_year || '-')}</strong></div>
                    <div><span className="text-slate-400 block">D.3 Nomor / Tgl Ijazah</span><strong className="font-mono text-slate-900">{String(originSchool.ijazah_number || '-')} ({String(originSchool.ijazah_date || '-')})</strong></div>
                    <div><span className="text-slate-400 block">D.3 Nomor SKHUN</span><strong className="font-mono text-slate-900">{String(originSchool.skhun_number || '-')}</strong></div>
                    <div className="col-span-2 sm:col-span-3"><span className="text-slate-400 block">D.2 Kec / Kota / Prov &amp; Alamat SD</span><strong className="text-slate-900">{[originSchool.sd_district, originSchool.sd_city, originSchool.sd_province].filter(Boolean).join(', ') || '-'} — {String(originSchool.school_address || '-')}</strong></div>
                    {originSchool.admission_type === 'Pindahan' && (
                      <div className="col-span-2 sm:col-span-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                        <span className="text-amber-900 font-semibold block">D.4 Khusus Murid Pindahan / Mutasi:</span>
                        <span className="text-amber-900">
                          {String(originSchool.transfer_from_school || '-')} (NPSN: {String(originSchool.transfer_from_npsn || '-')}, Dari Kelas: {String(originSchool.transfer_from_grade || '-')}) —{' '}
                          {[originSchool.transfer_from_district, originSchool.transfer_from_city, originSchool.transfer_from_province].filter(Boolean).join(', ') || '-'}
                          {originSchool.transfer_letter_number ? ` | No. Surat: ${String(originSchool.transfer_letter_number)} (${String(originSchool.transfer_letter_date || '-')})` : ''}
                          {originSchool.transfer_date ? ` | Tgl Masuk: ${String(originSchool.transfer_date)}` : ''}
                          {originSchool.transfer_reason ? ` | Alasan: ${String(originSchool.transfer_reason)}` : ''}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-slate-200 pt-3">
                    <p className="font-semibold text-slate-800 mb-2">Data Nilai Rapor / Kelulusan</p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {[
                        { k: 'matematika', label: 'Matematika' },
                        { k: 'bahasa_indonesia', label: 'B. Indonesia' },
                        { k: 'ipa', label: 'IPA' },
                        { k: 'bahasa_inggris', label: 'B. Inggris' },
                        { k: 'rata_rata', label: 'Rata-rata' },
                      ].map((g) => (
                        <div key={g.k} className="rounded-lg border bg-white p-2 text-center">
                          <span className="block text-[11px] text-slate-400">{g.label}</span>
                          <strong className="text-sm text-slate-900">{String(grades[g.k] ?? '-')}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(showAll || reRegTab === 'docs') && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    5. Berkas Persyaratan &amp; KTP ({detailDocs.length})
                  </h4>
                  {detailDocs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAllDocPreviews((prev) => !prev);
                        setPreviewDocId(null);
                      }}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                    >
                      {showAllDocPreviews ? 'Tutup Semua Pratinjau Berkas' : 'Tampilkan Semua Pratinjau Berkas'}
                    </button>
                  )}
                </div>
                {detailDocs.length === 0 ? (
                  <div className="rounded-lg border bg-slate-50 p-4 text-slate-500">
                    Belum ada berkas persyaratan / KTP yang diunggah calon murid.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detailDocs.map((doc) => {
                      const isOpen = showAllDocPreviews || previewDocId === doc.id;
                      const isRejecting = rejectingDocId === doc.id;
                      const docBadge = DOC_STATUS_BADGE[doc.status] ?? DOC_STATUS_BADGE.menunggu;
                      return (
                        <div key={doc.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900">{doc.document_type}</span>
                                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${docBadge.cls}`}>
                                  {docBadge.label}
                                </span>
                              </div>
                              <div className="text-slate-500">
                                {doc.file?.original_name || doc.file?.filename || '-'}
                              </div>
                              {doc.status === 'ditolak' && doc.reject_reason && (
                                <div className="text-[11px] font-medium text-rose-700">
                                  Alasan Ditolak: {doc.reject_reason}
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (showAllDocPreviews) {
                                    setShowAllDocPreviews(false);
                                    setPreviewDocId(null);
                                  } else {
                                    setPreviewDocId(isOpen ? null : doc.id);
                                  }
                                }}
                                className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-50"
                              >
                                {isOpen ? 'Tutup Pratinjau' : 'Lihat Berkas'}
                              </button>
                              <button
                                type="button"
                                disabled={docBusyId === doc.id || doc.status === 'valid'}
                                onClick={() => handleVerifyIndividualDocument(doc.id, 'valid')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Valid
                              </button>
                              <button
                                type="button"
                                disabled={docBusyId === doc.id}
                                onClick={() => {
                                  if (isRejecting) {
                                    setRejectingDocId(null);
                                  } else {
                                    setRejectingDocId(doc.id);
                                    setDocRejectReason(doc.reject_reason ?? '');
                                  }
                                }}
                                className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                Tolak
                              </button>
                            </div>
                          </div>
                          {isRejecting && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 space-y-2">
                              <input
                                type="text"
                                value={docRejectReason}
                                onChange={(e) => setDocRejectReason(e.target.value)}
                                placeholder="Tuliskan alasan penolakan berkas (mis. foto buram / KK terpotong)..."
                                className="w-full rounded border border-rose-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingDocId(null);
                                    setDocRejectReason('');
                                  }}
                                  className="rounded border bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={docBusyId === doc.id}
                                  onClick={() => handleVerifyIndividualDocument(doc.id, 'ditolak')}
                                  className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  Simpan Penolakan Berkas
                                </button>
                              </div>
                            </div>
                          )}
                          {isOpen && (
                            <AuthFilePreviewBox
                              apiUrl={`/api/v1/spmb/applications/${verifyingReReg.id}/documents/${doc.id}/download`}
                              emptyMessage="Berkas tidak ditemukan atau tidak dapat dimuat."
                              linkLabel="Buka Berkas di Tab Baru ↗"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="border-t pt-4 space-y-3">
              {detailDocs.some((d) => d.status === 'ditolak') && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  Masih ada berkas yang berstatus <strong>Ditolak</strong>. Gunakan keputusan <strong>Revisi</strong> atau verifikasi ulang berkas tersebut menjadi <strong>Valid</strong> sebelum menyetujui daftar ulang.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">Keputusan Admin</label>
                <select value={reRegDecision} onChange={(e) => setReRegDecision(e.target.value as 'approve' | 'revision')} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="approve">Setujui Pembayaran &amp; Data → Diterima Resmi (Siap Aktivasi Akun)</option>
                  <option value="revision">Kembalikan untuk Revisi Data / Berkas / Pembayaran</option>
                </select>
              </div>

              {reRegDecision === 'approve' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nominal Pembayaran Daftar Ulang (Rp — Opsional)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={reRegPaymentAmount}
                    onChange={(e) => setReRegPaymentAmount(e.target.value)}
                    placeholder="Sesuai nominal bukti pembayaran calon murid"
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
              )}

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
                <textarea rows={2} value={reRegNotes} onChange={(e) => setReRegNotes(e.target.value)} placeholder="Contoh: Berkas lengkap & pembayaran daftar ulang valid." className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setVerifyingReReg(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
                <button disabled={busyId === verifyingReReg.id} onClick={handleVerifyReRegistration} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Simpan Keputusan</button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Modal Impor / Tarik Rekap Kelulusan (Excel / CSV / Word / Google Sheet) */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-3xl rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Impor / Link Rekap Kelulusan Seleksi</h3>
                <p className="text-xs text-slate-500">
                  Unggah rekap Excel (.xlsx/.csv), tabel Word (.docx), atau tempel link Google Sheet — nilai tetap disimpan sebagai arsip internal.
                </p>
              </div>
              <button type="button" onClick={() => setImportModalOpen(false)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setImportSourceMode('file');
                  setImportPreview(null);
                  setImportError(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${importSourceMode === 'file' ? 'bg-indigo-600 text-white' : 'border bg-white text-slate-700'}`}
              >
                Upload File (.xlsx / .csv / .docx)
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportSourceMode('sheet');
                  setImportPreview(null);
                  setImportError(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${importSourceMode === 'sheet' ? 'bg-indigo-600 text-white' : 'border bg-white text-slate-700'}`}
              >
                Tarik dari Link Google Sheet
              </button>
            </div>

            {importError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {importError}
              </div>
            )}

            {importSourceMode === 'file' ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">Pilih Berkas Rekap (.xlsx, .csv, atau tabel .docx)</label>
                <input
                  type="file"
                  accept=".xlsx,.csv,.txt,.docx"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-700"
                />
                <p className="text-[11px] text-slate-500">
                  Kolom minimal: <strong>No. Pendaftaran</strong> (atau <strong>Nama Lengkap</strong>) + <strong>Keputusan</strong> (<code>LULUS</code> / <code>TIDAK DITERIMA</code>) + opsional <strong>Program Diterima</strong> &amp; <strong>Catatan</strong>.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">Tautan Google Spreadsheet (HTTPS)</label>
                <input
                  type="url"
                  value={importSheetUrl}
                  onChange={(e) => setImportSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full rounded-lg border bg-white px-3 py-2 text-xs"
                />
                <p className="text-[11px] text-slate-500">
                  Pastikan akses Google Sheet diatur ke <strong>Siapa saja yang memiliki link dapat melihat (Viewer)</strong> dan hanya memuat kolom keputusan kelulusan (tanpa data sensitif).
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={importLoading}
                onClick={handlePreviewSelectionImport}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {importLoading ? 'Memproses Pratinjau...' : 'Cek & Preview Data'}
              </button>
            </div>

            {importPreview && (
              <div className="space-y-3 border-t pt-3">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">Total Baris: {importPreview.total_rows}</span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">Siap Diterapkan: {importPreview.ready_count}</span>
                  {importPreview.locked_count > 0 && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Terkunci: {importPreview.locked_count}</span>
                  )}
                  {importPreview.error_count > 0 && (
                    <span className="rounded-full bg-rose-100 px-3 py-1 font-semibold text-rose-800">Perlu Perbaikan: {importPreview.error_count}</span>
                  )}
                </div>

                <div className="max-h-64 overflow-y-auto rounded-lg border">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Baris</th>
                        <th className="px-3 py-2">Pendaftar</th>
                        <th className="px-3 py-2">Keputusan</th>
                        <th className="px-3 py-2">Program</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {importPreview.rows.map((r) => (
                        <tr key={r.row_number}>
                          <td className="px-3 py-2 font-mono">{r.row_number}</td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-800">{r.full_name ?? r.input_name ?? '-'}</div>
                            <div className="font-mono text-[10px] text-slate-500">{r.registration_no ?? r.input_registration_no}</div>
                          </td>
                          <td className="px-3 py-2">
                            {r.new_selection_status === 'passed'
                              ? 'LULUS'
                              : r.new_selection_status === 'failed'
                                ? 'TIDAK DITERIMA'
                                : r.input_decision || '-'}
                          </td>
                          <td className="px-3 py-2">{r.new_program_label ?? r.input_program ?? '-'}</td>
                          <td className="px-3 py-2">
                            {r.match_status === 'ready' ? (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">Siap</span>
                            ) : (
                              <span className="text-rose-700">{r.error ?? r.match_status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setImportModalOpen(false)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
                  <button
                    type="button"
                    disabled={bulkBusy || importPreview.ready_count === 0}
                    onClick={handleApplyImportPreview}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {bulkBusy ? 'Menyimpan...' : `Terapkan ${importPreview.ready_count} Keputusan Seleksi`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal WA Blast Kirim Link VA Daftar Ulang ke Banyak Peserta */}
      {vaBlastModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kirim Link VA Daftar Ulang (WA Blast)
                </h3>
                <p className="text-xs text-slate-500">
                  Mengirimkan link / informasi VA langsung ke WhatsApp <strong>{selectedIds.length} peserta terpilih</strong> dalam sekali kirim.
                </p>
              </div>
              <button type="button" onClick={() => setVaBlastModalOpen(false)} className="text-xs text-slate-500 hover:text-slate-800">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Link Portal VA atau Nomor VA Daftar Ulang
                </label>
                <input
                  type="text"
                  value={vaBlastLink}
                  onChange={(e) => setVaBlastLink(e.target.value)}
                  placeholder="https://va.um.ac.id/... atau nomor VA kelompok ini"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Isi sesuai link/nomor VA gelombang atau kelompok peserta yang dipilih saat ini (dapat diubah kapan saja).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan / Panduan Nominal (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={vaBlastNotes}
                  onChange={(e) => setVaBlastNotes(e.target.value)}
                  placeholder="Contoh: Silakan bayar sesuai nominal tagihan daftar ulang sebelum tanggal..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>

              <label className="inline-flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50/70 p-2.5 text-xs text-teal-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vaBlastSyncDashboard}
                  onChange={(e) => setVaBlastSyncDashboard(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded text-teal-700"
                />
                <span>
                  Simpan &amp; perbarui link VA ini langsung pada <strong>Dashboard Calon Murid</strong> masing-masing anak terpilih.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setVaBlastModalOpen(false)}
                className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={vaBlastBusy}
                onClick={handleSubmitVaBlast}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {vaBlastBusy ? 'Mengirim WA Blast...' : `Kirim Link VA ke WA (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
