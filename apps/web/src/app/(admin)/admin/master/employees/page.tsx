'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmployeeDetailPayload, EmployeeFormValues, employeesApi } from '@/features/master/employees-api';
import { EmployeeDialog } from '@/features/master/employee-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { toast } from '@/components/ui/toast';
import { ArrowLeft, Users, BarChart3, Award, FileText, Search, Plus, Edit2, Trash2 } from 'lucide-react';

export default function EmployeesMasterPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'database' | 'statistik' | 'rekap_sk'>('database');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusUpt, setStatusUpt] = useState('');
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeDetailPayload | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<{ id: string; full_name: string } | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const invalidateEmployees = () => {
    queryClient.invalidateQueries({ queryKey: ['employees-list'] });
    queryClient.invalidateQueries({ queryKey: ['employees-statistics'] });
    queryClient.invalidateQueries({ queryKey: ['employees-rekap-sk'] });
  };

  const createMutation = useMutation({
    mutationFn: (values: EmployeeFormValues) => employeesApi.create(values),
    onSuccess: () => {
      invalidateEmployees();
      setIsCreateOpen(false);
      toast.success('Data pegawai baru berhasil disimpan.');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menambahkan pegawai.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EmployeeFormValues }) =>
      employeesApi.update(id, values),
    onSuccess: () => {
      invalidateEmployees();
      setEditingEmployee(null);
      toast.success('Data pegawai berhasil diperbarui.');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui data pegawai.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => employeesApi.delete(id),
    onSuccess: () => {
      invalidateEmployees();
      setDeletingEmployee(null);
      toast.success('Data pegawai berhasil dihapus.');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus data pegawai.');
    },
  });

  const handleOpenEdit = async (id: string) => {
    try {
      setLoadingDetailId(id);
      const detail = await employeesApi.get(id);
      setEditingEmployee(detail);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat detail pegawai.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const { data: listData, isLoading: loadingList } = useQuery({
    queryKey: ['employees-list', search, category, statusUpt, page],
    queryFn: () =>
      employeesApi.list({
        page,
        limit: 25,
        q: search || undefined,
        category: category || undefined,
        status_upt: statusUpt || undefined,
      }),
  });

  const { data: statsData, isLoading: loadingStats } = useQuery({
    queryKey: ['employees-statistics'],
    queryFn: () => employeesApi.getStatistics(),
    enabled: activeTab === 'statistik',
  });

  const { data: rekapData, isLoading: loadingRekap } = useQuery({
    queryKey: ['employees-rekap-sk'],
    queryFn: () => employeesApi.getRekapSk(),
    enabled: activeTab === 'rekap_sk',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href="/admin/master">
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Master Data</span>
            </Button>
          </Link>
          <Link href="/admin/master/teachers">
            <Button variant="outline" size="sm" className="h-8 text-xs">
              Manajemen Akun &amp; JJM Guru
            </Button>
          </Link>
        </div>
        <Button
          size="sm"
          onClick={() => setIsCreateOpen(true)}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Pegawai</span>
        </Button>
      </div>

      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-blue">
          Master Data • Kepegawaian Terpadu
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
          Buku Induk, Statistik &amp; SK Kepegawaian
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Basis data terpadu seluruh pendidik dan tenaga kependidikan (identitas, riwayat pendidikan, SK 5 tingkatan, sertifikasi, dan keluarga).
        </p>
      </div>

      {listData && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <p className="text-[11px] text-slate-500">Total Pegawai Aktif</p>
              <p className="text-2xl font-bold text-slate-900">{listData.summary.total}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {listData.summary.male} L • {listData.summary.female} P
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <p className="text-[11px] text-slate-500">Status GT/PT (Tetap)</p>
              <p className="text-2xl font-bold text-brand-blue">{listData.summary.gt_pt_count}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {listData.summary.non_tetap_count} Non-GT/PT
              </p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-emerald-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] text-emerald-700">Sertifikasi Pendidik</p>
              <p className="text-2xl font-bold text-emerald-800">{listData.summary.certified_count}</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                {listData.summary.certified_pct}% tersertifikasi
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <p className="text-[11px] text-slate-500">Rasio Gender</p>
              <p className="text-lg font-bold text-slate-900">
                {listData.summary.total > 0 ? Math.round((listData.summary.male / listData.summary.total) * 100) : 0}% L /{' '}
                {listData.summary.total > 0 ? Math.round((listData.summary.female / listData.summary.total) * 100) : 0}% P
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Navigasi */}
      <div className="flex flex-wrap border-b border-slate-200 bg-white px-4 rounded-xl gap-2 shadow-2xs">
        <button
          onClick={() => setActiveTab('database')}
          className={`py-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'database'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Master Database Pegawai</span>
        </button>

        <button
          onClick={() => setActiveTab('statistik')}
          className={`py-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'statistik'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          <span>Statistik Kepegawaian</span>
        </button>

        <button
          onClick={() => setActiveTab('rekap_sk')}
          className={`py-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'rekap_sk'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Award className="h-4 w-4" />
          <span>Rekap SK GT-PT</span>
        </button>
      </div>

      {/* TAB 1: MASTER DATABASE PEGAWAI */}
      {activeTab === 'database' && (
        <Card className="border-slate-200">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama, jabatan, NIP, NIY, atau NUPTK..."
                  className="h-8 text-xs max-w-sm"
                />
              </div>

              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="">Semua Kategori</option>
                <option value="guru_kepsek">Guru &amp; Kepala Sekolah</option>
                <option value="ktu">Kepala Tata Usaha (KTU)</option>
                <option value="tendik">Pegawai Non Guru / Tendik</option>
              </select>

              <select
                value={statusUpt}
                onChange={(e) => {
                  setStatusUpt(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="">Semua Status UPT</option>
                <option value="GT/PT">GT/PT</option>
                <option value="GTT/PTT">GTT/PTT</option>
                <option value="CGTT/CPTT">CGTT/CPTT</option>
                <option value="CGT/CPT">CGT/CPT</option>
                <option value="Kontrak">Kontrak</option>
              </select>
            </div>
          </CardHeader>

          <CardContent className="p-0 overflow-x-auto">
            {loadingList ? (
              <div className="p-8 flex justify-center">
                <LoadingSpinner label="Memuat database pegawai..." />
              </div>
            ) : !listData || listData.data.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Belum Ada Data Pegawai"
                  description="Belum ada profil kepegawaian yang sesuai filter."
                />
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2.5">Nama Lengkap &amp; Gelar</th>
                    <th className="p-2.5">L/P &amp; Usia</th>
                    <th className="p-2.5">Pendidikan</th>
                    <th className="p-2.5">Status Dapodik / UPT</th>
                    <th className="p-2.5">Jabatan / Tugas</th>
                    <th className="p-2.5">TMT &amp; Masa Kerja</th>
                    <th className="p-2.5">Sertifikasi</th>
                    <th className="p-2.5 text-right">Buku Induk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {listData.data.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-900">{emp.full_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {emp.niy_nigk || emp.nuptk || emp.nip || '-'}
                        </div>
                      </td>
                      <td className="p-2.5">
                        {emp.gender} • {emp.age ? `${emp.age} Th` : '-'}
                      </td>
                      <td className="p-2.5">{emp.latest_education || '-'}</td>
                      <td className="p-2.5">
                        <div className="font-medium">{emp.status_upt || '-'}</div>
                        <div className="text-[11px] text-slate-500">{emp.status_dapodik || '-'}</div>
                      </td>
                      <td className="p-2.5">{emp.job_title || '-'}</td>
                      <td className="p-2.5">
                        <div>{emp.tmt_entry || '-'}</div>
                        <div className="text-[11px] text-slate-500">
                          {emp.tenure_years !== null && emp.tenure_years !== undefined ? `${emp.tenure_years} Th` : '-'}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <Badge variant={emp.is_certified ? 'success' : 'outline'}>
                          {emp.is_certified ? 'Sudah' : 'Belum'}
                        </Badge>
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link href={`/admin/master/employees/${emp.id}/buku-induk`}>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1">
                              <FileText className="h-3 w-3" />
                              <span>Buku Induk</span>
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(emp.id)}
                            isLoading={loadingDetailId === emp.id}
                            className="h-7 px-2 text-[11px] gap-1"
                            title="Edit Data Pegawai"
                          >
                            <Edit2 className="h-3 w-3" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDeletingEmployee({ id: emp.id, full_name: emp.full_name })}
                            className="h-7 px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700"
                            title="Hapus Pegawai"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 2: STATISTIK KEPEGAWAIAN */}
      {activeTab === 'statistik' && (
        <div className="space-y-4">
          {loadingStats || !statsData ? (
            <LoadingSpinner label="Menghitung statistik kepegawaian..." />
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="border-slate-200">
                  <CardContent className="p-4">
                    <p className="text-[11px] text-slate-500">Rata-rata Usia</p>
                    <p className="text-2xl font-bold text-slate-900">{statsData.kpi.avg_age} Tahun</p>
                    <p className="text-[10px] text-slate-400">
                      Rentang: {statsData.kpi.min_age} – {statsData.kpi.max_age} Th
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-slate-200">
                  <CardContent className="p-4">
                    <p className="text-[11px] text-slate-500">Rata-rata Masa Kerja</p>
                    <p className="text-2xl font-bold text-brand-blue">{statsData.kpi.avg_tenure_years} Tahun</p>
                    <p className="text-[10px] text-slate-400">
                      Rentang: {statsData.kpi.min_tenure_years} – {statsData.kpi.max_tenure_years} Th
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-slate-200">
                  <CardContent className="p-4">
                    <p className="text-[11px] text-slate-500">Pegawai Tersertifikasi</p>
                    <p className="text-2xl font-bold text-emerald-700">{statsData.kpi.certified_count}</p>
                  </CardContent>
                </Card>
                <Card className="border-slate-200">
                  <CardContent className="p-4">
                    <p className="text-[11px] text-slate-500">Status GT/PT vs Non-Tetap</p>
                    <p className="text-lg font-bold text-slate-900">
                      {statsData.kpi.gt_pt_count} / {statsData.kpi.non_tetap_count}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Ringkasan Usia, Masa Kerja, & Pendidikan */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card className="border-slate-200">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Ringkasan Rentang Usia</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-y border-slate-200">
                        <tr>
                          <th className="p-2">Rentang Usia</th>
                          <th className="p-2 text-center">L</th>
                          <th className="p-2 text-center">P</th>
                          <th className="p-2 text-center">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {statsData.age_brackets.map((b: string) => (
                          <tr key={b}>
                            <td className="p-2">{b}</td>
                            <td className="p-2 text-center">{statsData.age_summary[b]?.L ?? 0}</td>
                            <td className="p-2 text-center">{statsData.age_summary[b]?.P ?? 0}</td>
                            <td className="p-2 text-center font-bold">{statsData.age_summary[b]?.total ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card className="border-slate-200">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Ringkasan Masa Kerja</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-y border-slate-200">
                        <tr>
                          <th className="p-2">Masa Kerja</th>
                          <th className="p-2 text-center">L</th>
                          <th className="p-2 text-center">P</th>
                          <th className="p-2 text-center">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {statsData.tenure_brackets.map((b: string) => (
                          <tr key={b}>
                            <td className="p-2">{b}</td>
                            <td className="p-2 text-center">{statsData.tenure_summary[b]?.L ?? 0}</td>
                            <td className="p-2 text-center">{statsData.tenure_summary[b]?.P ?? 0}</td>
                            <td className="p-2 text-center font-bold">{statsData.tenure_summary[b]?.total ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card className="border-slate-200">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Ringkasan Pendidikan Terakhir</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-y border-slate-200">
                        <tr>
                          <th className="p-2">Jenjang</th>
                          <th className="p-2 text-center">L</th>
                          <th className="p-2 text-center">P</th>
                          <th className="p-2 text-center">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {statsData.education_brackets.map((b: string) => (
                          <tr key={b}>
                            <td className="p-2">{b}</td>
                            <td className="p-2 text-center">{statsData.education_summary[b]?.L ?? 0}</td>
                            <td className="p-2 text-center">{statsData.education_summary[b]?.P ?? 0}</td>
                            <td className="p-2 text-center font-bold">{statsData.education_summary[b]?.total ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: REKAP SK GT-PT */}
      {activeTab === 'rekap_sk' && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-sm">Rekapitulasi SK &amp; Masa Kerja GT/PT</CardTitle>
            {rekapData && (
              <CardDescription className="text-xs">
                Total Pegawai: {rekapData.summary.total_employees} • Status GT/PT: {rekapData.summary.gt_pt_count} • Ada SK GT/PT: {rekapData.summary.with_sk_count} • Belum Ada SK: {rekapData.summary.without_sk_count}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {loadingRekap || !rekapData ? (
              <div className="p-6 flex justify-center">
                <LoadingSpinner label="Memuat rekap SK GT/PT..." />
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="p-2.5">No</th>
                    <th className="p-2.5">Nama Lengkap &amp; Gelar</th>
                    <th className="p-2.5">Status UPT</th>
                    <th className="p-2.5">Nomor SK GT/PT</th>
                    <th className="p-2.5">Tanggal SK GT/PT</th>
                    <th className="p-2.5 text-center">Masa Kerja</th>
                    <th className="p-2.5">Durasi Menjadi GT/PT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rekapData.rows.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2.5 text-slate-500">{r.no}</td>
                      <td className="p-2.5 font-semibold text-slate-900">{r.full_name}</td>
                      <td className="p-2.5">{r.status_upt}</td>
                      <td className="p-2.5 font-mono">
                        {r.has_sk ? r.sk_number : <Badge variant="warning">Belum Ada SK</Badge>}
                      </td>
                      <td className="p-2.5">{r.sk_date}</td>
                      <td className="p-2.5 text-center">{r.tenure_years ?? '-'} Th</td>
                      <td className="p-2.5">{r.gt_pt_duration_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
      <EmployeeDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={async (values) => {
          await createMutation.mutateAsync(values);
        }}
        isLoading={createMutation.isPending}
      />

      <EmployeeDialog
        isOpen={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        onSubmit={async (values) => {
          if (!editingEmployee) return;
          await updateMutation.mutateAsync({ id: editingEmployee.id, values });
        }}
        initialData={editingEmployee}
        isLoading={updateMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEmployee)}
        onClose={() => setDeletingEmployee(null)}
        onConfirm={async () => {
          if (!deletingEmployee) return;
          await deleteMutation.mutateAsync(deletingEmployee.id);
        }}
        title="Hapus Data Pegawai"
        description="Pegawai yang dihapus akan dinonaktifkan dari Buku Induk aktif."
        affectedItemName={deletingEmployee?.full_name}
        confirmLabel="Hapus Pegawai"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
