'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CheckSquare,
  Download,
  FileSpreadsheet,
  Lock,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { toast } from '@/components/ui/toast';
import {
  pelaporanApi,
  PelaporanMetric,
  PelaporanReportType,
  ReportExportLogItem,
} from '@/features/pelaporan/pelaporan-api';

export interface PelaporanSubmoduleWorkspaceProps {
  submoduleSlug: string;
}

const VALID_REPORT_TYPES: PelaporanReportType[] = [
  'kesiswaan-akademik',
  'keuangan-kepegawaian',
  'sarpras-statistik',
  'evaluasi-rekap',
];

function getErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) {
      return response.data.message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof window === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function PelaporanSubmoduleWorkspaceContent({ submoduleSlug }: PelaporanSubmoduleWorkspaceProps) {
  const moduleMeta = ECOSYSTEM_MODULES.pelaporan;
  const effectiveSlug = moduleMeta.submodules[submoduleSlug] ? submoduleSlug : 'evaluasi-rekap';
  const activeMeta = moduleMeta.submodules[effectiveSlug];
  const isExportPage = effectiveSlug === 'ekspor-pdf-excel';

  const [selectedReport, setSelectedReport] = useState<PelaporanReportType>('evaluasi-rekap');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exportSearch, setExportSearch] = useState('');
  const [exportFormatFilter, setExportFormatFilter] = useState('');

  const [metrics, setMetrics] = useState<PelaporanMetric[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [exportsLog, setExportsLog] = useState<ReportExportLogItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{
    isOpen: boolean;
    item: ReportExportLogItem | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    item: null,
    isLoading: false,
  });

  useEffect(() => {
    setError(null);
    if (!isExportPage && VALID_REPORT_TYPES.includes(effectiveSlug as PelaporanReportType)) {
      setSelectedReport(effectiveSlug as PelaporanReportType);
    }
  }, [effectiveSlug, isExportPage]);

  const activeSection: PelaporanReportType = isExportPage
    ? selectedReport
    : VALID_REPORT_TYPES.includes(effectiveSlug as PelaporanReportType)
      ? (effectiveSlug as PelaporanReportType)
      : 'evaluasi-rekap';

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const summary = await pelaporanApi.getSummary(activeSection, {
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setMetrics(summary.metrics ?? []);
      setColumns(summary.columns ?? []);
      setRows(summary.rows ?? []);

      if (isExportPage) {
        setExportsLog(
          await pelaporanApi.listExports({
            format: exportFormatFilter || undefined,
            search: exportSearch.trim() || undefined,
          }),
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat agregasi laporan manajemen.'));
    } finally {
      setIsLoading(false);
    }
  }, [activeSection, dateFrom, dateTo, exportFormatFilter, exportSearch, isExportPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleExport = async (format: 'excel' | 'pdf') => {
    setIsExporting(true);
    setError(null);
    try {
      const result = await pelaporanApi.createExport({
        report_type: activeSection,
        format,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });

      if (format === 'pdf') {
        const pdfBlob = await pelaporanApi.downloadExportPdf(result.export_log.id, {
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        });
        triggerBlobDownload(pdfBlob, result.filename.endsWith('.pdf') ? result.filename : `laporan-${activeSection}.pdf`);
        toast.success('Laporan PDF resmi berhasil diunduh.');
      } else {
        const blob = new Blob([result.csv_content], { type: 'text/csv;charset=utf-8;' });
        triggerBlobDownload(blob, result.filename);
        toast.success('Laporan Excel (CSV UTF-8) berhasil diunduh.');
      }

      if (isExportPage) {
        setExportsLog(
          await pelaporanApi.listExports({
            format: exportFormatFilter || undefined,
            search: exportSearch.trim() || undefined,
          }),
        );
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Gagal mengekspor laporan manajemen.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadExistingPdf = async (item: ReportExportLogItem) => {
    try {
      const pdfBlob = await pelaporanApi.downloadExportPdf(item.id, {
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      triggerBlobDownload(pdfBlob, `laporan-${item.report_type}.pdf`);
      toast.success('Berkas PDF berhasil diunduh.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Gagal mengunduh berkas PDF laporan.'));
    }
  };

  const handleConfirmDeleteExport = async () => {
    if (!confirmDelete.item) return;
    setConfirmDelete((prev) => ({ ...prev, isLoading: true }));
    try {
      await pelaporanApi.deleteExport(confirmDelete.item.id);
      toast.success('Riwayat ekspor laporan berhasil dihapus.');
      setConfirmDelete({ isOpen: false, item: null, isLoading: false });
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Gagal menghapus riwayat ekspor.'));
      setConfirmDelete((prev) => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>Modul {moduleMeta.number} · {moduleMeta.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-blue-700" />
            <span>{activeMeta.title}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{activeMeta.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleExport('excel')}
            disabled={isExporting || isLoading}
          >
            <FileSpreadsheet className="h-4 w-4 mr-1.5" />
            Unduh Excel (CSV)
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleExport('pdf')}
            disabled={isExporting || isLoading}
          >
            <Printer className="h-4 w-4 mr-1.5" />
            Unduh PDF Resmi
          </Button>
        </div>
      </div>

      {/* Pintasan ke Dashboard Kepala Sekolah, Pusat Laporan, dan Antrean Persetujuan */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <nav aria-label="Submodul Pelaporan" className="flex flex-wrap gap-1.5">
          {Object.values(moduleMeta.submodules).map((sub) => {
            const isActive = sub.slug === effectiveSlug;
            return (
              <Link
                key={sub.slug}
                href={`/admin/modul/pelaporan/${sub.slug}`}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-blue-800 bg-blue-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sub.title}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <BarChart3 className="h-3.5 w-3.5 text-blue-700" />
            Pusat Laporan
          </Link>
          <Link
            href="/admin/executive"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-700" />
            Dashboard Kepsek
          </Link>
          <Link
            href="/admin/executive/approvals"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <CheckSquare className="h-3.5 w-3.5 text-amber-700" />
            Persetujuan
          </Link>
        </div>
      </div>

      {/* Filter Periode & Kategori Ekspor */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            {isExportPage && (
              <div>
                <label htmlFor="export-report-type" className="block text-xs font-semibold text-slate-700 mb-1">
                  Kategori Laporan
                </label>
                <select
                  id="export-report-type"
                  value={selectedReport}
                  onChange={(e) => setSelectedReport(e.target.value as PelaporanReportType)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs"
                >
                  <option value="evaluasi-rekap">Evaluasi Kinerja &amp; Rekap 15 Modul</option>
                  <option value="kesiswaan-akademik">Laporan Kesiswaan &amp; Akademik</option>
                  <option value="keuangan-kepegawaian">Laporan Keuangan &amp; Kepegawaian</option>
                  <option value="sarpras-statistik">Laporan Sarpras &amp; Statistik</option>
                </select>
              </div>
            )}
            <div>
              <label htmlFor="pelaporan-date-from" className="block text-xs font-semibold text-slate-700 mb-1">
                Dari Tanggal
              </label>
              <Input
                id="pelaporan-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label htmlFor="pelaporan-date-to" className="block text-xs font-semibold text-slate-700 mb-1">
                Sampai Tanggal
              </label>
              <Input
                id="pelaporan-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            {(dateFrom || dateTo) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Reset Periode
              </Button>
            )}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadData()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Muat Ulang Data
          </Button>
        </CardContent>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void loadData()} />}

      {/* KPI Metrics Cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Memuat agregasi laporan">
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <Card key={m.label}>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-slate-500">{m.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {m.label.includes('IDR')
                    ? `Rp ${m.value.toLocaleString('id-ID')}`
                    : m.value.toLocaleString('id-ID')}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Tabel Rincian Terstruktur */}
      {!isLoading && !error && columns.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Rincian {activeMeta.title}</CardTitle>
            <CardDescription className="text-xs">
              Data terstruktur yang ikut tercetak dalam ekspor CSV/Excel dan berkas PDF resmi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Belum Ada Data Rincian"
                description="Belum ada data pendukung pada periode yang dipilih."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      {columns.map((col) => (
                        <th key={col} className="py-2 pr-3 font-semibold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cellIdx) => {
                          const isLastCol = cellIdx === row.length - 1;
                          if (isLastCol && activeSection === 'evaluasi-rekap') {
                            const variant =
                              cell === 'Aktif' ? 'success' : cell === 'Siap' ? 'info' : 'warning';
                            return (
                              <td key={cellIdx} className="py-2.5 pr-3">
                                <Badge variant={variant}>{cell}</Badge>
                              </td>
                            );
                          }
                          return (
                            <td
                              key={cellIdx}
                              className={`py-2.5 pr-3 ${cellIdx === 0 ? 'font-semibold text-slate-900' : 'text-slate-700'}`}
                            >
                              {cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Riwayat Ekspor PDF & Excel */}
      {isExportPage && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Riwayat Ekspor Laporan</CardTitle>
                <CardDescription className="text-xs">
                  Unduh ulang berkas PDF resmi atau kelola log ekspor laporan manajemen.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <Input
                    aria-label="Cari riwayat ekspor"
                    value={exportSearch}
                    onChange={(e) => setExportSearch(e.target.value)}
                    placeholder="Cari jenis/user..."
                    className="pl-8 h-8 w-44 text-xs"
                  />
                </div>
                <select
                  aria-label="Filter format ekspor"
                  value={exportFormatFilter}
                  onChange={(e) => setExportFormatFilter(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="">Semua Format</option>
                  <option value="excel">Excel</option>
                  <option value="csv">CSV</option>
                  <option value="pdf">PDF</option>
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {exportsLog.length === 0 ? (
              <EmptyState
                icon={Download}
                title="Belum Ada Riwayat Ekspor"
                description="Gunakan tombol Unduh Excel atau Unduh PDF Resmi di atas untuk membuat laporan."
              />
            ) : (
              <div className="space-y-2.5">
                {exportsLog.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{item.report_type}</div>
                      <div className="text-slate-500 mt-0.5">
                        Oleh: {item.exporter?.username || 'Admin'} · {item.row_count} baris/metrik
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{item.format.toUpperCase()}</Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Unduh PDF ${item.report_type}`}
                        onClick={() => void handleDownloadExistingPdf(item)}
                      >
                        <Printer className="h-3.5 w-3.5 mr-1" />
                        PDF
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Hapus riwayat ${item.report_type}`}
                        onClick={() =>
                          setConfirmDelete({
                            isOpen: true,
                            item,
                            isLoading: false,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, item: null, isLoading: false })}
        onConfirm={() => void handleConfirmDeleteExport()}
        title="Hapus Riwayat Ekspor Laporan"
        description="Log riwayat ekspor akan dihapus dari daftar arsip."
        affectedItemName={
          confirmDelete.item
            ? `${confirmDelete.item.report_type} (${confirmDelete.item.format.toUpperCase()})`
            : undefined
        }
        confirmLabel="Hapus Riwayat"
        variant="danger"
        isLoading={confirmDelete.isLoading}
      />
    </div>
  );
}

export function PelaporanSubmoduleWorkspace({ submoduleSlug }: PelaporanSubmoduleWorkspaceProps) {
  return (
    <PermissionGate
      permission={['reports.view', 'executive.dashboard.view', 'dashboard.executive']}
      fallback={
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
          <Lock className="mx-auto h-6 w-6 text-rose-600 mb-2" />
          <h2 className="text-sm font-bold text-slate-900">Akses Modul Pelaporan Dibatasi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Anda memerlukan izin pelaporan manajemen untuk membuka halaman ini.
          </p>
        </div>
      }
    >
      <PelaporanSubmoduleWorkspaceContent submoduleSlug={submoduleSlug} />
    </PermissionGate>
  );
}
