'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentsApi } from '@/features/master/students-api';
import {
  StudentItem,
  StudentFormValues,
  StudentStatus,
  ChangeStudentStatusFormValues,
} from '@/types/master';
import { apiClient } from '@/lib/api/api-client';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { masterError } from '@/features/master/master-error';
import { StudentDialog } from '@/features/master/student-dialog';
import { StudentStatusDialog } from '@/features/master/student-status-dialog';
import { StudentDetailDialog } from '@/features/master/student-detail-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import {
  Users,
  ArrowLeft,
  Plus,
  Eye,
  Edit2,
  Trash2,
  ArrowRightLeft,
  Download,
  AlertTriangle,
  FileText,
  GitCompare,
  Upload,
  KeyRound,
} from 'lucide-react';

export default function StudentsMasterPage() {
  const queryClient = useQueryClient();

  // State Paginasi, Pencarian, Filter Dapodik & Sortir
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatus | ''>('');
  const [genderFilter, setGenderFilter] = useState<'L' | 'P' | ''>('');
  const [birthMonthFilter, setBirthMonthFilter] = useState<string>('');
  const [birthYearFilter, setBirthYearFilter] = useState<string>('');
  const [religionFilter, setReligionFilter] = useState<string>('');
  const [programFilter, setProgramFilter] = useState<string>('');
  const [livingWithFilter, setLivingWithFilter] = useState<string>('');
  const [regionScopeFilter, setRegionScopeFilter] = useState<'dalam_kota' | 'luar_kota' | ''>('');
  const [cityFilter, setCityFilter] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('');
  const [hasAccountFilter, setHasAccountFilter] = useState<'true' | 'false' | ''>('');
  const [sortBy, setSortBy] = useState<string>('full_name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // State Dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importProvisionAccounts, setImportProvisionAccounts] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [confirmBatch, setConfirmBatch] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState<{
    created_students: number;
    created_guardians: number;
    skipped_existing: number;
    credentials: Array<{ role: string; nis?: string; name: string; username: string; default_password: string }>;
  } | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [detailStudent, setDetailStudent] = useState<StudentItem | null>(null);
  const [statusStudent, setStatusStudent] = useState<StudentItem | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const listParams = {
    page,
    limit: pageSize,
    q: search || undefined,
    status: statusFilter || undefined,
    class_id: classFilter || undefined,
    has_account: hasAccountFilter || undefined,
    gender: genderFilter || undefined,
    birth_month: birthMonthFilter ? Number(birthMonthFilter) : undefined,
    birth_year: birthYearFilter ? Number(birthYearFilter) : undefined,
    religion: religionFilter || undefined,
    program_type: programFilter || undefined,
    living_with: livingWithFilter || undefined,
    region_scope: regionScopeFilter || undefined,
    city: cityFilter || undefined,
    district: districtFilter || undefined,
    sort_by: sortBy,
    sort_dir: sortDir,
  };

  const { data: classesList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['classes-lookup'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: Array<{ id: string; name: string }> }>('/classes', {
        params: { limit: 100 },
      });
      return res.data.data ?? [];
    },
  });

  // TanStack Query: List Siswa
  const {
    data: studentsData,
    isLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['students', listParams],
    queryFn: () => studentsApi.list(listParams),
  });

  // Mutasi: Tambah Siswa
  const createMutation = useMutation({
    mutationFn: (values: StudentFormValues) => studentsApi.create(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setIsCreateOpen(false);
      setErrorMessage(null);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Gagal menambahkan data siswa.');
    },
  });

  // Mutasi: Perbarui Siswa
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Partial<StudentFormValues> }) =>
      studentsApi.update(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setEditingStudent(null);
      setErrorMessage(null);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Gagal memperbarui data siswa.');
    },
  });

  // Mutasi: Ubah Status Siswa
  const statusMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ChangeStudentStatusFormValues }) =>
      studentsApi.changeStatus(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setStatusStudent(null);
      setErrorMessage(null);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Gagal mengubah status siswa.');
    },
  });

  // Mutasi: Hapus Siswa
  const deleteMutation = useMutation({
    mutationFn: (id: string) => studentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setDeletingStudent(null);
      setErrorMessage(null);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Gagal menghapus data siswa.');
    },
  });

  // Export CSV Handler (mengikuti filter & sortir Dapodik aktif)
  const handleExportCsv = async () => {
    try {
      await studentsApi.exportCsv(listParams);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal mengekspor data siswa CSV.');
    }
  };

  const hasActiveFilters = Boolean(
    statusFilter ||
      classFilter ||
      hasAccountFilter ||
      genderFilter ||
      birthMonthFilter ||
      birthYearFilter ||
      religionFilter ||
      programFilter ||
      livingWithFilter ||
      regionScopeFilter ||
      cityFilter ||
      districtFilter ||
      search
  );

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('');
    setClassFilter('');
    setHasAccountFilter('');
    setGenderFilter('');
    setBirthMonthFilter('');
    setBirthYearFilter('');
    setReligionFilter('');
    setProgramFilter('');
    setLivingWithFilter('');
    setRegionScopeFilter('');
    setCityFilter('');
    setDistrictFilter('');
    setSortBy('full_name');
    setSortDir('asc');
    setPage(1);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImportLoading(true);
    setErrorMessage(null);
    setImportResult(null);
    try {
      const res = await studentsApi.importCsv(importFile, {
        mode: 'upsert',
        provisionAccounts: importProvisionAccounts,
      });
      setImportResult(
        `Berhasil: ${res.imported} siswa baru, ${res.updated ?? 0} diperbarui, ${res.classes_assigned ?? 0} penempatan kelas, ${res.guardians_linked ?? 0} tautan ortu, ${res.accounts_created ?? 0} akun dibuat.`
      );
      if (res.credentials?.length) {
        setBatchResult({
          created_students: res.credentials.filter((item) => item.role === 'siswa').length,
          created_guardians: res.credentials.filter((item) => item.role !== 'siswa').length,
          skipped_existing: 0,
          credentials: res.credentials,
        });
      }
      setImportFile(null);
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['guardians'] });
    } catch (err) {
      setErrorMessage(masterError(err));
    } finally {
      setImportLoading(false);
    }
  };

  const handleBatchAccounts = async () => {
    setBatchLoading(true);
    setErrorMessage(null);
    try {
      const res = await studentsApi.batchProvisionAccounts({
        class_id: classFilter || undefined,
        include_guardians: true,
      });
      setConfirmBatch(false);
      setBatchResult(res);
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['guardians'] });
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Gagal membuat akun massal.');
    } finally {
      setBatchLoading(false);
    }
  };

  // Kolom DataTable
  const columns: ColumnDef<StudentItem>[] = [
    {
      key: 'nis_nisn',
      header: 'NIS / NISN',
      render: (item) => (
        <div>
          <div className="font-semibold text-slate-900 font-mono text-xs">{item.nis}</div>
          <div className="text-[11px] text-slate-400 font-mono">{item.nisn}</div>
        </div>
      ),
    },
    {
      key: 'full_name',
      header: 'Nama Siswa & Kelamin',
      render: (item) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={item.photo_file?.url || (item as any).photo_url}
            name={item.full_name}
            size="sm"
            alt={`Foto ${item.full_name}`}
          />
          <div>
            <div className="font-semibold text-slate-900">{item.full_name}</div>
            <div className="text-[11px] text-slate-400">
              {item.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
              {item.religion ? ` • ${item.religion}` : ''}
              {item.program_type ? ` • ${item.program_type.toUpperCase()}` : ''}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'region_ttl',
      header: 'Daerah & TTL (Dapodik)',
      render: (item) => {
        const displayCity = item.city || item.ktp_city || '';
        const isOutsideMalang =
          Boolean(displayCity.trim()) && !displayCity.toLowerCase().includes('kota malang');
        const birthText = item.birth_date
          ? new Date(item.birth_date).toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : '-';

        return (
          <div className="space-y-0.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-800">{displayCity || '-'}</span>
              {isOutsideMalang && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  Luar Kota
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              {item.district ? `Kec. ${item.district}` : ''}
              {item.district && item.birth_date ? ' • ' : ''}
              {item.birth_place ? `${item.birth_place}, ` : ''}
              {birthText}
            </div>
          </div>
        );
      },
    },
    {
      key: 'class',
      header: 'Rombel Saat Ini',
      render: (item) => {
        const currentClass = item.classes && item.classes.length > 0 ? item.classes[0] : null;
        return currentClass ? (
          <Badge variant="info" className="text-[11px]">
            {currentClass.name}
          </Badge>
        ) : (
          <span className="text-slate-400 text-xs italic">Belum Ada Rombel</span>
        );
      },
    },
    {
      key: 'entry_date',
      header: 'Tgl Masuk',
      render: (item) => (
        <span className="text-slate-600 text-xs">
          {item.entry_date ? new Date(item.entry_date).toLocaleDateString('id-ID') : '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (item) => {
        const badgeVariant =
          item.status === 'aktif'
            ? 'success'
            : item.status === 'lulus'
            ? 'info'
            : item.status === 'pindah'
            ? 'warning'
            : 'danger';

        return (
          <Badge variant={badgeVariant} className="text-[11px] capitalize">
            {item.status}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Link href={`/admin/master/students/${item.id}/buku-induk`}>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-slate-600 hover:text-brand-blue gap-1"
              title="Lembar Buku Induk Siswa"
            >
              <FileText className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Buku Induk</span>
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-slate-500 hover:text-brand-blue"
            title="Lihat Detail Profil Siswa"
            onClick={() => setDetailStudent(item)}
          >
            <Eye className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-slate-500 hover:text-amber-600"
            title="Ubah Status Formal"
            onClick={() => setStatusStudent(item)}
          >
            <ArrowRightLeft className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900"
            title="Edit Profil Siswa"
            onClick={() => setEditingStudent(item)}
          >
            <Edit2 className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-slate-500 hover:text-status-danger"
            title="Hapus Data Siswa"
            onClick={() => setDeletingStudent(item)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="campus-students space-y-6">
      {/* Tombol Navigasi Kembali */}
      <div className="flex items-center gap-3">
        <Link href="/admin/master">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Master Data</span>
          </Button>
        </Link>
      </div>

      {/* Header Halaman */}
      <div className="campus-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-blue">
              Master Data
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manajemen Data Siswa
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Kelola identitas induk, status kependudukan, rombel aktif, dan riwayat mutasi siswa Labschool UM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link href="/admin/master/dapodik">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs text-brand-blue border-brand-blue/30 hover:bg-blue-50"
            >
              <GitCompare className="h-4 w-4" />
              <span>Rekonsiliasi Dapodik</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setImportResult(null);
              setImportFile(null);
              setImportProvisionAccounts(false);
              setErrorMessage(null);
              setIsImportOpen(true);
            }}
            className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          >
            <Upload className="h-4 w-4" />
            <span>Upload Kelas 7/8/9 &amp; Ortu</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setErrorMessage(null);
              setConfirmBatch(true);
            }}
            disabled={batchLoading}
            className="h-9 gap-1.5 text-xs text-indigo-700 border-indigo-300 hover:bg-indigo-50"
          >
            <KeyRound className="h-4 w-4" />
            <span>{batchLoading ? 'Membuat Akun...' : 'Buat Akun Massal'}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-9 gap-1.5 text-xs text-slate-700"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-9 gap-1.5 text-xs shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Siswa Baru</span>
          </Button>
        </div>
      </div>

      {/* Banner Error jika aksi gagal */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 animate-in fade-in">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Operasi Gagal</p>
            <p className="text-[11px] text-red-700 mt-0.5">{errorMessage}</p>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter Status Bar & Domisili Cepat */}
      <div className="campus-status flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-semibold text-slate-700 shrink-0">Status:</span>
          <button
            onClick={() => {
              setStatusFilter('');
              setPage(1);
            }}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              statusFilter === ''
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua Status
          </button>
          {(
            [
              { id: 'aktif', label: 'Aktif' },
              { id: 'mutasi_keluar', label: 'Mutasi Keluar' },
              { id: 'lulus', label: 'Siswa Lulus' },
              { id: 'pindah', label: 'Pindah' },
              { id: 'keluar', label: 'Keluar' },
            ] as { id: StudentStatus; label: string }[]
          ).map((st) => (
            <button
              key={st.id}
              onClick={() => {
                setStatusFilter(st.id);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                statusFilter === st.id
                  ? 'bg-brand-blue text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700 shrink-0">Wilayah:</span>
          {[
            { id: '', label: 'Semua Daerah' },
            { id: 'dalam_kota', label: 'Dalam Kota Malang' },
            { id: 'luar_kota', label: 'Luar Kota' },
          ].map((reg) => (
            <button
              key={reg.id}
              onClick={() => {
                setRegionScopeFilter(reg.id as '' | 'dalam_kota' | 'luar_kota');
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                regionScopeFilter === reg.id
                  ? reg.id === 'luar_kota'
                    ? 'bg-amber-600 text-white'
                    : 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {reg.label}
            </button>
          ))}
        </div>
      </div>

      {/* Panel Sort By & Filter Atribut Dapodik */}
      <div className="campus-filters rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Urutkan &amp; Saring Data Dapodik
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Reset Semua Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Urutkan (Sort By)</label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="full_name">Nama Siswa</option>
              <option value="class_name">Kelas / Rombel</option>
              <option value="status">Status Siswa</option>
              <option value="city">Daerah (Kota / Kab)</option>
              <option value="district">Kecamatan</option>
              <option value="birth_month">Bulan Lahir (Jan–Des)</option>
              <option value="birth_date">Tanggal Lahir / Usia</option>
              <option value="gender">Jenis Kelamin (L/P)</option>
              <option value="religion">Agama</option>
              <option value="program_type">Program Unggulan</option>
              <option value="origin_school_name">Asal Sekolah SD/MI</option>
              <option value="nis">NIS</option>
              <option value="nisn">NISN</option>
              <option value="entry_date">Tanggal Masuk</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Arah Urutan</label>
            <select
              value={sortDir}
              onChange={(e) => {
                setSortDir(e.target.value as 'asc' | 'desc');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="asc">Naik (A-Z / Jan-Des / Terlama)</option>
              <option value="desc">Turun (Z-A / Des-Jan / Terbaru)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Jenis Kelamin</label>
            <select
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value as 'L' | 'P' | '');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua (L &amp; P)</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Bulan Lahir</label>
            <select
              value={birthMonthFilter}
              onChange={(e) => {
                setBirthMonthFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua Bulan</option>
              <option value="1">1. Januari</option>
              <option value="2">2. Februari</option>
              <option value="3">3. Maret</option>
              <option value="4">4. April</option>
              <option value="5">5. Mei</option>
              <option value="6">6. Juni</option>
              <option value="7">7. Juli</option>
              <option value="8">8. Agustus</option>
              <option value="9">9. September</option>
              <option value="10">10. Oktober</option>
              <option value="11">11. November</option>
              <option value="12">12. Desember</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Tahun Lahir</label>
            <input
              type="number"
              min={1995}
              max={2030}
              placeholder="Contoh: 2012"
              value={birthYearFilter}
              onChange={(e) => {
                setBirthYearFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Agama</label>
            <select
              value={religionFilter}
              onChange={(e) => {
                setReligionFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua Agama</option>
              <option value="Islam">Islam</option>
              <option value="Kristen">Kristen</option>
              <option value="Katolik">Katolik</option>
              <option value="Hindu">Hindu</option>
              <option value="Buddha">Buddha</option>
              <option value="Konghucu">Konghucu</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Program</label>
            <select
              value={programFilter}
              onChange={(e) => {
                setProgramFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua Program</option>
              <option value="reguler">Reguler</option>
              <option value="tahfidz">Tahfidz</option>
              <option value="icp">ICP</option>
              <option value="inklusi">Inklusi</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Tinggal Bersama</label>
            <select
              value={livingWithFilter}
              onChange={(e) => {
                setLivingWithFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua</option>
              <option value="Orang Tua">Orang Tua</option>
              <option value="Wali">Wali</option>
              <option value="Asrama">Asrama / Pondok</option>
              <option value="Kost">Kost</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Kelas (7/8/9)</label>
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua Kelas</option>
              {classesList.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Akun Portal</label>
            <select
              value={hasAccountFilter}
              onChange={(e) => {
                setHasAccountFilter(e.target.value as 'true' | 'false' | '');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Semua Akun</option>
              <option value="true">Sudah Punya Akun</option>
              <option value="false">Belum Punya Akun</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Kota / Kabupaten</label>
            <input
              type="text"
              placeholder="Contoh: Kabupaten Malang, Kota Batu, Surabaya"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Kecamatan</label>
            <input
              type="text"
              placeholder="Contoh: Kromengan, Lowokwaru, Klojen"
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Tabel Data Siswa */}
      <DataTable<StudentItem>
        columns={columns}
        data={studentsData?.data || []}
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        error={queryError ? 'Gagal memuat daftar siswa dari server API.' : null}
        onRetry={() => refetch()}
        searchable={true}
        searchPlaceholder="Cari berdasarkan NIS, NISN, atau Nama Siswa..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        pagination={
          studentsData?.meta
            ? {
                page: studentsData.meta.page,
                limit: studentsData.meta.limit,
                total: studentsData.meta.total,
                totalPages: studentsData.meta.totalPages,
              }
            : undefined
        }
        onPageChange={(newPage) => setPage(newPage)}
        emptyTitle="Tidak Ada Siswa Terdaftar"
        emptyDescription="Belum ada data siswa yang cocok dengan filter atau kueri pencarian Anda."
        emptyActionLabel="Daftarkan Siswa Sekarang"
        onEmptyAction={() => setIsCreateOpen(true)}
      />

      {/* Dialog Pendaftaran Siswa Baru */}
      <StudentDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={async (values) => {
          await createMutation.mutateAsync(values);
        }}
        isLoading={createMutation.isPending}
      />

      {/* Dialog Edit Profil Siswa */}
      <StudentDialog
        isOpen={!!editingStudent}
        onClose={() => setEditingStudent(null)}
        initialData={editingStudent}
        onSubmit={async (_, values) => {
          if (editingStudent) {
            await updateMutation.mutateAsync({ id: editingStudent.id, values });
          }
        }}
        isLoading={updateMutation.isPending}
      />

      {/* Dialog Detail Profil Siswa */}
      <StudentDetailDialog
        isOpen={!!detailStudent}
        onClose={() => setDetailStudent(null)}
        student={detailStudent}
      />

      {/* Dialog Ubah Status Formal Siswa */}
      <StudentStatusDialog
        isOpen={!!statusStudent}
        onClose={() => setStatusStudent(null)}
        student={statusStudent}
        onSubmit={async (values) => {
          if (statusStudent) {
            await statusMutation.mutateAsync({ id: statusStudent.id, values });
          }
        }}
        isLoading={statusMutation.isPending}
      />

      <ConfirmDialog
        isOpen={confirmBatch}
        onClose={() => setConfirmBatch(false)}
        onConfirm={handleBatchAccounts}
        title="Buat akun siswa dan wali?"
        description={classFilter
          ? 'Akun dibuat untuk semua siswa aktif di kelas yang dipilih beserta wali mereka. Filter lain tidak berlaku. Akun lama tetap dipertahankan.'
          : 'Akun dibuat untuk seluruh siswa aktif di sekolah beserta wali mereka, termasuk yang tidak tampil di halaman ini. Akun lama tetap dipertahankan.'}
        confirmLabel="Buat akun"
        variant="primary"
        isLoading={batchLoading}
        error={errorMessage}
      />

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        isOpen={!!deletingStudent}
        onClose={() => setDeletingStudent(null)}
        onConfirm={() => {
          if (deletingStudent) {
            deleteMutation.mutate(deletingStudent.id);
          }
        }}
        title="Hapus Data Siswa?"
        description="Data siswa akan diarsipkan secara soft-delete dan seluruh penugasan kelas aktifnya akan dinonaktifkan."
        affectedItemName={deletingStudent?.full_name}
        confirmLabel="Ya, Hapus Data"
        variant="danger"
        isLoading={deleteMutation.isPending}
        error={errorMessage}
      />

      {/* Modal Upload Data Siswa Kelas 7/8/9 & Orang Tua Anti-Konflik */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-xl bg-white p-5 shadow-elevated border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Impor siswa dan wali dari CSV
              </h3>
              <button
                type="button"
                disabled={importLoading} onClick={() => setIsImportOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Isi NIS, NISN, NIK, nama lengkap, jenis kelamin, tempat dan tanggal lahir, serta tanggal masuk.
              Gunakan format tanggal DD-MM-YYYY atau YYYY-MM-DD dan simpan nomor identitas sebagai teks agar angka nol di depan tetap ada.
              Data lama hanya dilengkapi jika ketiga nomor identitas cocok. Kolom kelas mengacu pada tahun ajaran aktif dan dapat membuat rombel baru.
            </p>

            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 border border-slate-200">
              <span className="text-xs text-slate-700 font-medium">Unduh template kolom resmi CSV:</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => studentsApi.downloadImportTemplate()}
                className="h-8 text-xs gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Template CSV
              </Button>
            </div>

            {errorMessage && (
              <div role="alert" className="max-h-44 overflow-auto whitespace-pre-line rounded-lg bg-red-50 p-3 text-xs text-red-800">{errorMessage}</div>
            )}
            {importResult && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                {importResult}
              </div>
            )}

            <form onSubmit={handleImportSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pilih Berkas CSV</label>
                <input
                  type="file"
                  key={importResult ?? "pilih"}
                  disabled={importLoading}
                  accept=".csv,text/csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold"
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={importLoading}
                  checked={importProvisionAccounts}
                  onChange={(e) => setImportProvisionAccounts(e.target.checked)}
                />
                <span>Sekaligus buat akun login untuk siswa &amp; wali yang belum punya akun</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" disabled={importLoading} onClick={() => setIsImportOpen(false)}>
                  Tutup
                </Button>
                <Button type="submit" size="sm" disabled={importLoading || !importFile}>
                  {importLoading ? 'Mengunggah...' : 'Impor data'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hasil Batch Provisioning Akun */}
      {batchResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-xl bg-white p-5 shadow-elevated border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Hasil Pembuatan Akun Massal</h3>
              <button
                type="button"
                onClick={() => setBatchResult(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-emerald-50 p-3 border border-emerald-200">
                <div className="text-lg font-bold text-emerald-700">{batchResult.created_students}</div>
                <div className="text-[11px] text-emerald-800">Akun Siswa Baru</div>
              </div>
              <div className="rounded-lg bg-blue-50 p-3 border border-blue-200">
                <div className="text-lg font-bold text-blue-700">{batchResult.created_guardians}</div>
                <div className="text-[11px] text-blue-800">Akun Wali Baru</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-lg font-bold text-slate-700">{batchResult.skipped_existing}</div>
                <div className="text-[11px] text-slate-600">Sudah Punya Akun</div>
              </div>
            </div>
            <p className="text-xs text-slate-700">Kata sandi sementara tampil sekali. Serahkan secara pribadi kepada masing-masing pemilik akun sebelum menutup jendela ini.</p>
            {batchResult.credentials.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2 text-xs space-y-1">
                {batchResult.credentials.map((c, idx) => (
                  <div key={idx} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-0">
                    <span>
                      <strong>{c.role}</strong> — {c.name}
                    </span>
                    <details className="text-right">
                      <summary className="cursor-pointer text-blue-700">{c.username} · Lihat sandi</summary>
                      <span className="font-mono text-slate-700">{c.default_password}</span>
                    </details>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setBatchResult(null)}>
                Selesai
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
