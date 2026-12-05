'use client';

import React, { useEffect, useState } from 'react';
import {
  pelaporanApi,
  PelaporanMetric,
  ReportExportLogItem,
} from '@/features/pelaporan/pelaporan-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarChart3, Download, Printer } from 'lucide-react';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'kesiswaan-akademik': {
    title: 'Laporan Kesiswaan & Akademik',
    description: 'Statistik siswa aktif, rombongan belajar, mata pelajaran, dan ujian CBT.',
  },
  'keuangan-kepegawaian': {
    title: 'Laporan Keuangan & Kepegawaian',
    description: 'Rekap jumlah guru/pegawai, tagihan siswa, total pembayaran masuk, dan transaksi kas.',
  },
  'sarpras-statistik': {
    title: 'Laporan Sarpras & Statistik',
    description: 'Statistik aset sarana prasarana, ruangan, koleksi perpustakaan, dan layanan UKS.',
  },
  'evaluasi-rekap': {
    title: 'Evaluasi Kinerja & Rekap Modul',
    description: 'Ringkasan evaluasi menyeluruh lintas modul dan jejak audit aktivitas sistem.',
  },
  'ekspor-pdf-excel': {
    title: 'Ekspor PDF dan Excel',
    description: 'Unduh laporan resmi format CSV/Excel atau cetak PDF serta pantau riwayat ekspor.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Pelaporan.';
  }
  return 'Gagal memuat data Pelaporan.';
}

export function PelaporanSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['evaluasi-rekap'];
  const isExportPage = submoduleSlug === 'ekspor-pdf-excel';

  const [metrics, setMetrics] = useState<PelaporanMetric[]>([]);
  const [exportsLog, setExportsLog] = useState<ReportExportLogItem[]>([]);
  const [selectedReport, setSelectedReport] = useState<
    'kesiswaan-akademik' | 'keuangan-kepegawaian' | 'sarpras-statistik' | 'evaluasi-rekap'
  >('evaluasi-rekap');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const section = isExportPage ? selectedReport : submoduleSlug;
      const summary = await pelaporanApi.getSummary(section);
      setMetrics(summary.metrics);

      if (isExportPage) {
        setExportsLog(await pelaporanApi.listExports());
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug, selectedReport]);

  async function handleExport(format: 'csv' | 'excel' | 'pdf') {
    setExporting(true);
    setError(null);
    try {
      const reportType = isExportPage
        ? selectedReport
        : ((['kesiswaan-akademik', 'keuangan-kepegawaian', 'sarpras-statistik', 'evaluasi-rekap'].includes(
            submoduleSlug
          )
            ? submoduleSlug
            : 'evaluasi-rekap') as
            | 'kesiswaan-akademik'
            | 'keuangan-kepegawaian'
            | 'sarpras-statistik'
            | 'evaluasi-rekap');

      const result = await pelaporanApi.createExport({
        report_type: reportType,
        format,
      });

      if (format === 'pdf') {
        if (typeof window !== 'undefined' && typeof window.print === 'function') {
          window.print();
        }
      } else if (typeof window !== 'undefined') {
        const blob = new Blob([result.csv_content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename;
        link.click();
        URL.revokeObjectURL(url);
      }

      if (isExportPage) {
        setExportsLog(await pelaporanApi.listExports());
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
            <Badge variant="info">
              <BarChart3 className="mr-1 h-3 w-3" /> Pelaporan Manajemen
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => handleExport('excel')} disabled={exporting} className="gap-2">
            <Download className="h-4 w-4" />
            Unduh Excel (CSV)
          </Button>
          <Button onClick={() => handleExport('pdf')} disabled={exporting} className="gap-2">
            <Printer className="h-4 w-4" />
            Cetak PDF
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {isExportPage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pilih Kategori Laporan untuk Ekspor</CardTitle>
          </CardHeader>
          <CardContent>
            <select
              value={selectedReport}
              onChange={(e) =>
                setSelectedReport(
                  e.target.value as
                    | 'kesiswaan-akademik'
                    | 'keuangan-kepegawaian'
                    | 'sarpras-statistik'
                    | 'evaluasi-rekap'
                )
              }
              className="h-10 w-full max-w-md rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="evaluasi-rekap">Evaluasi Kinerja & Rekap Modul</option>
              <option value="kesiswaan-akademik">Laporan Kesiswaan & Akademik</option>
              <option value="keuangan-kepegawaian">Laporan Keuangan & Kepegawaian</option>
              <option value="sarpras-statistik">Laporan Sarpras & Statistik</option>
            </select>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Memuat agregasi laporan...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <Card key={m.label}>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">{m.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {m.label.includes('IDR') ? `Rp ${m.value.toLocaleString('id-ID')}` : m.value.toLocaleString('id-ID')}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isExportPage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Riwayat Ekspor Laporan</CardTitle>
          </CardHeader>
          <CardContent>
            {exportsLog.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Belum ada riwayat ekspor laporan.</p>
            ) : (
              <div className="space-y-3">
                {exportsLog.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                    <div>
                      <div className="font-medium text-slate-900">{item.report_type}</div>
                      <div className="text-xs text-slate-500">
                        Oleh: {item.exporter?.username || 'Admin'} · {item.row_count} metrik
                      </div>
                    </div>
                    <Badge variant="outline">{item.format.toUpperCase()}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
