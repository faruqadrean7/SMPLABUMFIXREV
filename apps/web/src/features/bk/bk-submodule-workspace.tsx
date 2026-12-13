'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  bkApi,
  BkCaseItem,
  BkFollowUpItem,
  BkParentContactItem,
  BkSessionItem,
  BkStudentLookup,
  BkSummary,
} from '@/features/bk/bk-api';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Edit2,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

const BK_WRITE_PERMISSION = 'counseling.case.write';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'penanganan-kasus': {
    title: 'Penanganan Kasus BK',
    description:
      'Pencatatan kasus berdasarkan 4 bidang layanan POP BK (Pribadi, Sosial, Belajar, Karir), terenkripsi dan diaudit.',
  },
  'konseling-individu-kelompok': {
    title: 'Konseling Individu & Kelompok',
    description:
      'Jadwal dan catatan layanan konseling pribadi maupun dinamika kelompok dengan enkripsi at-rest.',
  },
  'evaluasi-tindak-lanjut': {
    title: 'Evaluasi & Tindak Lanjut',
    description:
      'Pemantauan perkembangan perilaku/belajar siswa dan rekomendasi tindak lanjut pascakonseling.',
  },
  'komunikasi-orang-tua': {
    title: 'Komunikasi Orang Tua / Wali & Home Visit',
    description:
      'Dokumentasi panggilan orang tua, koordinasi WhatsApp/telepon, serta kunjungan rumah (home visit).',
  },
};

const POP_BK_DOMAINS: Array<'Pribadi' | 'Sosial' | 'Belajar' | 'Karir'> = [
  'Pribadi',
  'Sosial',
  'Belajar',
  'Karir',
];

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return (
      maybeAxios.response?.data?.message ||
      maybeAxios.message ||
      'Gagal memuat data Bimbingan Konseling.'
    );
  }
  return 'Gagal memuat data Bimbingan Konseling.';
}

type DeleteTarget =
  | { kind: 'case'; id: string; label: string }
  | { kind: 'session'; id: string; label: string }
  | { kind: 'follow_up'; id: string; label: string }
  | { kind: 'parent_contact'; id: string; label: string };

export function BkSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['penanganan-kasus'];

  const [summary, setSummary] = useState<BkSummary | null>(null);
  const [students, setStudents] = useState<BkStudentLookup[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);
  const [sessions, setSessions] = useState<BkSessionItem[]>([]);
  const [followUps, setFollowUps] = useState<BkFollowUpItem[]>([]);
  const [parentContacts, setParentContacts] = useState<BkParentContactItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterA, setFilterA] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Edit / Delete tracking
  const [editingCase, setEditingCase] = useState<BkCaseItem | null>(null);
  const [editingSession, setEditingSession] = useState<BkSessionItem | null>(null);
  const [editingFollowUp, setEditingFollowUp] = useState<BkFollowUpItem | null>(null);
  const [editingContact, setEditingContact] = useState<BkParentContactItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form fields
  const [studentId, setStudentId] = useState('');
  const [caseDomain, setCaseDomain] = useState<'Pribadi' | 'Sosial' | 'Belajar' | 'Karir'>('Pribadi');
  const [primaryText, setPrimaryText] = useState('');
  const [secondaryText, setSecondaryText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().slice(0, 10));
  const [variantValue, setVariantValue] = useState('individu');
  const [formStatus, setFormStatus] = useState('selesai');

  const resetFormState = useCallback(() => {
    setStudentId('');
    setCaseDomain('Pribadi');
    setPrimaryText('');
    setSecondaryText('');
    setExtraText('');
    setDateValue(new Date().toISOString().slice(0, 10));
    setVariantValue(submoduleSlug === 'komunikasi-orang-tua' ? 'tatap_muka' : 'individu');
    setFormStatus(
      submoduleSlug === 'penanganan-kasus'
        ? 'aktif'
        : submoduleSlug === 'evaluasi-tindak-lanjut'
          ? 'dipantau'
          : 'selesai'
    );
    setEditingCase(null);
    setEditingSession(null);
    setEditingFollowUp(null);
    setEditingContact(null);
  }, [submoduleSlug]);

  useEffect(() => {
    setShowForm(false);
    setError(null);
    setNotice(null);
    setSearchQuery('');
    setFilterA('');
    setStatusFilter('');
    resetFormState();
  }, [submoduleSlug, resetFormState]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const search = searchQuery.trim() || undefined;
      const [summaryData, studentList] = await Promise.all([
        bkApi.getSummary(),
        bkApi.listStudentsLookup(),
      ]);
      setSummary(summaryData);
      setStudents(studentList);

      if (submoduleSlug === 'konseling-individu-kelompok') {
        setSessions(
          await bkApi.listSessions({
            search,
            session_type: filterA || undefined,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'evaluasi-tindak-lanjut') {
        setFollowUps(
          await bkApi.listFollowUps({
            search,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        setParentContacts(
          await bkApi.listParentContacts({
            search,
            contact_channel: filterA || undefined,
            status: statusFilter || undefined,
          })
        );
      } else {
        setCases(
          await bkApi.listCases({
            search,
            category: filterA || undefined,
            status: statusFilter || undefined,
          })
        );
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, searchQuery, filterA, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleSelectStudent(nextStudentId: string) {
    setStudentId(nextStudentId);
    if (submoduleSlug === 'komunikasi-orang-tua') {
      const stu = students.find((s) => s.id === nextStudentId);
      if (stu?.guardian_name && !primaryText.trim()) {
        setPrimaryText(stu.guardian_name);
      }
    }
  }

  function handleStartEditCase(item: BkCaseItem) {
    setEditingCase(item);
    setShowForm(true);
    setStudentId(item.student_id ?? '');
    const domain = POP_BK_DOMAINS.includes(item.category as 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir')
      ? (item.category as 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir')
      : 'Pribadi';
    setCaseDomain(domain);
    setFormStatus(item.status);
    setSecondaryText(item.is_redacted ? '' : item.summary_enc ?? '');
  }

  function handleStartEditSession(item: BkSessionItem) {
    setEditingSession(item);
    setShowForm(true);
    setStudentId(item.student_id ?? '');
    setVariantValue(item.session_type);
    setPrimaryText(item.topic);
    setDateValue(item.session_date.slice(0, 10));
    setExtraText(item.counselor_name ?? '');
    setFormStatus(item.status);
    setSecondaryText(item.is_redacted ? '' : item.session_notes_enc ?? '');
  }

  function handleStartEditFollowUp(item: BkFollowUpItem) {
    setEditingFollowUp(item);
    setShowForm(true);
    setStudentId(item.student_id ?? '');
    setPrimaryText(item.evaluation_topic);
    setDateValue(item.follow_up_date.slice(0, 10));
    setExtraText(item.recommendation ?? '');
    setFormStatus(item.status);
    setSecondaryText(item.is_redacted ? '' : item.progress_summary_enc ?? '');
  }

  function handleStartEditContact(item: BkParentContactItem) {
    setEditingContact(item);
    setShowForm(true);
    setStudentId(item.student_id ?? '');
    setPrimaryText(item.parent_name);
    setVariantValue(item.contact_channel);
    setDateValue(item.meeting_date.slice(0, 10));
    setFormStatus(item.status);
    setSecondaryText(item.is_redacted ? '' : item.summary_enc ?? '');
  }

  async function handleQuickComplete(kind: 'case' | 'session' | 'follow_up' | 'parent_contact', id: string) {
    setError(null);
    setNotice(null);
    try {
      if (kind === 'case') {
        await bkApi.updateCase(id, { status: 'selesai' });
      } else if (kind === 'session') {
        await bkApi.updateSession(id, { status: 'selesai' });
      } else if (kind === 'follow_up') {
        await bkApi.updateFollowUp(id, { status: 'selesai' });
      } else {
        await bkApi.updateParentContact(id, { status: 'selesai' });
      }
      setNotice('Status catatan BK telah diperbarui menjadi selesai.');
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      if (submoduleSlug === 'penanganan-kasus') {
        if (editingCase) {
          await bkApi.updateCase(editingCase.id, {
            category: caseDomain,
            status: (['aktif', 'dipantau', 'selesai'].includes(formStatus)
              ? formStatus
              : 'aktif') as 'aktif' | 'dipantau' | 'selesai',
            ...(secondaryText.trim() ? { summary: secondaryText.trim() } : {}),
          });
          setNotice('Kasus konseling berhasil diperbarui.');
        } else {
          await bkApi.createCase({
            student_id: studentId,
            category: caseDomain,
            status: (['aktif', 'dipantau', 'selesai'].includes(formStatus)
              ? formStatus
              : 'aktif') as 'aktif' | 'dipantau' | 'selesai',
            summary: secondaryText.trim(),
          });
          setNotice('Kasus konseling baru berhasil dicatat secara terenkripsi.');
        }
      } else if (submoduleSlug === 'konseling-individu-kelompok') {
        if (!primaryText.trim()) {
          setSaving(false);
          return;
        }
        const payload = {
          student_id: studentId || null,
          session_type: (variantValue === 'kelompok' ? 'kelompok' : 'individu') as 'individu' | 'kelompok',
          topic: primaryText.trim(),
          session_notes: secondaryText.trim() || undefined,
          session_date: dateValue,
          counselor_name: extraText.trim() || undefined,
          status: (formStatus === 'terjadwal' ? 'terjadwal' : 'selesai') as 'terjadwal' | 'selesai',
        };
        if (editingSession) {
          await bkApi.updateSession(editingSession.id, payload);
          setNotice('Sesi konseling berhasil diperbarui.');
        } else {
          await bkApi.createSession(payload);
          setNotice('Sesi konseling berhasil dicatat secara terenkripsi.');
        }
      } else if (submoduleSlug === 'evaluasi-tindak-lanjut') {
        if (!primaryText.trim()) {
          setSaving(false);
          return;
        }
        const payload = {
          student_id: studentId || null,
          evaluation_topic: primaryText.trim(),
          progress_summary: secondaryText.trim() || undefined,
          recommendation: extraText.trim() || undefined,
          follow_up_date: dateValue,
          status: (formStatus === 'selesai' ? 'selesai' : 'dipantau') as 'dipantau' | 'selesai',
        };
        if (editingFollowUp) {
          await bkApi.updateFollowUp(editingFollowUp.id, payload);
          setNotice('Evaluasi & tindak lanjut berhasil diperbarui.');
        } else {
          await bkApi.createFollowUp(payload);
          setNotice('Evaluasi & tindak lanjut berhasil disimpan.');
        }
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        if (!primaryText.trim()) {
          setSaving(false);
          return;
        }
        const channel = (['tatap_muka', 'telepon', 'whatsapp', 'home_visit'].includes(variantValue)
          ? variantValue
          : 'tatap_muka') as 'tatap_muka' | 'telepon' | 'whatsapp' | 'home_visit';
        const payload = {
          student_id: studentId || null,
          parent_name: primaryText.trim(),
          contact_channel: channel,
          meeting_date: dateValue,
          summary: secondaryText.trim() || undefined,
          status: (formStatus === 'terjadwal' ? 'terjadwal' : 'selesai') as 'terjadwal' | 'selesai',
        };
        if (editingContact) {
          await bkApi.updateParentContact(editingContact.id, payload);
          setNotice('Catatan komunikasi orang tua berhasil diperbarui.');
        } else {
          await bkApi.createParentContact(payload);
          setNotice('Catatan komunikasi orang tua berhasil disimpan.');
        }
      }

      resetFormState();
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      if (deleteTarget.kind === 'case') {
        await bkApi.deleteCase(deleteTarget.id);
      } else if (deleteTarget.kind === 'session') {
        await bkApi.deleteSession(deleteTarget.id);
      } else if (deleteTarget.kind === 'follow_up') {
        await bkApi.deleteFollowUp(deleteTarget.id);
      } else {
        await bkApi.deleteParentContact(deleteTarget.id);
      }
      setNotice(`Catatan "${deleteTarget.label}" berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
              <Lock className="mr-1 h-3 w-3" /> Rahasia &amp; Terenkripsi
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <PermissionGate permission={BK_WRITE_PERMISSION}>
          <Button
            onClick={() => {
              if (showForm && (editingCase || editingSession || editingFollowUp || editingContact)) {
                resetFormState();
                setShowForm(false);
                return;
              }
              resetFormState();
              setShowForm((v) => !v);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            {submoduleSlug === 'penanganan-kasus'
              ? showForm
                ? 'Tutup Form'
                : 'Catat Kasus BK'
              : showForm
                ? 'Tutup Form'
                : 'Tambah Catatan BK'}
          </Button>
        </PermissionGate>
      </div>

      {/* POP BK Summary Strip */}
      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Kasus Aktif / POP BK</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.cases_active}</div>
              <p className="mt-1 text-[11px] text-slate-500">
                Pribadi: {summary.cases_by_domain?.Pribadi ?? 0} · Sosial: {summary.cases_by_domain?.Sosial ?? 0} ·
                Belajar: {summary.cases_by_domain?.Belajar ?? 0} · Karir: {summary.cases_by_domain?.Karir ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Layanan Konseling</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.sessions_total}</div>
              <p className="mt-1 text-[11px] text-slate-500">
                Individu: {summary.sessions_individu} · Kelompok: {summary.sessions_kelompok}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Komunikasi Ortu &amp; Home Visit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.parent_contacts_total}</div>
              <p className="mt-1 text-[11px] text-slate-500">
                Home Visit: {summary.home_visits_total} · Evaluasi Dipantau: {summary.follow_ups_monitoring}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Early Warning &amp; Antrean</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-amber-600">{summary.open_early_warnings}</div>
              <p className="mt-1 text-[11px] text-slate-500">
                Pengajuan Siswa: {summary.pending_counseling_requests} · Referal: {summary.pending_referrals}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, NIS, topik layanan, atau wali..."
                className="pl-8 text-xs"
              />
            </div>

            {submoduleSlug === 'penanganan-kasus' && (
              <>
                <select
                  aria-label="Filter Bidang POP BK"
                  value={filterA}
                  onChange={(e) => setFilterA(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Bidang POP BK</option>
                  {POP_BK_DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter Status Kasus"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="aktif">Aktif</option>
                  <option value="dipantau">Dipantau</option>
                  <option value="selesai">Selesai</option>
                </select>
              </>
            )}

            {submoduleSlug === 'konseling-individu-kelompok' && (
              <>
                <select
                  aria-label="Filter Jenis Konseling"
                  value={filterA}
                  onChange={(e) => setFilterA(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Jenis Layanan</option>
                  <option value="individu">Individu</option>
                  <option value="kelompok">Kelompok</option>
                </select>
                <select
                  aria-label="Filter Status Sesi"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="terjadwal">Terjadwal</option>
                  <option value="selesai">Selesai</option>
                </select>
              </>
            )}

            {submoduleSlug === 'evaluasi-tindak-lanjut' && (
              <select
                aria-label="Filter Status Evaluasi"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="">Semua Status</option>
                <option value="dipantau">Dipantau</option>
                <option value="selesai">Selesai</option>
              </select>
            )}

            {submoduleSlug === 'komunikasi-orang-tua' && (
              <>
                <select
                  aria-label="Filter Media Pertemuan"
                  value={filterA}
                  onChange={(e) => setFilterA(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Media</option>
                  <option value="tatap_muka">Tatap Muka</option>
                  <option value="home_visit">Home Visit</option>
                  <option value="whatsapp">WhatsApp Resmi</option>
                  <option value="telepon">Telepon</option>
                </select>
                <select
                  aria-label="Filter Status Pertemuan"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="terjadwal">Terjadwal</option>
                  <option value="selesai">Selesai</option>
                </select>
              </>
            )}

            {(searchQuery || filterA || statusFilter) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-xs"
                onClick={() => {
                  setSearchQuery('');
                  setFilterA('');
                  setStatusFilter('');
                }}
              >
                Reset Filter
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Form Input Terenkripsi */}
      {showForm && (
        <PermissionGate permission={BK_WRITE_PERMISSION}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingCase || editingSession || editingFollowUp || editingContact
                  ? `Edit Data ${meta.title}`
                  : `Input Data ${meta.title}`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'penanganan-kasus'
                      ? 'Siswa Terkait (Wajib)'
                      : 'Siswa Terkait (Opsional)'}
                  </label>
                  <select
                    aria-label="Siswa Terkait"
                    required={submoduleSlug === 'penanganan-kasus' && !editingCase}
                    disabled={Boolean(editingCase)}
                    value={studentId}
                    onChange={(e) => handleSelectStudent(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">
                      {submoduleSlug === 'penanganan-kasus' ? '-- Pilih Siswa --' : '-- Umum / Kelompok --'}
                    </option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} — {s.full_name}
                        {s.class_name ? ` (${s.class_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {submoduleSlug === 'penanganan-kasus' ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Bidang Layanan POP BK
                    </label>
                    <select
                      aria-label="Bidang Layanan POP BK"
                      value={caseDomain}
                      onChange={(e) =>
                        setCaseDomain(e.target.value as 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir')
                      }
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      {POP_BK_DOMAINS.map((d) => (
                        <option key={d} value={d}>
                          Bidang {d}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal</label>
                    <Input
                      type="date"
                      value={dateValue}
                      onChange={(e) => setDateValue(e.target.value)}
                      required
                    />
                  </div>
                )}

                {submoduleSlug !== 'penanganan-kasus' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'komunikasi-orang-tua'
                        ? 'Nama Orang Tua / Wali'
                        : submoduleSlug === 'evaluasi-tindak-lanjut'
                          ? 'Topik Evaluasi'
                          : 'Topik Konseling'}
                    </label>
                    <Input
                      value={primaryText}
                      onChange={(e) => setPrimaryText(e.target.value)}
                      placeholder="Masukkan judul/topik utama..."
                      required
                    />
                  </div>
                )}

                {submoduleSlug === 'konseling-individu-kelompok' || submoduleSlug === 'komunikasi-orang-tua' ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'komunikasi-orang-tua' ? 'Kanal Komunikasi / Pertemuan' : 'Jenis Layanan'}
                    </label>
                    <select
                      aria-label="Jenis Layanan atau Kanal"
                      value={variantValue}
                      onChange={(e) => setVariantValue(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      {submoduleSlug === 'komunikasi-orang-tua' ? (
                        <>
                          <option value="tatap_muka">Tatap Muka</option>
                          <option value="home_visit">Home Visit (Kunjungan Rumah)</option>
                          <option value="whatsapp">WhatsApp Resmi</option>
                          <option value="telepon">Telepon</option>
                        </>
                      ) : (
                        <>
                          <option value="individu">Konseling Individu</option>
                          <option value="kelompok">Konseling Kelompok</option>
                        </>
                      )}
                    </select>
                  </div>
                ) : submoduleSlug === 'evaluasi-tindak-lanjut' ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Rekomendasi Tindak Lanjut
                    </label>
                    <Input
                      value={extraText}
                      onChange={(e) => setExtraText(e.target.value)}
                      placeholder="Contoh: Koordinasi dengan wali kelas"
                    />
                  </div>
                ) : null}

                {submoduleSlug === 'konseling-individu-kelompok' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Konselor / Guru BK
                    </label>
                    <Input
                      value={extraText}
                      onChange={(e) => setExtraText(e.target.value)}
                      placeholder="Otomatis mengikuti akun login jika dikosongkan"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                  <select
                    aria-label="Status Catatan BK"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    {submoduleSlug === 'penanganan-kasus' ? (
                      <>
                        <option value="aktif">Aktif</option>
                        <option value="dipantau">Dipantau</option>
                        <option value="selesai">Selesai</option>
                      </>
                    ) : submoduleSlug === 'evaluasi-tindak-lanjut' ? (
                      <>
                        <option value="dipantau">Dipantau</option>
                        <option value="selesai">Selesai</option>
                      </>
                    ) : (
                      <>
                        <option value="selesai">Selesai</option>
                        <option value="terjadwal">Terjadwal</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Catatan Rahasia (Terenkripsi at-rest di Database)
                  </label>
                  <textarea
                    required={submoduleSlug === 'penanganan-kasus' && !editingCase}
                    value={secondaryText}
                    onChange={(e) => setSecondaryText(e.target.value)}
                    rows={3}
                    className="w-full rounded-md border border-slate-200 p-3 text-sm"
                    placeholder="Catatan asesmen, kronologi, perkembangan, atau ringkasan pertemuan..."
                  />
                </div>

                <div className="md:col-span-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      resetFormState();
                      setShowForm(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? 'Menyimpan...'
                      : editingCase || editingSession || editingFollowUp || editingContact
                        ? 'Simpan Perubahan'
                        : 'Simpan Terenkripsi'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {/* List Data Terenkripsi */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rekap Data {meta.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data terenkripsi...</p>
          ) : submoduleSlug === 'konseling-individu-kelompok' ? (
            sessions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan sesi konseling.</p>
            ) : (
              <div className="space-y-3">
                {sessions.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.topic}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.session_type}</Badge>
                        <Badge variant={item.status === 'selesai' ? 'success' : 'warning'}>
                          {item.status}
                        </Badge>
                        <Badge variant="outline">{item.session_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : 'Kelompok / Umum'} ·
                      Konselor: {item.counselor_name || '-'}
                    </p>
                    {item.session_notes_enc && (
                      <p
                        className={`mt-2 rounded p-2.5 text-sm ${
                          item.is_redacted
                            ? 'bg-amber-50 text-amber-800 italic'
                            : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        {item.session_notes_enc}
                      </p>
                    )}
                    <PermissionGate permission={BK_WRITE_PERMISSION}>
                      <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                        {item.status !== 'selesai' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => void handleQuickComplete('session', item.id)}
                          >
                            Tandai Selesai
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit sesi ${item.topic}`}
                          className="h-7 px-2"
                          onClick={() => handleStartEditSession(item)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Hapus sesi ${item.topic}`}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                          onClick={() =>
                            setDeleteTarget({ kind: 'session', id: item.id, label: item.topic })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </PermissionGate>
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'evaluasi-tindak-lanjut' ? (
            followUps.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Belum ada catatan evaluasi &amp; tindak lanjut.
              </p>
            ) : (
              <div className="space-y-3">
                {followUps.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.evaluation_topic}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={item.status === 'selesai' ? 'success' : 'warning'}>
                          {item.status}
                        </Badge>
                        <Badge variant="outline">{item.follow_up_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : 'Umum'} ·
                      Rekomendasi: {item.recommendation || '-'}
                    </p>
                    {item.progress_summary_enc && (
                      <p
                        className={`mt-2 rounded p-2.5 text-sm ${
                          item.is_redacted
                            ? 'bg-amber-50 text-amber-800 italic'
                            : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        {item.progress_summary_enc}
                      </p>
                    )}
                    <PermissionGate permission={BK_WRITE_PERMISSION}>
                      <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                        {item.status !== 'selesai' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => void handleQuickComplete('follow_up', item.id)}
                          >
                            Tandai Selesai
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit evaluasi ${item.evaluation_topic}`}
                          className="h-7 px-2"
                          onClick={() => handleStartEditFollowUp(item)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Hapus evaluasi ${item.evaluation_topic}`}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'follow_up',
                              id: item.id,
                              label: item.evaluation_topic,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </PermissionGate>
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'komunikasi-orang-tua' ? (
            parentContacts.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Belum ada catatan komunikasi orang tua.
              </p>
            ) : (
              <div className="space-y-3">
                {parentContacts.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.parent_name}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.contact_channel}</Badge>
                        <Badge variant={item.status === 'selesai' ? 'success' : 'warning'}>
                          {item.status}
                        </Badge>
                        <Badge variant="outline">{item.meeting_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : '-'}
                    </p>
                    {item.summary_enc && (
                      <p
                        className={`mt-2 rounded p-2.5 text-sm ${
                          item.is_redacted
                            ? 'bg-amber-50 text-amber-800 italic'
                            : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        {item.summary_enc}
                      </p>
                    )}
                    <PermissionGate permission={BK_WRITE_PERMISSION}>
                      <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                        {item.status !== 'selesai' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => void handleQuickComplete('parent_contact', item.id)}
                          >
                            Tandai Selesai
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit kontak ${item.parent_name}`}
                          className="h-7 px-2"
                          onClick={() => handleStartEditContact(item)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Hapus kontak ${item.parent_name}`}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'parent_contact',
                              id: item.id,
                              label: item.parent_name,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </PermissionGate>
                  </div>
                ))}
              </div>
            )
          ) : cases.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada kasus konseling aktif.</p>
          ) : (
            <div className="space-y-3">
              {cases.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">
                      {item.student
                        ? `${item.student.nis} — ${item.student.full_name}${
                            item.student.active_classes?.[0]?.name
                              ? ` (${item.student.active_classes[0].name})`
                              : ''
                          }`
                        : 'Siswa Tidak Tertaut'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{item.category}</Badge>
                      <Badge variant={item.status === 'selesai' ? 'success' : 'warning'}>
                        {item.status}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Konselor: {item.counselor?.username || '-'}
                  </p>
                  {item.summary_enc && (
                    <p
                      className={`mt-2 rounded p-2.5 text-sm ${
                        item.is_redacted
                          ? 'bg-amber-50 text-amber-800 italic'
                          : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      {item.summary_enc}
                    </p>
                  )}
                  <PermissionGate permission={BK_WRITE_PERMISSION}>
                    <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                      {item.status !== 'selesai' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px]"
                          onClick={() => void handleQuickComplete('case', item.id)}
                        >
                          Tandai Selesai
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit kasus ${item.student?.full_name ?? item.id}`}
                        className="h-7 px-2"
                        onClick={() => handleStartEditCase(item)}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Hapus kasus ${item.student?.full_name ?? item.id}`}
                        className="h-7 px-2 text-rose-600 hover:text-rose-700"
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'case',
                            id: item.id,
                            label: item.student?.full_name ?? item.category,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </PermissionGate>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Konfirmasi Hapus Catatan BK"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus catatan "${deleteTarget.label}"? Penghapusan ini akan direkam ke audit log.`
            : ''
        }
        affectedItemName={deleteTarget?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
