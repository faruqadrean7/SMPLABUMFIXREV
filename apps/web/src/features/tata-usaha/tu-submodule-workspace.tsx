'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  tuApi,
  TuAgenda,
  TuDocument,
  TuLetter,
  TuServiceRequest,
} from '@/features/tata-usaha/tu-api';
import { academicApi } from '@/features/academic/academic-api';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PermissionGate } from '@/components/shared/permission-gate';
import {
  Plus,
  Trash2,
  Search,
  Send,
  Download,
  Pencil,
  FileCheck2,
  Paperclip,
  RefreshCw,
  Printer,
  X,
} from 'lucide-react';

const CLASSIFICATION_OPTIONS = [
  { code: 'TU', label: 'TU — Administrasi Umum' },
  { code: '421.3', label: '421.3 — Pendidikan Menengah / SMP' },
  { code: '800', label: '800 — Kepegawaian & SK Tugas' },
  { code: '900', label: '900 — Keuangan / BOS' },
  { code: '000', label: '000 — Umum & Ketatalaksanaan' },
  { code: 'SK', label: 'SK — Surat Keputusan' },
  { code: 'UND', label: 'UND — Undangan Resmi' },
  { code: 'KET', label: 'KET — Surat Keterangan' },
  { code: 'SP', label: 'SP — Surat Tugas / Pengantar' },
];

const DISPOSITION_UNIT_PRESETS = [
  'Waka Kurikulum',
  'Waka Kesiswaan',
  'Waka Sarpras',
  'Bendahara BOS',
  'Koordinator BK',
  'Urusan Tata Usaha',
];

const DISPOSITION_NOTE_PRESETS = [
  'Mohon ditindaklanjuti sesuai ketentuan.',
  'Koordinasikan dengan unit terkait.',
  'Hadiri / wakili sesuai jadwal.',
  'Arsipkan sebagai dokumen referensi.',
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const axiosErr = err as {
      response?: { data?: { error?: { message?: string }; message?: string } };
      message?: string;
    };
    return (
      axiosErr.response?.data?.error?.message ||
      axiosErr.response?.data?.message ||
      axiosErr.message ||
      fallback
    );
  }
  return fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(anchor);
}

export function TuSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const submoduleMeta = ECOSYSTEM_MODULES['tata-usaha']?.submodules?.[submoduleSlug];

  const mode =
    submoduleSlug === 'surat-masuk-keluar' || submoduleSlug === 'disposisi-surat'
      ? 'letters'
      : submoduleSlug === 'agenda-kegiatan'
        ? 'agendas'
        : submoduleSlug === 'surat-keterangan' || submoduleSlug === 'legalisir' || submoduleSlug === 'formulir-pengajuan'
          ? 'requests'
          : 'documents';

  const isDispositionView = submoduleSlug === 'disposisi-surat';

  const docCategory: TuDocument['category'] =
    submoduleSlug === 'inventaris-dokumen'
      ? 'inventaris'
      : submoduleSlug === 'dokumen-sekolah'
        ? 'dokumen_sekolah'
        : 'arsip_digital';

  const requestType: TuServiceRequest['service_type'] =
    submoduleSlug === 'legalisir'
      ? 'legalisir'
      : submoduleSlug === 'formulir-pengajuan'
        ? 'pengajuan_lain'
        : 'surat_keterangan';

  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [letters, setLetters] = useState<TuLetter[]>([]);
  const [documents, setDocuments] = useState<TuDocument[]>([]);
  const [requests, setRequests] = useState<TuServiceRequest[]>([]);
  const [agendas, setAgendas] = useState<TuAgenda[]>([]);

  // Form Create / Edit State
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [direction, setDirection] = useState<'masuk' | 'keluar'>('keluar');
  const [letterNumberInput, setLetterNumberInput] = useState('');
  const [classificationCode, setClassificationCode] = useState('TU');
  const [priority, setPriority] = useState<TuLetter['priority']>('biasa');
  const [subject, setSubject] = useState('');
  const [party, setParty] = useState('');
  const [dateVal, setDateVal] = useState(() => new Date().toISOString().slice(0, 10));
  const [summaryText, setSummaryText] = useState('');
  const [docCode, setDocCode] = useState('');
  const [docYear, setDocYear] = useState<number>(new Date().getFullYear());
  const [docValidUntil, setDocValidUntil] = useState('');
  const [docStatus, setDocStatus] = useState<TuDocument['status']>('aktif');
  const [applicantRole, setApplicantRole] = useState<'siswa' | 'guru' | 'pegawai' | 'alumni' | 'umum'>('siswa');
  const [applicantIdentifier, setApplicantIdentifier] = useState('');
  const [copiesCount, setCopiesCount] = useState(1);
  const [agendaCategory, setAgendaCategory] = useState('rapat');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [picName, setPicName] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  // Modal Disposisi Surat
  const [disposeTarget, setDisposeTarget] = useState<TuLetter | null>(null);
  const [disposeTo, setDisposeTo] = useState('Waka Kurikulum');
  const [disposeNote, setDisposeNote] = useState('');
  const [disposeDueDate, setDisposeDueDate] = useState('');
  const [disposeStatus, setDisposeStatus] = useState<'disposisi' | 'selesai' | 'arsip'>('disposisi');

  // Modal Proses Layanan TU
  const [processTarget, setProcessTarget] = useState<TuServiceRequest | null>(null);
  const [processStatus, setProcessStatus] = useState<'diproses' | 'selesai' | 'ditolak'>('selesai');
  const [processLetterNumber, setProcessLetterNumber] = useState('');
  const [processNotes, setProcessNotes] = useState('');

  // Konfirmasi Hapus
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string; kind: 'letter' | 'document' | 'agenda' } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const resetFormFields = (defaultDir: 'masuk' | 'keluar' = isDispositionView ? 'masuk' : 'keluar') => {
    setEditingId(null);
    setDirection(defaultDir);
    setLetterNumberInput('');
    setClassificationCode('TU');
    setPriority('biasa');
    setSubject('');
    setParty('');
    setDateVal(new Date().toISOString().slice(0, 10));
    setSummaryText('');
    setDocCode('');
    setDocYear(new Date().getFullYear());
    setDocValidUntil('');
    setDocStatus('aktif');
    setApplicantRole('siswa');
    setApplicantIdentifier('');
    setCopiesCount(1);
    setAgendaCategory('rapat');
    setStartTime('');
    setEndTime('');
    setPicName('');
    setAttachmentFile(null);
  };

  async function loadData(overrideSearch?: string) {
    setLoading(true);
    setError(null);
    const searchQuery = overrideSearch !== undefined ? overrideSearch : search;
    try {
      if (mode === 'letters') {
        const res = await tuApi.listLetters({
          direction: isDispositionView
            ? 'masuk'
            : directionFilter === 'all'
              ? undefined
              : directionFilter,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        });
        setLetters(res);
      } else if (mode === 'agendas') {
        const res = await tuApi.listAgendas({
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        });
        setAgendas(res);
      } else if (mode === 'requests') {
        const res = await tuApi.listServiceRequests({
          service_type: requestType,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        });
        setRequests(res);
      } else {
        const res = await tuApi.listDocuments({
          category: docCategory,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        });
        setDocuments(res);
      }
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal memuat data Tata Usaha.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSearch('');
    setDirectionFilter(isDispositionView ? 'masuk' : 'all');
    setStatusFilter('all');
    setShowForm(false);
    setDisposeTarget(null);
    setProcessTarget(null);
    setSuccessMsg(null);
    resetFormFields(isDispositionView ? 'masuk' : 'keluar');
    loadData('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (mode === 'letters') {
        const payload = {
          direction,
          letter_number: letterNumberInput.trim() || undefined,
          classification_code: classificationCode,
          subject,
          sender_or_recipient: party,
          letter_date: dateVal,
          priority,
          summary: summaryText.trim() || undefined,
          attachment: attachmentFile,
        };
        if (editingId) {
          await tuApi.updateLetter(editingId, payload);
          setSuccessMsg('Data surat berhasil diperbarui.');
        } else {
          await tuApi.createLetter(payload);
          setSuccessMsg('Surat baru berhasil dicatat ke agenda TU.');
        }
      } else if (mode === 'agendas') {
        const payload = {
          title: subject,
          category: agendaCategory,
          event_date: dateVal,
          start_time: startTime.trim() || undefined,
          end_time: endTime.trim() || undefined,
          location: party.trim() || undefined,
          pic_name: picName.trim() || undefined,
          description: summaryText.trim() || undefined,
        };
        if (editingId) {
          await tuApi.updateAgenda(editingId, payload);
          setSuccessMsg('Agenda kegiatan berhasil diperbarui.');
        } else {
          await tuApi.createAgenda(payload);
          setSuccessMsg('Agenda kegiatan berhasil ditambahkan.');
        }
      } else if (mode === 'requests') {
        await tuApi.createServiceRequest({
          service_type: requestType,
          applicant_name: party,
          applicant_role: applicantRole,
          applicant_identifier: applicantIdentifier.trim() || undefined,
          purpose: subject,
          copies_count: copiesCount,
          notes: summaryText.trim() || undefined,
        });
        setSuccessMsg('Pengajuan layanan Tata Usaha berhasil dicatat.');
      } else {
        const payload = {
          code: docCode.trim() || undefined,
          title: subject,
          category: docCategory,
          rack_location: party.trim() || undefined,
          document_year: docYear,
          valid_until: docValidUntil || undefined,
          status: docStatus,
          description: summaryText.trim() || undefined,
          attachment: attachmentFile,
        };
        if (editingId) {
          await tuApi.updateDocument(editingId, payload);
          setSuccessMsg('Dokumen / arsip berhasil diperbarui.');
        } else {
          await tuApi.createDocument(payload);
          setSuccessMsg('Dokumen / arsip berhasil disimpan.');
        }
      }

      resetFormFields();
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal menyimpan data Tata Usaha.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDispose(e: React.FormEvent) {
    e.preventDefault();
    if (!disposeTarget) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await tuApi.disposeLetter(disposeTarget.id, {
        disposition_to: disposeTo.trim(),
        disposition_note: disposeNote.trim() || undefined,
        due_date: disposeDueDate || undefined,
        status: disposeStatus,
      });
      setDisposeTarget(null);
      setSuccessMsg('Disposisi surat berhasil disimpan.');
      await loadData();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal menyimpan disposisi surat.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmProcessRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!processTarget) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await tuApi.processServiceRequest(processTarget.id, {
        status: processStatus,
        issued_letter_number: processLetterNumber.trim() || undefined,
        notes: processNotes.trim() || undefined,
      });
      setProcessTarget(null);
      setSuccessMsg('Status layanan Tata Usaha berhasil diperbarui.');
      await loadData();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal memproses pengajuan layanan TU.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExecuteDelete() {
    if (!deleteConfirm) return;
    setSubmitting(true);
    setDeleteError(null);
    try {
      if (deleteConfirm.kind === 'letter') {
        await tuApi.deleteLetter(deleteConfirm.id);
      } else if (deleteConfirm.kind === 'document') {
        await tuApi.deleteDocument(deleteConfirm.id);
      } else {
        await tuApi.deleteAgenda(deleteConfirm.id);
      }
      setDeleteConfirm(null);
      setSuccessMsg('Data berhasil dihapus.');
      await loadData();
    } catch (err: unknown) {
      setDeleteError(extractErrorMessage(err, 'Gagal menghapus data.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadPrivateFile(fileId: string) {
    setBusyId(`file-${fileId}`);
    setError(null);
    try {
      const { url } = await academicApi.getFileUrl(fileId);
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal membuka lampiran berkas.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownloadPdf(kind: 'disposition' | 'service', id: string, fileLabel: string) {
    setBusyId(`pdf-${id}`);
    setError(null);
    try {
      const blob =
        kind === 'disposition'
          ? await tuApi.downloadDispositionPdf(id)
          : await tuApi.downloadServiceRequestPdf(id);
      triggerBlobDownload(blob, `${fileLabel}.pdf`);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Gagal mengunduh dokumen PDF.'));
    } finally {
      setBusyId(null);
    }
  }

  const openEditLetter = (l: TuLetter) => {
    setEditingId(l.id);
    setDirection(l.direction);
    setLetterNumberInput(l.letter_number);
    setClassificationCode(l.classification_code || 'TU');
    setPriority(l.priority || 'biasa');
    setSubject(l.subject);
    setParty(l.sender_or_recipient);
    setDateVal(l.letter_date);
    setSummaryText(l.summary || '');
    setAttachmentFile(null);
    setShowForm(true);
  };

  const openEditDocument = (d: TuDocument) => {
    setEditingId(d.id);
    setDocCode(d.code);
    setSubject(d.title);
    setParty(d.rack_location || '');
    setDocYear(d.document_year || new Date().getFullYear());
    setDocValidUntil(d.valid_until || '');
    setDocStatus(d.status || 'aktif');
    setSummaryText(d.description || '');
    setAttachmentFile(null);
    setShowForm(true);
  };

  const openEditAgenda = (a: TuAgenda) => {
    setEditingId(a.id);
    setSubject(a.title);
    setAgendaCategory(a.category || 'rapat');
    setDateVal(a.event_date);
    setStartTime(a.start_time || '');
    setEndTime(a.end_time || '');
    setParty(a.location || '');
    setPicName(a.pic_name || '');
    setSummaryText(a.description || '');
    setShowForm(true);
  };

  const pageTitle = submoduleMeta?.title || submoduleSlug.replace(/-/g, ' ');
  const pageDescription =
    submoduleMeta?.description || 'Pengelolaan administrasi Tata Usaha SMP Laboratorium UM.';

  const statusFilterOptions = useMemo(() => {
    if (mode === 'letters') return ['terdaftar', 'disposisi', 'selesai', 'arsip', 'draft'];
    if (mode === 'documents') return ['aktif', 'kadaluarsa', 'arsip'];
    if (mode === 'requests') return ['diajukan', 'diproses', 'selesai', 'ditolak'];
    return ['terjadwal', 'berlangsung', 'selesai', 'dibatalkan'];
  }, [mode]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">01. Tata Usaha</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{pageTitle}</h1>
          <p className="text-xs text-slate-600 mt-0.5">{pageDescription}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadData()} disabled={loading} className="gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
          <PermissionGate permission="tata_usaha.manage">
            <Button
              size="sm"
              onClick={() => {
                if (showForm) {
                  setShowForm(false);
                  resetFormFields();
                } else {
                  resetFormFields();
                  setShowForm(true);
                }
              }}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {showForm ? 'Tutup Form' : 'Tambah Data'}
            </Button>
          </PermissionGate>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-500 hover:text-rose-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && (
        <PermissionGate permission="tata_usaha.manage">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {editingId ? 'Perbarui Data Tata Usaha' : 'Tambah Data Baru'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveForm} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mode === 'letters' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Arah Surat</label>
                      <select
                        value={direction}
                        onChange={(e) => setDirection(e.target.value as 'masuk' | 'keluar')}
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <option value="keluar">Surat Keluar (Nomor Formal Otomatis)</option>
                        <option value="masuk">Surat Masuk</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Klasifikasi Arsip</label>
                      <select
                        value={classificationCode}
                        onChange={(e) => setClassificationCode(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        {CLASSIFICATION_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Nomor Surat {direction === 'keluar' ? '(Kosongkan untuk Otomatis)' : '(Nomor Asal Pengirim)'}
                      </label>
                      <Input
                        value={letterNumberInput}
                        onChange={(e) => setLetterNumberInput(e.target.value)}
                        placeholder={direction === 'keluar' ? 'Otomatis jika kosong' : 'Misal: 421.3/120/DINAS/2026'}
                        className="text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Sifat / Prioritas</label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as TuLetter['priority'])}
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <option value="biasa">Biasa</option>
                        <option value="penting">Penting</option>
                        <option value="segera">Segera</option>
                        <option value="rahasia">Rahasia</option>
                      </select>
                    </div>
                  </>
                )}

                {mode === 'documents' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Arsip / Dokumen (Opsional)</label>
                      <Input
                        value={docCode}
                        onChange={(e) => setDocCode(e.target.value)}
                        placeholder="Otomatis DOK-... jika kosong"
                        className="text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tahun Dokumen</label>
                      <Input
                        type="number"
                        min={1990}
                        max={2100}
                        value={docYear}
                        onChange={(e) => setDocYear(Number(e.target.value) || new Date().getFullYear())}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Masa Berlaku Sampai (Opsional)</label>
                      <Input
                        type="date"
                        value={docValidUntil}
                        onChange={(e) => setDocValidUntil(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Status Arsip</label>
                      <select
                        value={docStatus}
                        onChange={(e) => setDocStatus(e.target.value as TuDocument['status'])}
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <option value="aktif">Aktif</option>
                        <option value="arsip">Arsip</option>
                        <option value="kadaluarsa">Kedaluwarsa</option>
                      </select>
                    </div>
                  </>
                )}

                {mode === 'requests' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Peran Pemohon</label>
                      <select
                        value={applicantRole}
                        onChange={(e) =>
                          setApplicantRole(e.target.value as 'siswa' | 'guru' | 'pegawai' | 'alumni' | 'umum')
                        }
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <option value="siswa">Siswa</option>
                        <option value="guru">Guru</option>
                        <option value="pegawai">Pegawai</option>
                        <option value="alumni">Alumni</option>
                        <option value="umum">Umum</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">NIS / NIP / Identitas (Opsional)</label>
                      <Input
                        value={applicantIdentifier}
                        onChange={(e) => setApplicantIdentifier(e.target.value)}
                        placeholder="Misal: 26001 / NIP"
                        className="text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jumlah Salinan / Lembar</label>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={copiesCount}
                        onChange={(e) => setCopiesCount(Math.max(1, Number(e.target.value) || 1))}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {mode === 'agendas' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kategori Kegiatan</label>
                      <select
                        value={agendaCategory}
                        onChange={(e) => setAgendaCategory(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <option value="rapat">Rapat Dinas</option>
                        <option value="upacara">Upacara / Peringatan</option>
                        <option value="kegiatan_siswa">Kegiatan Siswa</option>
                        <option value="kunjungan">Kunjungan / Tamu Dinas</option>
                        <option value="lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Waktu Mulai - Selesai</label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="text-xs"
                        />
                        <Input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Penanggung Jawab (PIC)</label>
                      <Input
                        value={picName}
                        onChange={(e) => setPicName(e.target.value)}
                        placeholder="Nama koordinator kegiatan"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {mode === 'letters'
                      ? 'Perihal Surat'
                      : mode === 'agendas'
                        ? 'Judul Kegiatan'
                        : mode === 'requests'
                          ? 'Keperluan / Jenis Layanan'
                          : 'Judul Dokumen / Arsip'}
                  </label>
                  <Input required value={subject} onChange={(e) => setSubject(e.target.value)} className="text-xs" />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {mode === 'letters'
                      ? 'Pengirim / Instansi Tujuan'
                      : mode === 'agendas'
                        ? 'Lokasi Kegiatan'
                        : mode === 'requests'
                          ? 'Nama Pemohon'
                          : 'Lokasi Rak / Ordner (Opsional)'}
                  </label>
                  <Input
                    required={mode === 'letters' || mode === 'requests'}
                    value={party}
                    onChange={(e) => setParty(e.target.value)}
                    className="text-xs"
                  />
                </div>

                {(mode === 'letters' || mode === 'agendas') && (
                  <div>
                    <label className="block text-xs font-medium mb-1">Tanggal</label>
                    <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                  </div>
                )}

                {(mode === 'letters' || mode === 'documents') && (
                  <div>
                    <label className="block text-xs font-medium mb-1">Lampiran Scan / Berkas (PDF, JPG, DOCX)</label>
                    <Input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                      onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
                      className="text-xs file:mr-2 file:text-xs"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium mb-1">
                    {mode === 'letters' ? 'Ringkasan Isi Surat (Opsional)' : 'Keterangan / Catatan Tambahan (Opsional)'}
                  </label>
                  <Input
                    value={summaryText}
                    onChange={(e) => setSummaryText(e.target.value)}
                    placeholder="Tambahkan ringkasan atau catatan administrasi..."
                    className="text-xs"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      resetFormFields();
                      setShowForm(false);
                    }}
                    className="text-xs"
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                    {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="text-sm font-semibold">
            {isDispositionView ? 'Antrean & Riwayat Disposisi Surat Masuk' : 'Daftar Data'}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'letters' && !isDispositionView && (
              <select
                aria-label="Filter arah surat"
                value={directionFilter}
                onChange={(e) => setDirectionFilter(e.target.value as 'all' | 'masuk' | 'keluar')}
                className="rounded-md border px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="all">Semua Arah</option>
                <option value="masuk">Surat Masuk</option>
                <option value="keluar">Surat Keluar</option>
              </select>
            )}

            <select
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border px-2.5 py-1.5 text-xs bg-white capitalize"
            >
              <option value="all">Semua Status</option>
              {statusFilterOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="relative w-56">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari nomor / judul / pihak..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => loadData()} className="text-xs">
              Terapkan
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Memuat data Tata Usaha...</p>
          ) : mode === 'letters' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">No. Agenda &amp; Surat</th>
                    <th className="px-3 py-2">Arah</th>
                    <th className="px-3 py-2">Perihal &amp; Pengirim/Tujuan</th>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Disposisi / Tujuan</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {letters.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Belum ada surat tercatat untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    letters.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-semibold text-slate-900">{l.letter_number}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {l.agenda_no || 'Non-Agenda'} &bull; Klasifikasi: {l.classification_code}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="outline" className="uppercase text-[10px]">
                            {l.direction}
                          </Badge>
                          <div className="text-[10px] text-slate-500 mt-0.5 uppercase">{l.priority}</div>
                        </td>
                        <td className="px-3 py-2.5 max-w-xs">
                          <div className="font-semibold text-slate-900">{l.subject}</div>
                          <div className="text-[11px] text-slate-600">{l.sender_or_recipient}</div>
                          {l.file && (
                            <button
                              type="button"
                              disabled={busyId === `file-${l.file.id}`}
                              onClick={() => handleDownloadPrivateFile(l.file!.id)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline font-medium"
                            >
                              <Paperclip className="h-3 w-3" />
                              Unduh Lampiran
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{l.letter_date}</td>
                        <td className="px-3 py-2.5 max-w-xs">
                          {l.disposition_to ? (
                            <div>
                              <span className="font-semibold text-slate-800">{l.disposition_to}</span>
                              {l.disposition_note && (
                                <p className="text-[11px] text-slate-500 line-clamp-2">{l.disposition_note}</p>
                              )}
                              {l.due_date && (
                                <span className="text-[10px] font-mono text-amber-700">Batas: {l.due_date}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="outline" className="capitalize">
                            {l.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {l.direction === 'masuk' && (
                              <PermissionGate permission={['tata_usaha.manage', 'executive.approval.manage']}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] gap-1"
                                  onClick={() => {
                                    setDisposeTarget(l);
                                    setDisposeTo(l.disposition_to || 'Waka Kurikulum');
                                    setDisposeNote(l.disposition_note || '');
                                    setDisposeDueDate(l.due_date || '');
                                    setDisposeStatus(l.status === 'selesai' || l.status === 'arsip' ? l.status : 'disposisi');
                                  }}
                                >
                                  <Send className="h-3 w-3" />
                                  Disposisi
                                </Button>
                              </PermissionGate>
                            )}

                            {l.direction === 'masuk' && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === `pdf-${l.id}`}
                                className="h-7 text-[11px] gap-1"
                                onClick={() => handleDownloadPdf('disposition', l.id, `disposisi-${l.agenda_no || l.id}`)}
                              >
                                <Printer className="h-3 w-3" />
                                PDF
                              </Button>
                            )}

                            <PermissionGate permission="tata_usaha.manage">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => openEditLetter(l)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-rose-600"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteConfirm({ id: l.id, label: l.letter_number, kind: 'letter' });
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </PermissionGate>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : mode === 'requests' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">No. Ajuan</th>
                    <th className="px-3 py-2">Pemohon</th>
                    <th className="px-3 py-2">Keperluan</th>
                    <th className="px-3 py-2">Salinan</th>
                    <th className="px-3 py-2">No. Surat Terbit &amp; QR</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Belum ada pengajuan layanan Tata Usaha.
                      </td>
                    </tr>
                  ) : (
                    requests.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono">{r.request_no}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{r.applicant_name}</div>
                          <div className="text-[11px] text-slate-500 capitalize">
                            {r.applicant_role}
                            {r.applicant_identifier ? ` • ${r.applicant_identifier}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 max-w-xs">
                          <div>{r.purpose}</div>
                          {r.notes && <div className="text-[11px] text-slate-500">{r.notes}</div>}
                        </td>
                        <td className="px-3 py-2.5">{r.copies_count} lbr</td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-semibold text-slate-800">{r.issued_letter_number || '-'}</div>
                          {r.verify_token && (
                            <div className="text-[10px] font-mono text-emerald-700">Token: {r.verify_token}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="outline" className="capitalize">
                            {r.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PermissionGate permission="tata_usaha.manage">
                              {r.status !== 'selesai' && (
                                <Button
                                  size="sm"
                                  className="h-7 text-[11px] gap-1"
                                  onClick={() => {
                                    setProcessTarget(r);
                                    setProcessStatus('selesai');
                                    setProcessLetterNumber(r.issued_letter_number || '');
                                    setProcessNotes(r.notes || '');
                                  }}
                                >
                                  <FileCheck2 className="h-3 w-3" />
                                  Proses / Terbitkan
                                </Button>
                              )}
                            </PermissionGate>

                            {r.status === 'selesai' && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === `pdf-${r.id}`}
                                className="h-7 text-[11px] gap-1"
                                onClick={() => handleDownloadPdf('service', r.id, `dokumen-${r.request_no}`)}
                              >
                                <Download className="h-3 w-3" />
                                Unduh PDF Resmi
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : mode === 'agendas' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Tanggal &amp; Waktu</th>
                    <th className="px-3 py-2">Kegiatan &amp; Kategori</th>
                    <th className="px-3 py-2">Lokasi</th>
                    <th className="px-3 py-2">PIC</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {agendas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Belum ada agenda kegiatan tercatat.
                      </td>
                    </tr>
                  ) : (
                    agendas.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-semibold">{a.event_date}</div>
                          {(a.start_time || a.end_time) && (
                            <div className="text-[11px] text-slate-500">
                              {a.start_time || '--:--'} - {a.end_time || '--:--'}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{a.title}</div>
                          <div className="text-[11px] text-slate-500 uppercase">{a.category}</div>
                        </td>
                        <td className="px-3 py-2.5">{a.location || '-'}</td>
                        <td className="px-3 py-2.5">{a.pic_name || '-'}</td>
                        <td className="px-3 py-2.5">
                          <PermissionGate
                            permission="tata_usaha.manage"
                            fallback={<Badge variant="outline">{a.status}</Badge>}
                          >
                            <select
                              value={a.status}
                              disabled={busyId === `agenda-${a.id}`}
                              onChange={async (e) => {
                                const nextStatus = e.target.value;
                                setBusyId(`agenda-${a.id}`);
                                setError(null);
                                try {
                                  await tuApi.updateAgenda(a.id, { status: nextStatus });
                                  await loadData();
                                } catch (err: unknown) {
                                  setError(extractErrorMessage(err, 'Gagal mengubah status agenda.'));
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="rounded border px-2 py-1 text-xs bg-white"
                            >
                              <option value="terjadwal">terjadwal</option>
                              <option value="berlangsung">berlangsung</option>
                              <option value="selesai">selesai</option>
                              <option value="dibatalkan">dibatalkan</option>
                            </select>
                          </PermissionGate>
                        </td>
                        <td className="px-3 py-2.5">
                          <PermissionGate permission="tata_usaha.manage">
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => openEditAgenda(a)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-rose-600"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteConfirm({ id: a.id, label: a.title, kind: 'agenda' });
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </PermissionGate>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Kode</th>
                    <th className="px-3 py-2">Judul &amp; Deskripsi</th>
                    <th className="px-3 py-2">Lokasi Rak</th>
                    <th className="px-3 py-2">Tahun / Berlaku</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {documents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Belum ada dokumen tercatat.
                      </td>
                    </tr>
                  ) : (
                    documents.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono">{d.code}</td>
                        <td className="px-3 py-2.5 max-w-xs">
                          <div className="font-medium text-slate-900">{d.title}</div>
                          {d.description && <div className="text-[11px] text-slate-500 line-clamp-2">{d.description}</div>}
                          {d.file && (
                            <button
                              type="button"
                              disabled={busyId === `file-${d.file.id}`}
                              onClick={() => handleDownloadPrivateFile(d.file!.id)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline font-medium"
                            >
                              <Paperclip className="h-3 w-3" />
                              Unduh Berkas
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5">{d.rack_location || '-'}</td>
                        <td className="px-3 py-2.5">
                          <div>{d.document_year || '-'}</div>
                          {d.valid_until && (
                            <div className="text-[11px] text-slate-500">s/d {d.valid_until}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="outline" className="capitalize">
                            {d.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <PermissionGate permission="tata_usaha.manage">
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => openEditDocument(d)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-rose-600"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteConfirm({ id: d.id, label: d.title, kind: 'document' });
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </PermissionGate>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Disposisi Surat Kepsek */}
      {disposeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Disposisi Surat Masuk</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {disposeTarget.letter_number} &bull; {disposeTarget.subject}
                </p>
              </div>
              <button type="button" onClick={() => setDisposeTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDispose} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Diteruskan Kepada Unit / Pejabat</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {DISPOSITION_UNIT_PRESETS.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setDisposeTo(unit)}
                      className={`px-2 py-1 rounded text-[11px] border ${
                        disposeTo === unit ? 'bg-blue-50 border-blue-500 text-blue-700 font-semibold' : 'bg-white text-slate-600'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
                <Input
                  required
                  value={disposeTo}
                  onChange={(e) => setDisposeTo(e.target.value)}
                  placeholder="Unit atau nama penerima disposisi"
                  className="text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Instruksi / Catatan Disposisi</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {DISPOSITION_NOTE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDisposeNote(preset)}
                      className="px-2 py-0.5 rounded text-[10px] border bg-slate-50 text-slate-600 hover:bg-slate-100"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={disposeNote}
                  onChange={(e) => setDisposeNote(e.target.value)}
                  placeholder="Tuliskan arahan kepala sekolah atau tindak lanjut..."
                  className="w-full rounded-md border px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Batas Waktu Tindak Lanjut</label>
                  <Input
                    type="date"
                    value={disposeDueDate}
                    onChange={(e) => setDisposeDueDate(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Status Surat</label>
                  <select
                    value={disposeStatus}
                    onChange={(e) => setDisposeStatus(e.target.value as 'disposisi' | 'selesai' | 'arsip')}
                    className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                  >
                    <option value="disposisi">Disposisi</option>
                    <option value="selesai">Selesai Ditindaklanjuti</option>
                    <option value="arsip">Arsipkan</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setDisposeTarget(null)} className="text-xs">
                  Batal
                </Button>
                <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                  {submitting ? 'Menyimpan...' : 'Simpan Disposisi'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Proses Pengajuan Layanan TU */}
      {processTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Proses Layanan Tata Usaha</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {processTarget.request_no} &bull; {processTarget.applicant_name}
                </p>
              </div>
              <button type="button" onClick={() => setProcessTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmProcessRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Status Pengajuan</label>
                <select
                  value={processStatus}
                  onChange={(e) => setProcessStatus(e.target.value as 'diproses' | 'selesai' | 'ditolak')}
                  className="w-full rounded-md border px-3 py-2 text-xs bg-white"
                >
                  <option value="diproses">Sedang Diproses</option>
                  <option value="selesai">Selesai &amp; Terbitkan Nomor Surat</option>
                  <option value="ditolak">Tolak Pengajuan</option>
                </select>
              </div>

              {processStatus === 'selesai' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nomor Surat Resmi (Kosongkan untuk Generate Otomatis)
                  </label>
                  <Input
                    value={processLetterNumber}
                    onChange={(e) => setProcessLetterNumber(e.target.value)}
                    placeholder="Otomatis mengikuti format TU"
                    className="text-xs font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">Catatan Pemrosesan / Pengambilan</label>
                <textarea
                  rows={3}
                  value={processNotes}
                  onChange={(e) => setProcessNotes(e.target.value)}
                  placeholder="Informasi pengambilan berkas atau alasan penolakan..."
                  className="w-full rounded-md border px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setProcessTarget(null)} className="text-xs">
                  Batal
                </Button>
                <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                  {submitting ? 'Memproses...' : 'Simpan Status'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleExecuteDelete}
        title="Konfirmasi Penghapusan Data TU"
        description="Data yang dihapus akan diarsipkan (soft-delete) dan dicatat di log audit."
        affectedItemName={deleteConfirm?.label}
        confirmLabel="Hapus Data"
        variant="danger"
        isLoading={submitting}
        error={deleteError}
      />
    </div>
  );
}
