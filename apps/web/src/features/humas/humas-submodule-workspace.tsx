'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  humasApi,
  HumasActivityDocItem,
  HumasParentBroadcastItem,
  HumasPartnershipItem,
  HumasSocialPostItem,
  HumasSummary,
} from '@/features/humas/humas-api';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Edit2,
  ExternalLink,
  Megaphone,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';

const HUMAS_WRITE_PERMISSION = ['cms.site.manage', 'cms.post.manage'];

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'media-sosial': {
    title: 'Manajemen Media Sosial',
    description:
      'Perencanaan jadwal publikasi konten resmi sekolah di Instagram, YouTube, TikTok, Facebook, dan Website.',
  },
  'dokumentasi-kegiatan': {
    title: 'Informasi & Dokumentasi Kegiatan',
    description: 'Arsip dokumentasi liputan, galeri kegiatan sekolah, dan publikasi dokumentasi resmi.',
  },
  'komunikasi-orang-tua': {
    title: 'Komunikasi Orang Tua',
    description:
      'Pengelolaan siaran informasi resmi ke Portal Wali Murid, WhatsApp, dan surat edaran sekolah.',
  },
  'mitra-industri': {
    title: 'Mitra & Kerja Sama Industri',
    description:
      'Database kemitraan eksternal, pelacak masa berlaku MoU (pengingat <= 60 hari), dan narahubung mitra.',
  },
};

function isSafeHref(url?: string | null): boolean {
  if (!url) return false;
  return /^(https?:\/\/|\/)/i.test(url.trim());
}

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Humas.';
  }
  return 'Gagal memuat data Humas.';
}

type DeleteTarget =
  | { kind: 'social'; id: string; label: string }
  | { kind: 'doc'; id: string; label: string }
  | { kind: 'broadcast'; id: string; label: string }
  | { kind: 'partner'; id: string; label: string };

export function HumasSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['media-sosial'];

  const [summary, setSummary] = useState<HumasSummary | null>(null);
  const [socialPosts, setSocialPosts] = useState<HumasSocialPostItem[]>([]);
  const [activityDocs, setActivityDocs] = useState<HumasActivityDocItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<HumasParentBroadcastItem[]>([]);
  const [partnerships, setPartnerships] = useState<HumasPartnershipItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [variantFilter, setVariantFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Edit / Delete tracking
  const [editingSocial, setEditingSocial] = useState<HumasSocialPostItem | null>(null);
  const [editingDoc, setEditingDoc] = useState<HumasActivityDocItem | null>(null);
  const [editingBroadcast, setEditingBroadcast] = useState<HumasParentBroadcastItem | null>(null);
  const [editingPartner, setEditingPartner] = useState<HumasPartnershipItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form fields
  const [titleField, setTitleField] = useState('');
  const [variantField, setVariantField] = useState('instagram');
  const [extraField, setExtraField] = useState('');
  const [urlOrContactField, setUrlOrContactField] = useState('');
  const [phoneField, setPhoneField] = useState('');
  const [emailField, setEmailField] = useState('');
  const [dateField, setDateField] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDateField, setEndDateField] = useState(
    () => new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
  );
  const [formStatus, setFormStatus] = useState('terjadwal');
  const [bodyField, setBodyField] = useState('');

  const resetFormState = useCallback(() => {
    setTitleField('');
    setExtraField('');
    setUrlOrContactField('');
    setPhoneField('');
    setEmailField('');
    const today = new Date().toISOString().slice(0, 10);
    setDateField(today);
    setEndDateField(new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10));
    setBodyField('');

    if (submoduleSlug === 'komunikasi-orang-tua') {
      setVariantField('portal_wali');
      setFormStatus('terkirim');
    } else if (submoduleSlug === 'mitra-industri') {
      setVariantField('industri');
      setFormStatus('active');
    } else if (submoduleSlug === 'dokumentasi-kegiatan') {
      setVariantField('kegiatan_sekolah');
      setFormStatus('dipublikasikan');
    } else {
      setVariantField('instagram');
      setFormStatus('terjadwal');
    }

    setEditingSocial(null);
    setEditingDoc(null);
    setEditingBroadcast(null);
    setEditingPartner(null);
  }, [submoduleSlug]);

  useEffect(() => {
    setShowForm(false);
    setError(null);
    setNotice(null);
    setSearchQuery('');
    setVariantFilter('');
    setStatusFilter('');
    resetFormState();
  }, [submoduleSlug, resetFormState]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const search = searchQuery.trim() || undefined;
      const summaryData = await humasApi.getSummary();
      setSummary(summaryData);

      if (submoduleSlug === 'dokumentasi-kegiatan') {
        setActivityDocs(
          await humasApi.listActivityDocs({
            search,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        setBroadcasts(
          await humasApi.listParentBroadcasts({
            search,
            channel: variantFilter || undefined,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'mitra-industri') {
        setPartnerships(
          await humasApi.listPartnerships({
            search,
            status: statusFilter === 'expiring_soon' ? undefined : statusFilter || undefined,
            expiring_soon: statusFilter === 'expiring_soon',
          })
        );
      } else {
        setSocialPosts(
          await humasApi.listSocialPosts({
            search,
            platform: variantFilter || undefined,
            status: statusFilter || undefined,
          })
        );
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, searchQuery, variantFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleStartEditSocial(item: HumasSocialPostItem) {
    setEditingSocial(item);
    setShowForm(true);
    setTitleField(item.title);
    setVariantField(item.platform);
    setUrlOrContactField(item.post_url ?? '');
    setDateField(item.scheduled_date.slice(0, 10));
    setFormStatus(item.status);
    setBodyField(item.caption ?? '');
  }

  function handleStartEditDoc(item: HumasActivityDocItem) {
    setEditingDoc(item);
    setShowForm(true);
    setTitleField(item.activity_name);
    setVariantField(item.category);
    setExtraField(item.location ?? '');
    setUrlOrContactField(item.media_url ?? '');
    setDateField(item.activity_date.slice(0, 10));
    setFormStatus(item.status);
    setBodyField(item.summary ?? '');
  }

  function handleStartEditBroadcast(item: HumasParentBroadcastItem) {
    setEditingBroadcast(item);
    setShowForm(true);
    setTitleField(item.title);
    setVariantField(item.channel);
    setExtraField(item.target_audience);
    setDateField(item.sent_date.slice(0, 10));
    setFormStatus(item.status);
    setBodyField(item.message_body);
  }

  function handleStartEditPartner(item: HumasPartnershipItem) {
    setEditingPartner(item);
    setShowForm(true);
    setTitleField(item.partner_name);
    setVariantField(item.partner_type);
    setExtraField(item.mou_number ?? '');
    setUrlOrContactField(item.contact_person ?? '');
    setPhoneField(item.phone ?? '');
    setEmailField(item.email ?? '');
    setDateField((item.valid_from ?? new Date().toISOString().slice(0, 10)).slice(0, 10));
    setEndDateField((item.valid_until ?? new Date().toISOString().slice(0, 10)).slice(0, 10));
    setFormStatus(item.status);
    setBodyField(item.scope ?? '');
  }

  async function handlePublishSocial(item: HumasSocialPostItem) {
    setError(null);
    setNotice(null);
    try {
      await humasApi.updateSocialPost(item.id, { status: 'dipublikasikan' });
      setNotice(`Konten "${item.title}" ditandai sudah dipublikasikan.`);
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  }

  async function handleSendDraftBroadcast(item: HumasParentBroadcastItem) {
    setError(null);
    setNotice(null);
    try {
      const updated = await humasApi.updateParentBroadcast(item.id, { status: 'terkirim' });
      setNotice(
        updated.dispatched_recipients_count
          ? `Siaran "${item.title}" dikirim ke ${updated.dispatched_recipients_count} akun wali murid.`
          : `Siaran "${item.title}" berhasil ditandai terkirim.`
      );
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!titleField.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      if (submoduleSlug === 'dokumentasi-kegiatan') {
        const payload = {
          activity_name: titleField.trim(),
          category: variantField || 'kegiatan_sekolah',
          activity_date: dateField,
          location: extraField.trim() || undefined,
          media_url: urlOrContactField.trim() || undefined,
          summary: bodyField.trim() || undefined,
          status: (formStatus === 'arsip' ? 'arsip' : 'dipublikasikan') as 'arsip' | 'dipublikasikan',
        };
        if (editingDoc) {
          await humasApi.updateActivityDoc(editingDoc.id, payload);
          setNotice('Dokumentasi kegiatan berhasil diperbarui.');
        } else {
          await humasApi.createActivityDoc(payload);
          setNotice('Dokumentasi kegiatan berhasil disimpan.');
        }
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        const channel = (['portal_wali', 'whatsapp', 'surat_edaran'].includes(variantField)
          ? variantField
          : 'portal_wali') as 'portal_wali' | 'whatsapp' | 'surat_edaran';
        const payload = {
          title: titleField.trim(),
          channel,
          target_audience: extraField.trim() || 'Semua Orang Tua',
          sent_date: dateField,
          message_body: bodyField.trim() || titleField.trim(),
          status: (formStatus === 'draf' ? 'draf' : 'terkirim') as 'draf' | 'terkirim',
        };
        if (editingBroadcast) {
          await humasApi.updateParentBroadcast(editingBroadcast.id, payload);
          setNotice('Siaran orang tua berhasil diperbarui.');
        } else {
          const created = await humasApi.createParentBroadcast(payload);
          setNotice(
            created.dispatched_recipients_count
              ? `Siaran berhasil dikirim ke ${created.dispatched_recipients_count} portal wali murid.`
              : 'Siaran komunikasi orang tua berhasil disimpan.'
          );
        }
      } else if (submoduleSlug === 'mitra-industri') {
        if (endDateField < dateField) {
          setError('Tanggal berakhir MoU tidak boleh lebih awal dari tanggal mulai.');
          setSaving(false);
          return;
        }
        const payload = {
          partner_name: titleField.trim(),
          partner_type: variantField || 'industri',
          mou_number: extraField.trim() || undefined,
          contact_person: urlOrContactField.trim() || undefined,
          phone: phoneField.trim() || undefined,
          email: emailField.trim() || undefined,
          valid_from: dateField,
          valid_until: endDateField,
          status: (['active', 'expired', 'terminated'].includes(formStatus)
            ? formStatus
            : 'active') as 'active' | 'expired' | 'terminated',
          scope: bodyField.trim() || undefined,
        };
        if (editingPartner) {
          await humasApi.updatePartnership(editingPartner.id, payload);
          setNotice('Data mitra & MoU berhasil diperbarui.');
        } else {
          await humasApi.createPartnership(payload);
          setNotice('Data mitra & MoU berhasil disimpan.');
        }
      } else {
        const platform = (['instagram', 'youtube', 'tiktok', 'facebook', 'website'].includes(variantField)
          ? variantField
          : 'instagram') as 'instagram' | 'youtube' | 'tiktok' | 'facebook' | 'website';
        const payload = {
          platform,
          title: titleField.trim(),
          post_url: urlOrContactField.trim() || undefined,
          scheduled_date: dateField,
          caption: bodyField.trim() || undefined,
          status: (['draf', 'terjadwal', 'dipublikasikan'].includes(formStatus)
            ? formStatus
            : 'terjadwal') as 'draf' | 'terjadwal' | 'dipublikasikan',
        };
        if (editingSocial) {
          await humasApi.updateSocialPost(editingSocial.id, payload);
          setNotice('Konten media sosial berhasil diperbarui.');
        } else {
          await humasApi.createSocialPost(payload);
          setNotice('Konten media sosial berhasil dijadwalkan.');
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
      if (deleteTarget.kind === 'social') {
        await humasApi.deleteSocialPost(deleteTarget.id);
      } else if (deleteTarget.kind === 'doc') {
        await humasApi.deleteActivityDoc(deleteTarget.id);
      } else if (deleteTarget.kind === 'broadcast') {
        await humasApi.deleteParentBroadcast(deleteTarget.id);
      } else {
        await humasApi.deletePartnership(deleteTarget.id);
      }
      setNotice(`Data "${deleteTarget.label}" berhasil dihapus.`);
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
            <Badge variant="info">
              <Megaphone className="mr-1 h-3 w-3" /> Humas &amp; Publikasi
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
          <Button
            onClick={() => {
              if (showForm && (editingSocial || editingDoc || editingBroadcast || editingPartner)) {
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
            {showForm ? 'Tutup Form' : 'Tambah Data Humas'}
          </Button>
        </PermissionGate>
      </div>

      {/* KPI Ringkasan Humas & Tracker MoU */}
      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Konten Media Sosial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.social_posts_total}</div>
              <p className="mt-1 text-[11px] text-slate-500">
                Tayang: {summary.social_posts_published} · Terjadwal: {summary.social_posts_scheduled}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Dokumentasi Kegiatan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.activity_docs_total}</div>
              <p className="mt-1 text-[11px] text-slate-500">Arsip &amp; liputan resmi sekolah</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Siaran Orang Tua</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-emerald-600">{summary.broadcasts_sent}</div>
              <p className="mt-1 text-[11px] text-slate-500">Pengumuman terkirim ke wali murid</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1.5">
              <CardTitle className="text-xs text-slate-500">Mitra Aktif &amp; Masa MoU</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{summary.partnerships_active}</div>
              <p className="mt-1 text-[11px] text-amber-700 font-medium">
                Segera habis (≤60 hari): {summary.partnerships_expiring_soon} · Kedaluwarsa:{' '}
                {summary.partnerships_expired}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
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
                placeholder="Cari judul konten, kegiatan, siaran, nama mitra, atau no. MoU..."
                className="pl-8 text-xs"
              />
            </div>

            {submoduleSlug === 'media-sosial' && (
              <>
                <select
                  aria-label="Filter Platform"
                  value={variantFilter}
                  onChange={(e) => setVariantFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Platform</option>
                  <option value="instagram">Instagram</option>
                  <option value="youtube">YouTube</option>
                  <option value="tiktok">TikTok</option>
                  <option value="facebook">Facebook</option>
                  <option value="website">Website Resmi</option>
                </select>
                <select
                  aria-label="Filter Status Konten"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="draf">Draf</option>
                  <option value="terjadwal">Terjadwal</option>
                  <option value="dipublikasikan">Dipublikasikan</option>
                </select>
              </>
            )}

            {submoduleSlug === 'dokumentasi-kegiatan' && (
              <select
                aria-label="Filter Status Dokumentasi"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="">Semua Status</option>
                <option value="dipublikasikan">Dipublikasikan</option>
                <option value="arsip">Arsip</option>
              </select>
            )}

            {submoduleSlug === 'komunikasi-orang-tua' && (
              <>
                <select
                  aria-label="Filter Kanal Siaran"
                  value={variantFilter}
                  onChange={(e) => setVariantFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Kanal</option>
                  <option value="portal_wali">Portal Wali Murid</option>
                  <option value="whatsapp">WhatsApp Resmi</option>
                  <option value="surat_edaran">Surat Edaran</option>
                </select>
                <select
                  aria-label="Filter Status Siaran"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="terkirim">Terkirim</option>
                  <option value="draf">Draf</option>
                </select>
              </>
            )}

            {submoduleSlug === 'mitra-industri' && (
              <select
                aria-label="Filter Status MoU"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="">Semua Mitra</option>
                <option value="active">Aktif</option>
                <option value="expiring_soon">Segera Habis (≤60 hari)</option>
                <option value="expired">Kedaluwarsa</option>
                <option value="terminated">Dihentikan</option>
              </select>
            )}

            {(searchQuery || variantFilter || statusFilter) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-xs"
                onClick={() => {
                  setSearchQuery('');
                  setVariantFilter('');
                  setStatusFilter('');
                }}
              >
                Reset Filter
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {showForm && (
        <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingSocial || editingDoc || editingBroadcast || editingPartner
                  ? `Edit ${meta.title}`
                  : `Input ${meta.title}`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'mitra-industri'
                      ? 'Nama Mitra / Instansi'
                      : submoduleSlug === 'dokumentasi-kegiatan'
                        ? 'Nama Kegiatan'
                        : 'Judul'}
                  </label>
                  <Input
                    value={titleField}
                    onChange={(e) => setTitleField(e.target.value)}
                    placeholder="Masukkan nama atau judul..."
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'mitra-industri' ? 'Tanggal Mulai MoU' : 'Tanggal'}
                  </label>
                  <Input type="date" value={dateField} onChange={(e) => setDateField(e.target.value)} required />
                </div>

                {submoduleSlug === 'mitra-industri' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal Berakhir MoU</label>
                    <Input
                      type="date"
                      value={endDateField}
                      onChange={(e) => setEndDateField(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'komunikasi-orang-tua'
                      ? 'Kanal Siaran'
                      : submoduleSlug === 'mitra-industri'
                        ? 'Jenis Mitra'
                        : submoduleSlug === 'dokumentasi-kegiatan'
                          ? 'Kategori Kegiatan'
                          : 'Platform'}
                  </label>
                  {submoduleSlug === 'media-sosial' ? (
                    <select
                      aria-label="Platform Media Sosial"
                      value={variantField}
                      onChange={(e) => setVariantField(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="instagram">Instagram</option>
                      <option value="youtube">YouTube</option>
                      <option value="tiktok">TikTok</option>
                      <option value="facebook">Facebook</option>
                      <option value="website">Website Resmi</option>
                    </select>
                  ) : submoduleSlug === 'komunikasi-orang-tua' ? (
                    <select
                      aria-label="Kanal Siaran"
                      value={variantField}
                      onChange={(e) => setVariantField(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="portal_wali">Portal Wali Murid</option>
                      <option value="whatsapp">WhatsApp Resmi</option>
                      <option value="surat_edaran">Surat Edaran</option>
                    </select>
                  ) : (
                    <Input
                      value={variantField}
                      onChange={(e) => setVariantField(e.target.value)}
                      placeholder="Kategori / jenis"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'mitra-industri'
                      ? 'Nomor MoU'
                      : submoduleSlug === 'komunikasi-orang-tua'
                        ? 'Target Penerima'
                        : submoduleSlug === 'dokumentasi-kegiatan'
                          ? 'Lokasi Kegiatan'
                          : 'Tautan Konten (URL https://...)'}
                  </label>
                  <Input
                    value={submoduleSlug === 'media-sosial' ? urlOrContactField : extraField}
                    onChange={(e) =>
                      submoduleSlug === 'media-sosial'
                        ? setUrlOrContactField(e.target.value)
                        : setExtraField(e.target.value)
                    }
                    placeholder={
                      submoduleSlug === 'media-sosial'
                        ? 'https://instagram.com/...'
                        : submoduleSlug === 'komunikasi-orang-tua'
                          ? 'Semua Orang Tua / Kelas IX'
                          : 'Opsional'
                    }
                  />
                </div>

                {(submoduleSlug === 'dokumentasi-kegiatan' || submoduleSlug === 'mitra-industri') && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'mitra-industri'
                        ? 'Narahubung (Contact Person)'
                        : 'Tautan Dokumentasi / Galeri'}
                    </label>
                    <Input
                      value={urlOrContactField}
                      onChange={(e) => setUrlOrContactField(e.target.value)}
                      placeholder={submoduleSlug === 'mitra-industri' ? 'Nama PIC mitra' : 'https://...'}
                    />
                  </div>
                )}

                {submoduleSlug === 'mitra-industri' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">No. Telepon Mitra</label>
                      <Input value={phoneField} onChange={(e) => setPhoneField(e.target.value)} placeholder="08..." />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Email Mitra</label>
                      <Input
                        type="email"
                        value={emailField}
                        onChange={(e) => setEmailField(e.target.value)}
                        placeholder="kontak@mitra.id"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                  <select
                    aria-label="Status Data Humas"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    {submoduleSlug === 'dokumentasi-kegiatan' ? (
                      <>
                        <option value="dipublikasikan">Dipublikasikan</option>
                        <option value="arsip">Arsip</option>
                      </>
                    ) : submoduleSlug === 'komunikasi-orang-tua' ? (
                      <>
                        <option value="terkirim">Kirim Sekarang</option>
                        <option value="draf">Simpan sebagai Draf</option>
                      </>
                    ) : submoduleSlug === 'mitra-industri' ? (
                      <>
                        <option value="active">Aktif</option>
                        <option value="expired">Kedaluwarsa</option>
                        <option value="terminated">Dihentikan</option>
                      </>
                    ) : (
                      <>
                        <option value="terjadwal">Terjadwal</option>
                        <option value="draf">Draf</option>
                        <option value="dipublikasikan">Dipublikasikan</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'komunikasi-orang-tua'
                      ? 'Isi Pesan / Edaran'
                      : submoduleSlug === 'mitra-industri'
                        ? 'Ruang Lingkup Kerja Sama'
                        : 'Ringkasan / Caption'}
                  </label>
                  <textarea
                    value={bodyField}
                    onChange={(e) => setBodyField(e.target.value)}
                    rows={3}
                    className="w-full rounded-md border border-slate-200 p-3 text-sm"
                    placeholder="Tuliskan detail informasi..."
                    required={submoduleSlug === 'komunikasi-orang-tua'}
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
                      : editingSocial || editingDoc || editingBroadcast || editingPartner
                        ? 'Simpan Perubahan'
                        : 'Simpan Data'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar {meta.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data Humas...</p>
          ) : submoduleSlug === 'dokumentasi-kegiatan' ? (
            activityDocs.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada dokumentasi kegiatan.</p>
            ) : (
              <div className="space-y-3">
                {activityDocs.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.activity_name}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.category}</Badge>
                        <Badge variant={item.status === 'dipublikasikan' ? 'success' : 'outline'}>
                          {item.status}
                        </Badge>
                        <Badge variant="outline">{item.activity_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">Lokasi: {item.location || '-'}</p>
                    {item.summary && <p className="mt-2 text-sm text-slate-700">{item.summary}</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div>
                        {isSafeHref(item.media_url) && (
                          <a
                            href={item.media_url!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Lihat Dokumentasi
                          </a>
                        )}
                      </div>
                      <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit dokumentasi ${item.activity_name}`}
                            className="h-7 px-2"
                            onClick={() => handleStartEditDoc(item)}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Hapus dokumentasi ${item.activity_name}`}
                            className="h-7 px-2 text-rose-600 hover:text-rose-700"
                            onClick={() =>
                              setDeleteTarget({ kind: 'doc', id: item.id, label: item.activity_name })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </PermissionGate>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'komunikasi-orang-tua' ? (
            broadcasts.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Belum ada siaran komunikasi orang tua.
              </p>
            ) : (
              <div className="space-y-3">
                {broadcasts.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.channel}</Badge>
                        <Badge variant={item.status === 'terkirim' ? 'success' : 'warning'}>
                          {item.status}
                        </Badge>
                        <Badge variant="outline">{item.sent_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">Target: {item.target_audience}</p>
                    <p className="mt-2 text-sm text-slate-700">{item.message_body}</p>
                    <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
                      <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                        {item.status === 'draf' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1"
                            onClick={() => void handleSendDraftBroadcast(item)}
                          >
                            <Send className="h-3 w-3" />
                            Kirim Siaran
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit siaran ${item.title}`}
                          className="h-7 px-2"
                          onClick={() => handleStartEditBroadcast(item)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Hapus siaran ${item.title}`}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                          onClick={() =>
                            setDeleteTarget({ kind: 'broadcast', id: item.id, label: item.title })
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
          ) : submoduleSlug === 'mitra-industri' ? (
            partnerships.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada data mitra kerja sama.</p>
            ) : (
              <div className="space-y-3">
                {partnerships.map((item) => {
                  const isExpiringSoon =
                    item.status === 'active' &&
                    typeof item.days_remaining === 'number' &&
                    item.days_remaining >= 0 &&
                    item.days_remaining <= 60;
                  return (
                    <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-slate-900">{item.partner_name}</div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="info">{item.partner_type}</Badge>
                          <Badge
                            variant={
                              item.is_expired || item.status === 'expired'
                                ? 'danger'
                                : isExpiringSoon
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {item.is_expired
                              ? 'Kedaluwarsa'
                              : isExpiringSoon
                                ? `Segera Berakhir (${item.days_remaining} hari)`
                                : item.status}
                          </Badge>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        No. MoU: {item.mou_number || '-'} · PIC: {item.contact_person || '-'}
                        {item.phone ? ` (${item.phone})` : ''}
                        {item.valid_from || item.valid_until
                          ? ` · Berlaku: ${item.valid_from?.slice(0, 10) ?? '-'} s/d ${
                              item.valid_until?.slice(0, 10) ?? '-'
                            }`
                          : ''}
                      </p>
                      {item.scope && <p className="mt-2 text-sm text-slate-700">{item.scope}</p>}
                      <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
                        <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit mitra ${item.partner_name}`}
                            className="h-7 px-2"
                            onClick={() => handleStartEditPartner(item)}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Hapus mitra ${item.partner_name}`}
                            className="h-7 px-2 text-rose-600 hover:text-rose-700"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'partner',
                                id: item.id,
                                label: item.partner_name,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </PermissionGate>
                    </div>
                  );
                })}
              </div>
            )
          ) : socialPosts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada jadwal konten media sosial.
            </p>
          ) : (
            <div className="space-y-3">
              {socialPosts.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{item.platform}</Badge>
                      <Badge variant={item.status === 'dipublikasikan' ? 'success' : 'warning'}>
                        {item.status}
                      </Badge>
                      <Badge variant="outline">{item.scheduled_date}</Badge>
                    </div>
                  </div>
                  {item.caption && <p className="mt-2 text-sm text-slate-700">{item.caption}</p>}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <div>
                      {isSafeHref(item.post_url) && (
                        <a
                          href={item.post_url!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Buka Tautan Konten
                        </a>
                      )}
                    </div>
                    <PermissionGate permission={HUMAS_WRITE_PERMISSION}>
                      <div className="inline-flex items-center gap-1">
                        {item.status !== 'dipublikasikan' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => void handlePublishSocial(item)}
                          >
                            Publikasikan
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit konten ${item.title}`}
                          className="h-7 px-2"
                          onClick={() => handleStartEditSocial(item)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Hapus konten ${item.title}`}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                          onClick={() =>
                            setDeleteTarget({ kind: 'social', id: item.id, label: item.title })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </PermissionGate>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Konfirmasi Hapus Data Humas"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data "${deleteTarget.label}"? Tindakan ini tercatat di audit log.`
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
