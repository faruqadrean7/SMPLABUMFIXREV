'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dapodikApi } from '@/features/master/dapodik-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { ArrowLeft, Upload, GitCompare, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

function DapodikReconciliationContent() {
  const searchParams = useSearchParams();
  const initialStudentId = searchParams?.get('student_id') || '';
  const queryClient = useQueryClient();

  const [selectedImportId, setSelectedImportId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'matched' | 'diff' | 'unmatched' | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compareStudentId, setCompareStudentId] = useState<string>(initialStudentId);
  const [syncFields, setSyncFields] = useState<string[]>(['nik', 'nisn', 'birth_place', 'birth_date', 'religion']);
  const [syncReason, setSyncReason] = useState('Penyelarasan data resmi Dapodik');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: importsData, isLoading: loadingImports } = useQuery({
    queryKey: ['dapodik-imports'],
    queryFn: () => dapodikApi.listImports(1),
  });

  const imports = React.useMemo(() => importsData?.data || [], [importsData?.data]);
  useEffect(() => {
    if (!selectedImportId && imports.length > 0) {
      setSelectedImportId(imports[0].id);
    }
  }, [imports, selectedImportId]);

  const { data: recon, isLoading: loadingRecon } = useQuery({
    queryKey: ['dapodik-recon', selectedImportId, statusFilter, search, page],
    queryFn: () =>
      dapodikApi.getReconciliation(selectedImportId, {
        status: statusFilter,
        q: search || undefined,
        page,
        limit: 20,
      }),
    enabled: Boolean(selectedImportId),
  });

  const { data: compareData, isLoading: loadingCompare } = useQuery({
    queryKey: ['dapodik-compare', compareStudentId, selectedImportId],
    queryFn: () => dapodikApi.compareStudent(compareStudentId, selectedImportId || undefined),
    enabled: Boolean(compareStudentId),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => dapodikApi.importFile(file),
    onSuccess: (batch) => {
      queryClient.invalidateQueries({ queryKey: ['dapodik-imports'] });
      setSelectedImportId(batch.id);
      setSelectedFile(null);
      setFeedback({
        type: 'success',
        message: `Berhasil mengimpor ${batch.total_rows} baris Dapodik (${batch.matched_rows} sesuai, ${batch.discrepancy_rows} selisih).`,
      });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', message: err.message || 'Gagal mengimpor berkas Dapodik.' });
    },
  });

  const syncSingleMutation = useMutation({
    mutationFn: (studentId: string) =>
      dapodikApi.syncStudent(studentId, {
        fields: syncFields,
        reason: syncReason,
        import_id: selectedImportId || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dapodik-recon'] });
      queryClient.invalidateQueries({ queryKey: ['dapodik-compare'] });
      setFeedback({ type: 'success', message: 'Data siswa berhasil disinkronkan dari Dapodik.' });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', message: err.message || 'Gagal menyinkronkan data siswa.' });
    },
  });

  const syncBulkMutation = useMutation({
    mutationFn: () =>
      dapodikApi.syncBulk({
        import_id: selectedImportId,
        fields: syncFields,
        reason: syncReason,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['dapodik-recon'] });
      queryClient.invalidateQueries({ queryKey: ['dapodik-imports'] });
      setFeedback({
        type: 'success',
        message: `Sinkronisasi massal selesai untuk ${res.updated_students} siswa.`,
      });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', message: err.message || 'Gagal menjalankan sinkronisasi massal.' });
    },
  });

  const toggleSyncField = (field: string) => {
    setSyncFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/master/students">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Data Siswa</span>
          </Button>
        </Link>
      </div>

      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-blue">
          Master Data • Rekonsiliasi Dapodik
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
          Impor &amp; Komparasi Data Dapodik
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Unggah berkas ekspor Dapodik (CSV/XLSX) untuk mendeteksi selisih NIK, NISN, TTL, agama, dan rombel terhadap Buku Induk portal.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border p-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Upload Dapodik */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-sm">1. Unggah Berkas Ekspor Dapodik (CSV / XLSX)</CardTitle>
          <CardDescription className="text-xs">
            Mendukung format standar &ldquo;Daftar Peserta Didik&rdquo; dari aplikasi Dapodik.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".csv,.txt,.xlsx"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="text-xs file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold"
          />
          <Button
            size="sm"
            disabled={!selectedFile || uploadMutation.isPending}
            isLoading={uploadMutation.isPending}
            onClick={() => selectedFile && uploadMutation.mutate(selectedFile)}
            className="gap-1.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Proses &amp; Rekonsiliasi</span>
          </Button>

          {imports.length > 0 && (
            <div className="ml-auto flex items-center gap-2 text-xs">
              <span className="text-slate-500">Batch Aktif:</span>
              <select
                value={selectedImportId}
                onChange={(e) => {
                  setSelectedImportId(e.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                {imports.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.source_filename} ({b.total_rows} siswa)
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ringkasan KPI & Kontrol Sinkronisasi */}
      {recon && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <p className="text-[11px] text-slate-500">Total Dapodik</p>
              <p className="text-2xl font-bold text-slate-900">{recon.import.total_rows}</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-emerald-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] text-emerald-700">Sesuai 100%</p>
              <p className="text-2xl font-bold text-emerald-800">{recon.import.matched_rows}</p>
            </CardContent>
          </Card>
          <Card className="border-amber-200 bg-amber-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] text-amber-700">Ada Selisih Data</p>
              <p className="text-2xl font-bold text-amber-800">{recon.import.discrepancy_rows}</p>
            </CardContent>
          </Card>
          <Card className="border-rose-200 bg-rose-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] text-rose-700">Hanya di Dapodik</p>
              <p className="text-2xl font-bold text-rose-800">{recon.import.unmatched_rows}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <p className="text-[11px] text-slate-500">Aktif Portal Tidak di Dapodik</p>
              <p className="text-2xl font-bold text-slate-900">
                {recon.import.summary?.portal_active_missing_in_dapodik ?? recon.portal_only_students.length}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Sinkronisasi Terpilih & Filter */}
      {recon && (
        <Card className="border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">2. Daftar Hasil Rekonsiliasi &amp; Sinkronisasi Terkontrol</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-700">Kolom disinkronkan:</span>
              {[
                { id: 'nik', label: 'NIK' },
                { id: 'nisn', label: 'NISN' },
                { id: 'full_name', label: 'Nama' },
                { id: 'birth_place', label: 'Tempat Lahir' },
                { id: 'birth_date', label: 'Tgl Lahir' },
                { id: 'religion', label: 'Agama' },
                { id: 'address', label: 'Alamat' },
              ].map((col) => (
                <label key={col.id} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncFields.includes(col.id)}
                    onChange={() => toggleSyncField(col.id)}
                  />
                  <span>{col.label}</span>
                </label>
              ))}
              <Input
                value={syncReason}
                onChange={(e) => setSyncReason(e.target.value)}
                placeholder="Alasan audit sinkronisasi..."
                className="h-8 text-xs w-60 ml-auto"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={syncFields.length === 0 || syncBulkMutation.isPending}
                isLoading={syncBulkMutation.isPending}
                onClick={() => syncBulkMutation.mutate()}
                className="h-8 text-xs gap-1"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Terapkan ke Semua Selisih</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: '', label: 'Semua' },
                  { id: 'diff', label: 'Ada Selisih' },
                  { id: 'matched', label: 'Sesuai' },
                  { id: 'unmatched', label: 'Tidak Ditemukan' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setStatusFilter(st.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full font-medium ${
                    statusFilter === st.id
                      ? 'bg-brand-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari NIPD, NISN, nama, atau rombel..."
                className="h-8 text-xs w-64 ml-auto"
              />
            </div>

            {loadingRecon ? (
              <LoadingSpinner label="Memuat rekonsiliasi..." />
            ) : recon.records.length === 0 ? (
              <EmptyState title="Tidak Ada Data" description="Tidak ada rekaman Dapodik yang sesuai filter." />
            ) : (
              <div className="overflow-x-auto border rounded-lg border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-2.5">NIPD / NISN</th>
                      <th className="p-2.5">Nama Dapodik</th>
                      <th className="p-2.5">Rombel</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Rincian Selisih</th>
                      <th className="p-2.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recon.records.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono">
                          <div>{rec.nipd || '-'}</div>
                          <div className="text-[10px] text-slate-400">{rec.nisn || '-'}</div>
                        </td>
                        <td className="p-2.5 font-medium text-slate-900">{rec.full_name}</td>
                        <td className="p-2.5">{rec.rombel_name || '-'}</td>
                        <td className="p-2.5">
                          <Badge
                            variant={
                              rec.reconcile_status === 'matched'
                                ? 'success'
                                : rec.reconcile_status === 'diff'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {rec.reconcile_status === 'matched'
                              ? 'SESUAI'
                              : rec.reconcile_status === 'diff'
                              ? 'BERBEDA'
                              : 'TIDAK DITEMUKAN'}
                          </Badge>
                        </td>
                        <td className="p-2.5 text-[11px] text-slate-600">
                          {rec.diff_fields.length === 0
                            ? '-'
                            : rec.diff_fields.map((d) => `${d.label}: ${d.portal_value} vs ${d.dapodik_value}`).join(' • ')}
                        </td>
                        <td className="p-2.5 text-right space-x-1">
                          {rec.matched_student && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] gap-1"
                              onClick={() => setCompareStudentId(rec.matched_student!.id)}
                            >
                              <GitCompare className="h-3 w-3" />
                              <span>Komparasi</span>
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Panel Komparasi Detail Per Siswa (Compare_Data) */}
      {compareStudentId && (
        <Card className="border-brand-blue/40">
          <CardHeader className="bg-blue-50/40 border-b border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm">
                  3. Lembar Komparasi Per Siswa (Buku Induk Portal vs Dapodik)
                </CardTitle>
                {compareData && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    {compareData.student.full_name} • NIPD: {compareData.student.nis} • Kelas:{' '}
                    {compareData.student.class_name || '-'}
                  </p>
                )}
              </div>
              {compareData?.dapodik_found && (
                <Button
                  size="sm"
                  onClick={() => syncSingleMutation.mutate(compareStudentId)}
                  isLoading={syncSingleMutation.isPending}
                  className="text-xs gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Sinkronkan Kolom Terpilih ke Portal</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {loadingCompare ? (
              <LoadingSpinner label="Memuat komparasi siswa..." />
            ) : !compareData ? null : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-slate-200">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Field</th>
                      <th className="p-2">Data Buku Induk Portal</th>
                      <th className="p-2">Data Dapodik</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {compareData.rows.map((r) => (
                      <tr key={r.key}>
                        <td className="p-2 font-medium text-slate-700">{r.label}</td>
                        <td className="p-2">{r.portal_value}</td>
                        <td className="p-2">{r.dapodik_value}</td>
                        <td className="p-2">
                          <Badge
                            variant={
                              r.status === 'SESUAI'
                                ? 'success'
                                : r.status === 'BERBEDA'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {r.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!loadingImports && imports.length === 0 && !compareStudentId && (
        <EmptyState
          title="Belum Ada Impor Dapodik"
          description="Unggah berkas ekspor Dapodik (CSV/XLSX) di atas untuk memulai rekonsiliasi data siswa."
        />
      )}
    </div>
  );
}

export default function DapodikReconciliationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[40vh] flex items-center justify-center">
          <LoadingSpinner label="Memuat halaman rekonsiliasi Dapodik..." />
        </div>
      }
    >
      <DapodikReconciliationContent />
    </Suspense>
  );
}
