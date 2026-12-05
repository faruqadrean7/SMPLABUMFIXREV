'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { tuApi, TuDashboardSummary } from '@/features/tata-usaha/tu-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Archive, FileText, Calendar, CheckSquare, Settings, ArrowRight } from 'lucide-react';

export default function TataUsahaDashboardPage() {
  const [summary, setSummary] = useState<TuDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pattern, setPattern] = useState('{seq}/{code}/SMP-LAB/{roman_month}/{year}');
  const [institutionCode, setInstitutionCode] = useState('SMP-LAB');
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
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat dashboard Tata Usaha.');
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
    try {
      await tuApi.updateNumberingConfig({
        pattern,
        institution_code: institutionCode,
      });
      setSavedMsg('Format penomoran surat formal berhasil disimpan.');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan format penomoran.');
    } finally {
      setSavingConfig(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">01. Tata Usaha (TU) — Pusat Administrasi</h1>
        <p className="text-sm text-slate-600">
          Operasional persuratan, disposisi kepala sekolah, arsip digital, layanan surat keterangan &amp; legalisir, serta agenda sekolah.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{savedMsg}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Surat Masuk / Keluar</CardTitle>
            <Mail className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : `${summary?.letters_in_count ?? 0} / ${summary?.letters_out_count ?? 0}`}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Menunggu disposisi: {summary?.pending_dispositions_count ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Arsip &amp; Dokumen</CardTitle>
            <Archive className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : summary?.documents_count ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">Dokumen sekolah, arsip &amp; inventaris</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Layanan TU Pending</CardTitle>
            <CheckSquare className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : summary?.service_requests_pending ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">Surat keterangan &amp; legalisir aktif</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-indigo-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Agenda Terjadwal</CardTitle>
            <Calendar className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : summary?.upcoming_agendas_count ?? 0}
            </div>
            <p className="mt-1 text-xs text-slate-500">Kegiatan mendatang</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'Surat Masuk, Keluar & Disposisi',
            desc: 'Catat surat masuk/keluar dengan penomoran formal otomatis & disposisi kepala sekolah.',
            href: '/admin/modul/tata-usaha/surat-masuk-keluar',
          },
          {
            title: 'Arsip & Inventaris Dokumen',
            desc: 'Kelola arsip digital, SK sekolah, template surat, dan inventaris rak/ordner fisik.',
            href: '/admin/modul/tata-usaha/arsip-digital',
          },
          {
            title: 'Surat Keterangan & Legalisir',
            desc: 'Proses pengajuan surat keterangan aktif siswa/pegawai dan layanan legalisir.',
            href: '/admin/modul/tata-usaha/surat-keterangan',
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-xl border bg-white p-5 shadow-sm hover:border-blue-500 transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-2 font-semibold text-slate-900 group-hover:text-blue-700">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>{item.title}</span>
              </div>
              <p className="mt-2 text-xs text-slate-600">{item.desc}</p>
            </div>
            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-blue-600">
              <span>Buka Submodul</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Settings className="h-4 w-4 text-slate-600" />
            Pengaturan Format Penomoran Surat Formal (Dapat Diubah Saat Konfirmasi)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveConfig} className="grid gap-4 sm:grid-cols-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pola Penomoran (Placeholder: {'{seq}'}, {'{code}'}, {'{institution}'}, {'{roman_month}'}, {'{year}'})
              </label>
              <Input value={pattern} onChange={(e) => setPattern(e.target.value)} className="font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Lembaga</label>
              <Input value={institutionCode} onChange={(e) => setInstitutionCode(e.target.value)} className="text-xs" />
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-600">
                Contoh nomor berikutnya:{' '}
                <span className="font-mono font-bold text-blue-700">
                  {summary?.preview_next_number ?? '001/TU/SMP-LAB/XII/2026'}
                </span>
              </p>
              <Button type="submit" size="sm" disabled={savingConfig} className="text-xs">
                {savingConfig ? 'Menyimpan...' : 'Simpan Format Penomoran'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
