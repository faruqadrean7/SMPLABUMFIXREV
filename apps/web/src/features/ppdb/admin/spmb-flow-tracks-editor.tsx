'use client';

import React, { useState } from 'react';
import {
  DEFAULT_FLOW_STEPS,
  DEFAULT_FLOW_SUBTITLE,
  DEFAULT_FLOW_TITLE,
  DEFAULT_TRACK_CARDS,
  FLOW_ICON_OPTIONS,
  PRESET_TRACK_IMAGES,
  SpmbFlowStepItem,
  SpmbTrackAccent,
  SpmbTrackCardItem,
  TRACK_ACCENT_STYLES,
} from '@/features/ppdb/public/spmb-content-defaults';
import { storageApi } from '@/features/storage/storage-api';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';

function renumberSteps(items: SpmbFlowStepItem[]): SpmbFlowStepItem[] {
  return items.map((item, idx) => ({
    ...item,
    step: String(idx + 1).padStart(2, '0'),
  }));
}

export function SpmbFlowEditor({
  flowTitle,
  flowSubtitle,
  steps,
  onChangeTitle,
  onChangeSubtitle,
  onChangeSteps,
}: {
  flowTitle: string;
  flowSubtitle: string;
  steps: SpmbFlowStepItem[];
  onChangeTitle: (value: string) => void;
  onChangeSubtitle: (value: string) => void;
  onChangeSteps: (next: SpmbFlowStepItem[]) => void;
}) {
  const handleAddStep = () => {
    const nextIndex = steps.length + 1;
    onChangeSteps([
      ...steps,
      {
        step: String(nextIndex).padStart(2, '0'),
        icon: 'FileText',
        title: `Tahap ${nextIndex}`,
        desc: 'Jelaskan langkah pendaftaran yang perlu dilakukan calon murid.',
      },
    ]);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeSteps(renumberSteps(copy));
  };

  const handleRemove = (index: number) => {
    const filtered = steps.filter((_, idx) => idx !== index);
    onChangeSteps(renumberSteps(filtered));
  };

  const handleUpdate = (index: number, patch: Partial<SpmbFlowStepItem>) => {
    onChangeSteps(steps.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  return (
    <section className="rounded-xl border bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Pengaturan Alur Pendaftaran Publik
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tambah, kurangi, ubah urutan, atau edit langkah alur pendaftaran yang tampil di portal SPMB.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeTitle(DEFAULT_FLOW_TITLE);
              onChangeSubtitle(DEFAULT_FLOW_SUBTITLE);
              onChangeSteps(DEFAULT_FLOW_STEPS);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Bawaan
          </button>
          <button
            type="button"
            onClick={handleAddStep}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Langkah
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Judul Seksi Alur
          <input
            type="text"
            value={flowTitle}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder={DEFAULT_FLOW_TITLE}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Keterangan Singkat Seksi Alur
          <input
            type="text"
            value={flowSubtitle}
            onChange={(e) => onChangeSubtitle(e.target.value)}
            placeholder={DEFAULT_FLOW_SUBTITLE}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
      </div>

      {steps.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
          Belum ada langkah alur. Klik <strong>Tambah Langkah</strong> atau <strong>Reset Bawaan</strong>.
        </div>
      ) : (
        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div key={`${idx}-${step.step}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#062940] font-mono text-[11px] text-white">
                    {step.step || String(idx + 1).padStart(2, '0')}
                  </span>
                  Langkah #{idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    title="Geser ke atas"
                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === steps.length - 1}
                    title="Geser ke bawah"
                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="Hapus langkah"
                    className="rounded border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700">
                  Nomor / Label
                  <input
                    type="text"
                    value={step.step}
                    onChange={(e) => handleUpdate(idx, { step: e.target.value })}
                    maxLength={10}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Ikon
                  <select
                    value={step.icon}
                    onChange={(e) => handleUpdate(idx, { icon: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {FLOW_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Judul Langkah *
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                    required
                    maxLength={100}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-700">
                Deskripsi Langkah
                <textarea
                  rows={2}
                  value={step.desc}
                  onChange={(e) => handleUpdate(idx, { desc: e.target.value })}
                  maxLength={400}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function SpmbTrackCardsEditor({
  tracks,
  onChangeTracks,
}: {
  tracks: SpmbTrackCardItem[];
  onChangeTracks: (next: SpmbTrackCardItem[]) => void;
}) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleAddTrack = () => {
    onChangeTracks([
      ...tracks,
      {
        code: `PROGRAM-${tracks.length + 1}`,
        title: `Program Baru ${tracks.length + 1}`,
        quota_label: 'Kuota Terbatas',
        description: 'Tuliskan deskripsi program, kurikulum, dan keunggulan pembinaan.',
        highlights: ['Keunggulan utama program', 'Kegiatan pembelajaran'],
        image_url: '/images/ppdb-students.jpg',
        accent: 'navy',
        cta_label: 'DAFTAR',
      },
    ]);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= tracks.length) return;
    const copy = [...tracks];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeTracks(copy);
  };

  const handleRemove = (index: number) => {
    onChangeTracks(tracks.filter((_, idx) => idx !== index));
  };

  const handleUpdate = (index: number, patch: Partial<SpmbTrackCardItem>) => {
    onChangeTracks(tracks.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  const handleImageUpload = async (index: number, file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadingIndex(index);
    try {
      const result = await storageApi.uploadFileDirect({
        file,
        visibility: 'publik',
        purpose: 'ppdb_track_image',
      });
      const resolvedUrl =
        result.url ||
        result.download_url ||
        (result.object_key ? `/storage/${result.object_key}` : `/api/v1/files/${result.id}/download`);
      handleUpdate(index, { image_url: resolvedUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah gambar jalur.');
    } finally {
      setUploadingIndex(null);
    }
  };

  return (
    <section className="rounded-xl border bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Pengaturan Program SPMB &amp; Gambar
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tambah, kurangi, ubah urutan, atau pasang gambar pada setiap kartu program (Reguler, ICP, Tahfiz, Inklusi) di portal SPMB publik.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeTracks(DEFAULT_TRACK_CARDS)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Bawaan
          </button>
          <button
            type="button"
            onClick={handleAddTrack}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Program
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{uploadError}</div>
      )}

      {tracks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
          Belum ada kartu program. Klik <strong>Tambah Program</strong> atau <strong>Reset Bawaan</strong>.
        </div>
      ) : (
        <div className="space-y-4">
          {tracks.map((track, idx) => (
            <div key={`${idx}-${track.code || track.title}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Program #{idx + 1}: {track.title || 'Tanpa Judul'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    title="Geser ke atas"
                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === tracks.length - 1}
                    title="Geser ke bawah"
                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="Hapus program"
                    className="rounded border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700">
                  Nama Program *
                  <input
                    type="text"
                    value={track.title}
                    onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                    required
                    maxLength={120}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Label Kuota / Subjudul
                  <input
                    type="text"
                    value={track.quota_label}
                    onChange={(e) => handleUpdate(idx, { quota_label: e.target.value })}
                    placeholder="Contoh: 4 Kelas • 128 Siswa"
                    maxLength={80}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Warna Tema Kartu
                  <select
                    value={track.accent}
                    onChange={(e) => handleUpdate(idx, { accent: e.target.value as SpmbTrackAccent })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {Object.entries(TRACK_ACCENT_STYLES).map(([key, style]) => (
                      <option key={key} value={key}>
                        {style.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-700">
                  Deskripsi Program
                  <textarea
                    rows={3}
                    value={track.description}
                    onChange={(e) => handleUpdate(idx, { description: e.target.value })}
                    maxLength={500}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Poin Keunggulan (1 poin per baris)
                  <textarea
                    rows={3}
                    value={track.highlights.join('\n')}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        highlights: e.target.value.split('\n').map((line) => line.trimStart()),
                      })
                    }
                    placeholder={'Kurikulum Merdeka\nMastery Learning\nPembinaan karakter'}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>

              {/* Gambar Jalur + Upload + Galeri Preset */}
              <div className="rounded-lg border border-slate-200 bg-white p-3 grid gap-3 sm:grid-cols-[120px_1fr] items-center">
                <div className="relative h-20 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={track.image_url || '/images/ppdb-students.jpg'}
                    alt={track.title || 'Pratinjau gambar jalur'}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = '/images/ppdb-students.jpg';
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Pilih galeri gambar untuk ${track.title}`}
                      value={PRESET_TRACK_IMAGES.some((p) => p.url === track.image_url) ? track.image_url : ''}
                      onChange={(e) => {
                        if (e.target.value) handleUpdate(idx, { image_url: e.target.value });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                    >
                      <option value="">Pilih dari Galeri Foto Sekolah...</option>
                      {PRESET_TRACK_IMAGES.map((preset) => (
                        <option key={preset.url} value={preset.url}>
                          {preset.label}
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                      {uploadingIndex === idx ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>{uploadingIndex === idx ? 'Mengunggah...' : 'Unggah Gambar'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploadingIndex === idx}
                        onChange={(e) => handleImageUpload(idx, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={track.image_url}
                    onChange={(e) => handleUpdate(idx, { image_url: e.target.value })}
                    placeholder="/images/hero-academic.jpg atau https://..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-700"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
