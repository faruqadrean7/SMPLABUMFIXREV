'use client';

import React, { useEffect, useState } from 'react';
import {
  humasApi,
  HumasActivityDocItem,
  HumasParentBroadcastItem,
  HumasPartnershipItem,
  HumasSocialPostItem,
} from '@/features/humas/humas-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Megaphone, Plus } from 'lucide-react';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'media-sosial': {
    title: 'Manajemen Media Sosial',
    description: 'Perencanaan jadwal publikasi konten resmi sekolah di Instagram, YouTube, TikTok, dan Website.',
  },
  'dokumentasi-kegiatan': {
    title: 'Informasi & Dokumentasi Kegiatan',
    description: 'Arsip dokumentasi liputan, galeri kegiatan sekolah, dan publikasi dokumentasi resmi.',
  },
  'komunikasi-orang-tua': {
    title: 'Komunikasi Orang Tua',
    description: 'Pengelolaan siaran informasi resmi, surat edaran, dan komunikasi massal kepada wali murid.',
  },
  'mitra-industri': {
    title: 'Mitra & Kerja Sama Industri',
    description: 'Database kemitraan eksternal, lembaga pendidikan, komunitas, dan MoU kerja sama sekolah.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Humas.';
  }
  return 'Gagal memuat data Humas.';
}

export function HumasSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['media-sosial'];

  const [socialPosts, setSocialPosts] = useState<HumasSocialPostItem[]>([]);
  const [activityDocs, setActivityDocs] = useState<HumasActivityDocItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<HumasParentBroadcastItem[]>([]);
  const [partnerships, setPartnerships] = useState<HumasPartnershipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [titleField, setTitleField] = useState('');
  const [variantField, setVariantField] = useState('instagram');
  const [extraField, setExtraField] = useState('');
  const [urlOrPhoneField, setUrlOrPhoneField] = useState('');
  const [dateField, setDateField] = useState(() => new Date().toISOString().slice(0, 10));
  const [bodyField, setBodyField] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (submoduleSlug === 'dokumentasi-kegiatan') {
        setActivityDocs(await humasApi.listActivityDocs());
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        setBroadcasts(await humasApi.listParentBroadcasts());
      } else if (submoduleSlug === 'mitra-industri') {
        setPartnerships(await humasApi.listPartnerships());
      } else {
        setSocialPosts(await humasApi.listSocialPosts());
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setShowForm(false);
    setTitleField('');
    setExtraField('');
    setUrlOrPhoneField('');
    setBodyField('');
    if (submoduleSlug === 'komunikasi-orang-tua') setVariantField('portal_wali');
    else if (submoduleSlug === 'mitra-industri') setVariantField('industri');
    else if (submoduleSlug === 'dokumentasi-kegiatan') setVariantField('kegiatan_sekolah');
    else setVariantField('instagram');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!titleField.trim()) return;
    setSaving(true);
    setError(null);

    try {
      if (submoduleSlug === 'dokumentasi-kegiatan') {
        await humasApi.createActivityDoc({
          activity_name: titleField.trim(),
          category: variantField || 'kegiatan_sekolah',
          activity_date: dateField,
          location: extraField.trim() || undefined,
          media_url: urlOrPhoneField.trim() || undefined,
          summary: bodyField.trim() || undefined,
        });
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        const channel = (['portal_wali', 'whatsapp', 'surat_edaran'].includes(variantField)
          ? variantField
          : 'portal_wali') as 'portal_wali' | 'whatsapp' | 'surat_edaran';
        await humasApi.createParentBroadcast({
          title: titleField.trim(),
          channel,
          target_audience: extraField.trim() || 'Semua Orang Tua',
          sent_date: dateField,
          message_body: bodyField.trim() || titleField.trim(),
        });
      } else if (submoduleSlug === 'mitra-industri') {
        await humasApi.createPartnership({
          partner_name: titleField.trim(),
          partner_type: variantField || 'industri',
          mou_number: extraField.trim() || undefined,
          contact_person: urlOrPhoneField.trim() || undefined,
          valid_from: dateField,
          scope: bodyField.trim() || undefined,
        });
      } else {
        const platform = (['instagram', 'youtube', 'tiktok', 'facebook', 'website'].includes(variantField)
          ? variantField
          : 'instagram') as 'instagram' | 'youtube' | 'tiktok' | 'facebook' | 'website';
        await humasApi.createSocialPost({
          platform,
          title: titleField.trim(),
          post_url: urlOrPhoneField.trim() || undefined,
          scheduled_date: dateField,
          caption: bodyField.trim() || undefined,
        });
      }

      setTitleField('');
      setExtraField('');
      setUrlOrPhoneField('');
      setBodyField('');
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
            <Badge variant="info">
              <Megaphone className="mr-1 h-3 w-3" /> Humas & Publikasi
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
          <Plus className="h-4 w-4" />
          {showForm ? 'Tutup Form' : 'Tambah Data Humas'}
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input {meta.title}</CardTitle>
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
                        : 'Tautan Konten (URL)'}
                </label>
                <Input
                  value={submoduleSlug === 'media-sosial' ? urlOrPhoneField : extraField}
                  onChange={(e) =>
                    submoduleSlug === 'media-sosial'
                      ? setUrlOrPhoneField(e.target.value)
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
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'mitra-industri' ? 'Narahubung (Contact Person)' : 'Tautan Dokumentasi / Galeri'}
                  </label>
                  <Input
                    value={urlOrPhoneField}
                    onChange={(e) => setUrlOrPhoneField(e.target.value)}
                    placeholder={submoduleSlug === 'mitra-industri' ? 'Nama PIC mitra' : 'https://...'}
                  />
                </div>
              )}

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
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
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
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.category}</Badge>
                        <Badge variant="outline">{item.activity_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">Lokasi: {item.location || '-'}</p>
                    {item.summary && <p className="mt-2 text-sm text-slate-700">{item.summary}</p>}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'komunikasi-orang-tua' ? (
            broadcasts.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada siaran komunikasi orang tua.</p>
            ) : (
              <div className="space-y-3">
                {broadcasts.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.channel}</Badge>
                        <Badge variant="outline">{item.sent_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">Target: {item.target_audience}</p>
                    <p className="mt-2 text-sm text-slate-700">{item.message_body}</p>
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'mitra-industri' ? (
            partnerships.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada data mitra kerja sama.</p>
            ) : (
              <div className="space-y-3">
                {partnerships.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.partner_name}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.partner_type}</Badge>
                        <Badge variant="outline">{item.status}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      No. MoU: {item.mou_number || '-'} · PIC: {item.contact_person || '-'}
                    </p>
                    {item.scope && <p className="mt-2 text-sm text-slate-700">{item.scope}</p>}
                  </div>
                ))}
              </div>
            )
          ) : socialPosts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada jadwal konten media sosial.</p>
          ) : (
            <div className="space-y-3">
              {socialPosts.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{item.platform}</Badge>
                      <Badge variant="outline">{item.scheduled_date}</Badge>
                    </div>
                  </div>
                  {item.caption && <p className="mt-2 text-sm text-slate-700">{item.caption}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
