'use client';

import React, { useEffect, useState } from 'react';
import {
  digitalLearningApi,
  DigitalLearningPortalSummary,
  LmsDiscussionItem,
  LmsVideoItem,
} from '@/features/digital-learning/digital-learning-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MonitorPlay, Plus } from 'lucide-react';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'video-pembelajaran': {
    title: 'Video Pembelajaran',
    description: 'Katalog video pembelajaran interaktif per mata pelajaran dan tingkat kelas.',
  },
  'portal-terpadu': {
    title: 'Portal Siswa, Ortu & Guru',
    description: 'Ringkasan aktivitas LMS/CBT dan forum diskusi pembelajaran terpadu.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Digital Learning.';
  }
  return 'Gagal memuat data Digital Learning.';
}

export function DigitalLearningSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['video-pembelajaran'];
  const isPortal = submoduleSlug === 'portal-terpadu';

  const [videos, setVideos] = useState<LmsVideoItem[]>([]);
  const [discussions, setDiscussions] = useState<LmsDiscussionItem[]>([]);
  const [summary, setSummary] = useState<DigitalLearningPortalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [titleField, setTitleField] = useState('');
  const [subjectField, setSubjectField] = useState('');
  const [variantField, setVariantField] = useState('Kelas VII');
  const [urlField, setUrlField] = useState('');
  const [durationField, setDurationField] = useState('15');
  const [bodyField, setBodyField] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (isPortal) {
        const [sum, disc] = await Promise.all([
          digitalLearningApi.getPortalSummary(),
          digitalLearningApi.listDiscussions(),
        ]);
        setSummary(sum);
        setDiscussions(disc);
      } else {
        setVideos(await digitalLearningApi.listVideos());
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
    setSubjectField('');
    setUrlField('');
    setBodyField('');
    setVariantField(isPortal ? 'semua' : 'Kelas VII');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!titleField.trim()) return;
    setSaving(true);
    setError(null);

    try {
      if (isPortal) {
        const audience = (['semua', 'siswa', 'orang_tua', 'guru'].includes(variantField)
          ? variantField
          : 'semua') as 'semua' | 'siswa' | 'orang_tua' | 'guru';
        await digitalLearningApi.createDiscussion({
          topic: titleField.trim(),
          subject_name: subjectField.trim() || undefined,
          audience_role: audience,
          message_body: bodyField.trim() || titleField.trim(),
        });
      } else {
        await digitalLearningApi.createVideo({
          title: titleField.trim(),
          subject_name: subjectField.trim() || undefined,
          grade_level: variantField || 'Kelas VII',
          video_url: urlField.trim(),
          duration_minutes: Number(durationField) || 15,
          description: bodyField.trim() || undefined,
        });
      }

      setTitleField('');
      setSubjectField('');
      setUrlField('');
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
              <MonitorPlay className="mr-1 h-3 w-3" /> LMS & CBT
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
          <Plus className="h-4 w-4" />
          {showForm ? 'Tutup Form' : isPortal ? 'Buat Topik Diskusi' : 'Tambah Video'}
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {isPortal && summary && (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Materi Ajar', value: summary.materials_count },
            { label: 'Tugas Online', value: summary.assignments_count },
            { label: 'Video Belajar', value: summary.videos_count },
            { label: 'Diskusi Aktif', value: summary.discussions_count },
            { label: 'Bank Soal CBT', value: summary.question_banks_count },
            { label: 'Ujian CBT', value: summary.exams_count },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{isPortal ? 'Buat Diskusi Portal' : 'Tambah Video Pembelajaran'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isPortal ? 'Topik Diskusi' : 'Judul Video'}
                </label>
                <Input value={titleField} onChange={(e) => setTitleField(e.target.value)} required />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Mata Pelajaran</label>
                <Input value={subjectField} onChange={(e) => setSubjectField(e.target.value)} placeholder="Contoh: IPA Terpadu" />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isPortal ? 'Sasaran Peserta' : 'Tingkat Kelas'}
                </label>
                {isPortal ? (
                  <select
                    value={variantField}
                    onChange={(e) => setVariantField(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="semua">Semua (Siswa, Ortu & Guru)</option>
                    <option value="siswa">Siswa</option>
                    <option value="orang_tua">Orang Tua</option>
                    <option value="guru">Guru</option>
                  </select>
                ) : (
                  <Input value={variantField} onChange={(e) => setVariantField(e.target.value)} />
                )}
              </div>

              {!isPortal && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">URL Video</label>
                    <Input
                      value={urlField}
                      onChange={(e) => setUrlField(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Durasi (Menit)</label>
                    <Input
                      type="number"
                      min={1}
                      value={durationField}
                      onChange={(e) => setDurationField(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isPortal ? 'Isi Pesan Diskusi' : 'Deskripsi Singkat'}
                </label>
                <textarea
                  value={bodyField}
                  onChange={(e) => setBodyField(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-slate-200 p-3 text-sm"
                  required={isPortal}
                />
              </div>

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isPortal ? 'Forum Diskusi Terpadu' : 'Daftar Video Pembelajaran'}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data Digital Learning...</p>
          ) : isPortal ? (
            discussions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada topik diskusi portal.</p>
            ) : (
              <div className="space-y-3">
                {discussions.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.topic}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.audience_role}</Badge>
                        {item.subject_name && <Badge variant="outline">{item.subject_name}</Badge>}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{item.message_body}</p>
                  </div>
                ))}
              </div>
            )
          ) : videos.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada video pembelajaran.</p>
          ) : (
            <div className="space-y-3">
              {videos.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{item.grade_level}</Badge>
                      <Badge variant="outline">{item.duration_minutes} menit</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Mapel: {item.subject_name || '-'} · URL: {item.video_url}
                  </p>
                  {item.description && <p className="mt-2 text-sm text-slate-700">{item.description}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
