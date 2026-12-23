'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { tuApi, TuDashboardSummary } from '@/features/tata-usaha/tu-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PermissionGate } from '@/components/shared/permission-gate';
import {
  Mail,
  Archive,
  Calendar,
  CheckSquare,
  Settings,
  ArrowRight,
  Stamp,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react';

const NUMBERING_PRESETS = [
  {
    label: 'Standar Sekolah ({seq}/{code}/SMP-LAB/{roman_month}/{year})',
    pattern: '{seq}/{code}/SMP-LAB/{roman_month}/{year}',
  },
  {
    label: 'Tata Naskah Dinas ({code}/{seq}/{institution}/{year})',
    pattern: '{code}/{seq}/{institution}/{year}',
  },
];

export default function TataUsahaDashboardPage() {
  const [summary, setSummary] = useState<TuDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pattern, setPattern] = useState('{seq}/{code}/SMP-LAB/{roman_month}/{year}');
  const [institutionCode, setInstitutionCode] = useState('SMP-LAB');
  const [seqPadding, setSeqPadding] = useState(3);
  const [resetYearly, setResetYearly] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await tuApi.getDashboard();
      setSummary(data);
      if (data.numbering_config) {
        setPattern(data.numbering_config.pattern);
        setInstitutionCode(data.numbering_config.institution_code);
        setSeqPadding(data.numbering_config.seq_padding ?? 3);
        setResetYearly(data.numbering_config.reset_yearly ?? true);
      }
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
      setError(maybeAxios?.response?.data?.message || maybeAxios?.message || 'Gagal memuat dashboard Tata Usaha.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setSavedMsg(null);
    setError(null);
    try {
      await tuApi.updateNumberingConfig({
        pattern,
        institution_code: institutionCode,
        seq_padding: seqPadding,
        reset_yearly: resetYearly,
      });
      setSavedMsg('Format penomoran surat formal berhasil disimpan.');
      await load();
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
      setError(maybeAxios?.response?.data?.message || 'Gagal menyimpan format penomoran.');
    } finally {
      setSavingConfig(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">01. Tata Usaha (TU) — Pusat Administrasi</h1>
          <p className="text-sm text-slate-600">
            Operasional persuratan dinas, disposisi kepala sekolah, arsip digital terindeks, layanan surat keterangan &amp; legalisir ber-QR, serta agenda sekolah.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={load} className="h-7 text-xs">
            Coba Lagi
          </Button>
        </div>
      )}
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{savedMsg}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-lg border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Surat Masuk / Keluar</CardTitle>
            <Mail className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">
              {loading ? '...' : `${summary?.letters_in_count ?? 0} / ${summary?.letters_out_count ?? 0}`}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Belum disposisi: {summary?.pending_dispositions_count ?? 0} &bull; Proses: {summary?.disposed_active_count ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Arsip &amp; Dokumen</CardTitle>
            <Archive className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">
              {loading ? '...' : summary?.documents_count ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {(summary?.documents_expiring_soon_count ?? 0) > 0
                ? `${summary?.documents_expiring_soon_count} dokumen mendekati kedaluwarsa`
                : 'Dokumen sekolah, arsip & inventaris'}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Layanan TU Pending</CardTitle>
            <CheckSquare className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">
              {loading ? '...' : summary?.service_requests_pending ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Selesai terbit: {summary?.service_requests_completed ?? 0} berkas
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">Agenda Terjadwal</CardTitle>
            <Calendar className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">
              {loading ? '...' : summary?.upcoming_agendas_count ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">Kegiatan dinas mendatang</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'Surat Masuk & Keluar',
            desc: 'Catat agenda surat masuk/keluar, unggah scan PDF, nomor otomatis & kode klasifikasi arsip.',
            href: '/admin/modul/tata-usaha/surat-masuk-keluar',
            icon: Mail,
          },
          {
            title: 'Disposisi Surat Kepsek',
            desc: 'Teruskan surat masuk ke Waka/Unit terkait beserta instruksi, batas waktu, & cetak lembar disposisi PDF.',
            href: '/admin/modul/tata-usaha/disposisi-surat',
            icon: ClipboardCheck,
          },
          {
            title: 'Arsip & Dokumen Sekolah',
            desc: 'Kelola arsip digital, SK sekolah, masa berlaku dokumen, template, & inventaris rak.',
            href: '/admin/modul/tata-usaha/arsip-digital',
            icon: Archive,
          },
          {
            title: 'Surat Keterangan & Legalisir',
            desc: 'Proses pengajuan surat keterangan siswa/pegawai, legalisir, dan unduh PDF ber-QR Code.',
            href: '/admin/modul/tata-usaha/surat-keterangan',
            icon: Stamp,
          },
          {
            title: 'Legalisir Ijazah & Rapor',
            desc: 'Antrean legalisir dokumen resmi alumni/siswa lengkap jumlah salinan dan nomor pengesahan.',
            href: '/admin/modul/tata-usaha/legalisir',
            icon: CheckSquare,
          },
          {
            title: 'Agenda Kegiatan Sekolah',
            desc: 'Jadwalkan rapat dinas, upacara, kunjungan, & pantau penanggung jawab kegiatan.',
            href: '/admin/modul/tata-usaha/agenda-kegiatan',
            icon: Calendar,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl border bg-white p-5 shadow-sm hover:border-blue-500 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-slate-900 group-hover:text-blue-700">
                  <Icon className="h-4 w-4 text-blue-600" />
                  <span>{item.title}</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">{item.desc}</p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-blue-600">
                <span>Buka Submodul</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>

      <PermissionGate permission="tata_usaha.manage">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Settings className="h-4 w-4 text-slate-600" />
              Pengaturan Format Penomoran Surat Formal (Dapat Diubah Saat Konfirmasi)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {NUMBERING_PRESETS.map((preset) => (
                <Button
                  key={preset.pattern}
                  type="button"
                  size="sm"
                  variant={pattern === preset.pattern ? 'default' : 'outline'}
                  className="text-xs"
                  onClick={() => setPattern(preset.pattern)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            <form onSubmit={handleSaveConfig} className="grid gap-4 sm:grid-cols-4 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pola Penomoran ({'{seq}'}, {'{code}'}, {'{institution}'}, {'{roman_month}'}, {'{month}'}, {'{year}'})
                </label>
                <Input required value={pattern} onChange={(e) => setPattern(e.target.value)} className="font-mono text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Lembaga</label>
                <Input value={institutionCode} onChange={(e) => setInstitutionCode(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Digit Urutan</label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={seqPadding}
                  onChange={(e) => setSeqPadding(Number(e.target.value) || 3)}
                  className="text-xs"
                />
              </div>
              <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetYearly}
                      onChange={(e) => setResetYearly(e.target.checked)}
                    />
                    <span>Reset nomor urut tiap pergantian tahun</span>
                  </label>
                  <span>
                    Pratinjau:{' '}
                    <strong className="font-mono text-blue-700">
                      {summary?.preview_next_number ?? '001/TU/SMP-LAB/XII/2026'}
                    </strong>
                  </span>
                </div>
                <Button type="submit" size="sm" disabled={savingConfig} className="text-xs">
                  {savingConfig ? 'Menyimpan...' : 'Simpan Format Penomoran'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </PermissionGate>
    </div>
  );
}
