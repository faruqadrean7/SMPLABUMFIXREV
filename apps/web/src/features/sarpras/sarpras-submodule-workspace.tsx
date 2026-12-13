'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  sarprasApi,
  SarprasAssetItem,
  SarprasAssetLoan,
  SarprasAssetMovement,
  SarprasCondition,
  SarprasConditionReport,
  SarprasDisposal,
  SarprasMasterRoom,
  SarprasProcurement,
  SarprasProcurementStatus,
  SarprasRoomItem,
  SarprasRoomType,
} from '@/features/sarpras/sarpras-api';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Edit2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';

const SARPRAS_ASSET_PERMISSION = 'facility.asset.manage';

const ASSET_CATEGORY_DEFAULT: Record<string, string> = {
  'perangkat-it': 'Perangkat IT',
  'meja-kursi': 'Meja & Kursi',
  'peralatan-olahraga': 'Peralatan Olahraga',
  'peralatan-kantor': 'Peralatan Kantor & ATK',
};

const CONDITION_LABELS: Record<SarprasCondition, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
};

function conditionBadgeVariant(cond?: string): 'success' | 'warning' | 'danger' | 'outline' {
  if (cond === 'baik') return 'success';
  if (cond === 'rusak_ringan') return 'warning';
  if (cond === 'rusak_berat') return 'danger';
  return 'outline';
}

function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string } }; message?: string };
    return maybe.response?.data?.message || maybe.message || fallback;
  }
  return fallback;
}

type DeleteTarget =
  | { kind: 'room'; id: string; label: string }
  | { kind: 'asset'; id: string; label: string }
  | { kind: 'loan'; id: string; label: string }
  | { kind: 'movement'; id: string; label: string }
  | { kind: 'procurement'; id: string; label: string }
  | { kind: 'disposal'; id: string; label: string };

export function SarprasSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const submoduleMeta = ECOSYSTEM_MODULES.sarpras?.submodules?.[submoduleSlug];

  const isRoom = ['inventaris-ruangan', 'gedung-bangunan', 'ruang-kelas', 'laboratorium'].includes(submoduleSlug);
  const isAssetCategory = ['perangkat-it', 'meja-kursi', 'peralatan-olahraga', 'peralatan-kantor'].includes(submoduleSlug);
  const isWritable =
    isRoom ||
    isAssetCategory ||
    ['peminjaman-pengembalian', 'pemindahan-aset', 'pengadaan-barang', 'penghapusan-penyusutan'].includes(
      submoduleSlug
    );

  const roomType: SarprasRoomType =
    submoduleSlug === 'gedung-bangunan'
      ? 'gedung'
      : submoduleSlug === 'ruang-kelas'
        ? 'kelas'
        : submoduleSlug === 'laboratorium'
          ? 'laboratorium'
          : 'ruangan';

  const [rooms, setRooms] = useState<SarprasRoomItem[]>([]);
  const [masterRooms, setMasterRooms] = useState<SarprasMasterRoom[]>([]);
  const [assets, setAssets] = useState<SarprasAssetItem[]>([]);
  const [loans, setLoans] = useState<SarprasAssetLoan[]>([]);
  const [movements, setMovements] = useState<SarprasAssetMovement[]>([]);
  const [procurements, setProcurements] = useState<SarprasProcurement[]>([]);
  const [disposals, setDisposals] = useState<SarprasDisposal[]>([]);
  const [report, setReport] = useState<SarprasConditionReport>({
    assets_total: 0,
    assets_good: 0,
    assets_minor_damaged: 0,
    assets_heavy_damaged: 0,
    assets_damaged: 0,
    rooms_total: 0,
    active_loans: 0,
    procurements_pending: 0,
    by_category: [],
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Edit / Delete tracking
  const [editingRoom, setEditingRoom] = useState<SarprasRoomItem | null>(null);
  const [editingAsset, setEditingAsset] = useState<SarprasAssetItem | null>(null);
  const [editingProcurement, setEditingProcurement] = useState<SarprasProcurement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form states
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [picOrBrand, setPicOrBrand] = useState('');
  const [roomId, setRoomId] = useState('');
  const [conditionVal, setConditionVal] = useState<SarprasCondition>('baik');
  const [disposalType, setDisposalType] = useState<'penyusutan' | 'penghapusan'>('penyusutan');
  const [numA, setNumA] = useState('');
  const [numB, setNumB] = useState('');
  const [notesVal, setNotesVal] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const resetFormState = useCallback(() => {
    setFieldA('');
    setFieldB('');
    setFieldC('');
    setPicOrBrand('');
    setRoomId('');
    setConditionVal('baik');
    setDisposalType('penyusutan');
    setNumA('');
    setNumB('');
    setNotesVal('');
    setDateVal(new Date().toISOString().slice(0, 10));
    setEditingRoom(null);
    setEditingAsset(null);
    setEditingProcurement(null);
  }, []);

  // Reset form & filter states whenever submodule changes
  useEffect(() => {
    setShowForm(false);
    setError(null);
    setNotice(null);
    setSearchQuery('');
    setConditionFilter('');
    setStatusFilter('');
    resetFormState();
  }, [submoduleSlug, resetFormState]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const search = searchQuery.trim() || undefined;
      if (submoduleSlug === 'laporan-kondisi-aset') {
        setReport(await sarprasApi.getConditionReport());
      } else if (isRoom) {
        setRooms(
          await sarprasApi.listRooms({
            room_type: submoduleSlug === 'inventaris-ruangan' ? undefined : roomType,
            search,
            condition: conditionFilter || undefined,
          })
        );
      } else if (isAssetCategory) {
        const [assetRows, roomOptions] = await Promise.all([
          sarprasApi.listAssets({
            category: submoduleSlug,
            search,
            condition: conditionFilter || undefined,
          }),
          sarprasApi.listMasterRooms(),
        ]);
        setAssets(assetRows);
        setMasterRooms(roomOptions);
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        setLoans(
          await sarprasApi.listLoans({
            search,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'pemindahan-aset') {
        const [movementRows, roomOptions] = await Promise.all([
          sarprasApi.listMovements({ search }),
          sarprasApi.listMasterRooms(),
        ]);
        setMovements(movementRows);
        setMasterRooms(roomOptions);
      } else if (submoduleSlug === 'pengadaan-barang') {
        setProcurements(
          await sarprasApi.listProcurements({
            search,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'penghapusan-penyusutan') {
        setDisposals(
          await sarprasApi.listDisposals({
            search,
            action_type: statusFilter || undefined,
          })
        );
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memuat data Sarpras.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, isRoom, isAssetCategory, roomType, searchQuery, conditionFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleStartEditRoom(r: SarprasRoomItem) {
    setEditingRoom(r);
    setShowForm(true);
    setFieldA(r.code);
    setFieldB(r.name);
    setFieldC(r.building_name ?? '');
    setPicOrBrand(r.pic_name ?? '');
    setConditionVal(r.condition ?? 'baik');
    setNumA(String(r.capacity ?? 32));
  }

  function handleStartEditAsset(a: SarprasAssetItem) {
    setEditingAsset(a);
    setShowForm(true);
    setFieldA(a.asset_code);
    setFieldB(a.name);
    setFieldC(a.model ?? '');
    setPicOrBrand(a.brand ?? '');
    setRoomId(a.room_id ?? '');
    setConditionVal(a.asset_condition ?? 'baik');
    setNotesVal(a.notes ?? '');
  }

  function handleStartEditProcurement(p: SarprasProcurement) {
    setEditingProcurement(p);
    setShowForm(true);
    setFieldA(p.item_name);
    setFieldB(p.category);
    setNumA(String(p.quantity));
    setNumB(String(p.estimated_cost));
  }

  async function handleAdvanceProcurement(p: SarprasProcurement, nextStatus: SarprasProcurementStatus) {
    setError(null);
    setNotice(null);
    try {
      await sarprasApi.updateProcurement(p.id, { status: nextStatus });
      setNotice(`Status pengadaan "${p.item_name}" diperbarui menjadi ${nextStatus}.`);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memperbarui status pengadaan.'));
    }
  }

  async function handleReturnLoan(loan: SarprasAssetLoan) {
    setError(null);
    setNotice(null);
    try {
      await sarprasApi.returnLoan(loan.id);
      setNotice(`Barang "${loan.asset_name}" berhasil dikembalikan.`);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memproses pengembalian barang.'));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (isRoom) {
        if (editingRoom) {
          await sarprasApi.updateRoom(editingRoom.id, {
            code: fieldA,
            name: fieldB,
            room_type: roomType,
            building_name: fieldC || null,
            pic_name: picOrBrand || null,
            condition: conditionVal,
            capacity: Number(numA || 32),
          });
          setNotice('Data ruangan / gedung berhasil diperbarui.');
        } else {
          await sarprasApi.createRoom({
            code: fieldA,
            name: fieldB,
            room_type: roomType,
            building_name: fieldC || undefined,
            pic_name: picOrBrand || undefined,
            condition: conditionVal,
            capacity: Number(numA || 32),
          });
          setNotice('Data ruangan / gedung berhasil disimpan.');
        }
      } else if (isAssetCategory) {
        const defaultCat = ASSET_CATEGORY_DEFAULT[submoduleSlug] ?? 'Umum';
        if (editingAsset) {
          await sarprasApi.updateAsset(editingAsset.id, {
            asset_code: fieldA || undefined,
            name: fieldB,
            category: defaultCat,
            brand: picOrBrand || null,
            model: fieldC || null,
            room_id: roomId || null,
            asset_condition: conditionVal,
            notes: notesVal || null,
          });
          setNotice('Data aset kategori berhasil diperbarui.');
        } else {
          await sarprasApi.createAsset({
            asset_code: fieldA || undefined,
            name: fieldB,
            category: defaultCat,
            brand: picOrBrand || undefined,
            model: fieldC || undefined,
            room_id: roomId || undefined,
            asset_condition: conditionVal,
            acquired_at: dateVal,
            notes: notesVal || undefined,
          });
          setNotice('Aset baru berhasil ditambahkan.');
        }
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        await sarprasApi.createLoan({
          asset_name: fieldA,
          borrower_name: fieldB,
          quantity: Number(numA || 1),
          loan_date: dateVal,
        });
        setNotice('Peminjaman barang berhasil dicatat.');
      } else if (submoduleSlug === 'pemindahan-aset') {
        await sarprasApi.createMovement({
          asset_code: picOrBrand || undefined,
          asset_name: fieldA,
          from_location: fieldB,
          to_location: fieldC || 'Ruang Baru',
          to_room_id: roomId || undefined,
          moved_date: dateVal,
          pic_name: notesVal || undefined,
        });
        setNotice('Mutasi / pemindahan aset berhasil dicatat.');
      } else if (submoduleSlug === 'pengadaan-barang') {
        if (editingProcurement) {
          await sarprasApi.updateProcurement(editingProcurement.id, {
            item_name: fieldA,
            category: fieldB || 'Umum',
            quantity: Number(numA || 1),
            estimated_cost: Number(numB || 0),
          });
          setNotice('Usulan pengadaan berhasil diperbarui.');
        } else {
          await sarprasApi.createProcurement({
            item_name: fieldA,
            category: fieldB || 'Umum',
            quantity: Number(numA || 1),
            estimated_cost: Number(numB || 0),
          });
          setNotice('Usulan pengadaan berhasil diajukan.');
        }
      } else if (submoduleSlug === 'penghapusan-penyusutan') {
        const acq = Number(numB || 0);
        const book = Number(numA || 0);
        if (acq > 0 && book > acq) {
          setError('Nilai buku tidak boleh melebihi nilai perolehan.');
          setSubmitting(false);
          return;
        }
        await sarprasApi.createDisposal({
          asset_code: fieldB || undefined,
          asset_name: fieldA,
          action_type: disposalType,
          effective_date: dateVal,
          acquisition_value: acq,
          book_value: book,
          reason: notesVal || undefined,
        });
        setNotice('Catatan penyusutan / penghapusan aset berhasil disimpan.');
      }

      resetFormState();
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menyimpan data Sarpras.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      if (deleteTarget.kind === 'room') {
        await sarprasApi.deleteRoom(deleteTarget.id);
      } else if (deleteTarget.kind === 'asset') {
        await sarprasApi.deleteAsset(deleteTarget.id);
      } else if (deleteTarget.kind === 'loan') {
        await sarprasApi.deleteLoan(deleteTarget.id);
      } else if (deleteTarget.kind === 'movement') {
        await sarprasApi.deleteMovement(deleteTarget.id);
      } else if (deleteTarget.kind === 'procurement') {
        await sarprasApi.deleteProcurement(deleteTarget.id);
      } else if (deleteTarget.kind === 'disposal') {
        await sarprasApi.deleteDisposal(deleteTarget.id);
      }
      setNotice(`Data "${deleteTarget.label}" berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menghapus data Sarpras.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">07. Sarana &amp; Prasarana</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {submoduleMeta?.title ?? submoduleSlug.replace(/-/g, ' ')}
          </h1>
          {submoduleMeta?.description && (
            <p className="mt-0.5 text-xs text-slate-500">{submoduleMeta.description}</p>
          )}
        </div>
        {isWritable && (
          <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
            <Button
              size="sm"
              onClick={() => {
                if (showForm && (editingRoom || editingAsset || editingProcurement)) {
                  resetFormState();
                  setShowForm(false);
                  return;
                }
                resetFormState();
                setShowForm((v) => !v);
              }}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {showForm ? 'Tutup Form' : 'Tambah Data'}
            </Button>
          </PermissionGate>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      {submoduleSlug !== 'laporan-kondisi-aset' && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, nama barang/ruang, peminjam, atau lokasi..."
                  className="pl-8 text-xs"
                />
              </div>

              {(isRoom || isAssetCategory) && (
                <select
                  aria-label="Filter Kondisi"
                  value={conditionFilter}
                  onChange={(e) => setConditionFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Kondisi</option>
                  <option value="baik">Baik</option>
                  <option value="rusak_ringan">Rusak Ringan</option>
                  <option value="rusak_berat">Rusak Berat</option>
                </select>
              )}

              {submoduleSlug === 'peminjaman-pengembalian' && (
                <select
                  aria-label="Filter Status Pinjam"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="dipinjam">Dipinjam</option>
                  <option value="dikembalikan">Dikembalikan</option>
                </select>
              )}

              {submoduleSlug === 'pengadaan-barang' && (
                <select
                  aria-label="Filter Status Pengadaan"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="diajukan">Diajukan</option>
                  <option value="disetujui">Disetujui</option>
                  <option value="dibeli">Dibeli</option>
                  <option value="selesai">Selesai</option>
                </select>
              )}

              {submoduleSlug === 'penghapusan-penyusutan' && (
                <select
                  aria-label="Filter Jenis Aksi"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Jenis</option>
                  <option value="penyusutan">Penyusutan</option>
                  <option value="penghapusan">Penghapusan</option>
                </select>
              )}

              {(searchQuery || conditionFilter || statusFilter) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  onClick={() => {
                    setSearchQuery('');
                    setConditionFilter('');
                    setStatusFilter('');
                  }}
                >
                  Reset Filter
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Form */}
      {showForm && isWritable && (
        <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {editingRoom
                  ? 'Edit Data Ruangan / Gedung'
                  : editingAsset
                    ? 'Edit Aset Kategori'
                    : editingProcurement
                      ? 'Edit Usulan Pengadaan'
                      : 'Tambah Data Sarpras'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {isRoom && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Ruang / Gedung</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Ruang / Gedung</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Gedung</label>
                      <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Penanggung Jawab</label>
                      <Input value={picOrBrand} onChange={(e) => setPicOrBrand(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kapasitas</label>
                      <Input type="number" min={1} value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kondisi</label>
                      <select
                        aria-label="Kondisi Ruang"
                        value={conditionVal}
                        onChange={(e) => setConditionVal(e.target.value as SarprasCondition)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="baik">Baik</option>
                        <option value="rusak_ringan">Rusak Ringan</option>
                        <option value="rusak_berat">Rusak Berat</option>
                      </select>
                    </div>
                  </>
                )}

                {isAssetCategory && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Aset (Opsional, otomatis bila kosong)</label>
                      <Input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Contoh: IT-PC-001" className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Barang / Perangkat</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Merek</label>
                      <Input value={picOrBrand} onChange={(e) => setPicOrBrand(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Model / Spesifikasi</label>
                      <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Lokasi Ruangan</label>
                      <select
                        aria-label="Lokasi Ruangan"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Belum Ditempatkan --</option>
                        {masterRooms.map((mr) => (
                          <option key={mr.id} value={mr.id}>
                            {mr.code} - {mr.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kondisi Aset</label>
                      <select
                        aria-label="Kondisi Aset"
                        value={conditionVal}
                        onChange={(e) => setConditionVal(e.target.value as SarprasCondition)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="baik">Baik</option>
                        <option value="rusak_ringan">Rusak Ringan</option>
                        <option value="rusak_berat">Rusak Berat</option>
                      </select>
                    </div>
                    {!editingAsset && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Tanggal Perolehan</label>
                        <Input type="date" value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">Catatan</label>
                      <Input value={notesVal} onChange={(e) => setNotesVal(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'peminjaman-pengembalian' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Barang / Aset</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Peminjam</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jumlah</label>
                      <Input type="number" min={1} value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Pinjam</label>
                      <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'pemindahan-aset' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Aset (Opsional, sinkron otomatis ke Aset)</label>
                      <Input value={picOrBrand} onChange={(e) => setPicOrBrand(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Barang / Aset</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Lokasi Asal</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Ruangan Tujuan (Opsional dari Master)</label>
                      <select
                        aria-label="Ruangan Tujuan"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Isi Manual di Bawah --</option>
                        {masterRooms.map((mr) => (
                          <option key={mr.id} value={mr.id}>
                            {mr.code} - {mr.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Lokasi Tujuan</label>
                      <Input required={!roomId} value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Petugas</label>
                      <Input value={notesVal} onChange={(e) => setNotesVal(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Pemindahan</label>
                      <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'pengadaan-barang' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Barang</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kategori</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Contoh: Perangkat IT" className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jumlah (Qty)</label>
                      <Input type="number" min={1} required value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Estimasi Biaya (Rp)</label>
                      <Input type="number" min={0} value={numB} onChange={(e) => setNumB(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'penghapusan-penyusutan' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode Aset (Opsional, sinkron kondisi bila penghapusan)</label>
                      <Input value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Aset</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jenis Aksi</label>
                      <select
                        aria-label="Jenis Aksi"
                        value={disposalType}
                        onChange={(e) => setDisposalType(e.target.value as 'penyusutan' | 'penghapusan')}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="penyusutan">Penyusutan Nilai</option>
                        <option value="penghapusan">Penghapusan Aset</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Efektif</label>
                      <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nilai Perolehan (Rp)</label>
                      <Input type="number" min={0} value={numB} onChange={(e) => setNumB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nilai Buku (Rp)</label>
                      <Input type="number" min={0} value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Alasan / Keterangan</label>
                      <Input value={notesVal} onChange={(e) => setNotesVal(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      resetFormState();
                      setShowForm(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                    {submitting
                      ? 'Menyimpan...'
                      : editingRoom || editingAsset || editingProcurement
                        ? 'Simpan Perubahan'
                        : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {/* Content Area */}
      {submoduleSlug === 'laporan-kondisi-aset' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Total Aset Terdaftar</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.assets_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Aset Kondisi Baik</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-emerald-600">
                {report.assets_good ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Aset Rusak</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-rose-600">
                {report.assets_damaged ?? 0}
                <p className="text-xs font-normal text-slate-500 mt-1">
                  Ringan: {report.assets_minor_damaged ?? 0} • Berat: {report.assets_heavy_damaged ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Total Ruangan &amp; Gedung</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.rooms_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Peminjaman Aktif</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-amber-600">
                {report.active_loans ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Usulan Pengadaan Pending</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.procurements_pending ?? 0}</CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Rekap Kondisi Aset Per Kategori</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-6 text-center text-xs text-slate-500">Memuat laporan kondisi aset...</p>
              ) : (report.by_category ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada aset terdaftar.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Kategori Aset</th>
                        <th className="px-3 py-2">Total Unit</th>
                        <th className="px-3 py-2">Baik</th>
                        <th className="px-3 py-2">Rusak Ringan</th>
                        <th className="px-3 py-2">Rusak Berat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(report.by_category ?? []).map((cat) => (
                        <tr key={cat.category}>
                          <td className="px-3 py-2 font-medium text-slate-900">{cat.category}</td>
                          <td className="px-3 py-2 font-semibold">{cat.total_units}</td>
                          <td className="px-3 py-2 text-emerald-700">{cat.baik_count}</td>
                          <td className="px-3 py-2 text-amber-600">{cat.rusak_ringan_count}</td>
                          <td className="px-3 py-2 text-rose-600 font-semibold">{cat.rusak_berat_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Daftar Data Sarpras</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data Sarpras...</p>
            ) : isRoom ? (
              rooms.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Kode</th>
                        <th className="px-3 py-2">Nama Ruang / Gedung</th>
                        <th className="px-3 py-2">Gedung / PJ</th>
                        <th className="px-3 py-2">Kapasitas</th>
                        <th className="px-3 py-2">Kondisi</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rooms.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-mono">{r.code}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{r.name}</td>
                          <td className="px-3 py-2 text-slate-600">
                            {[r.building_name, r.pic_name].filter(Boolean).join(' • ') || '-'}
                          </td>
                          <td className="px-3 py-2">{r.capacity}</td>
                          <td className="px-3 py-2">
                            <Badge variant={conditionBadgeVariant(r.condition)}>
                              {CONDITION_LABELS[r.condition] ?? r.condition}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit ${r.name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditRoom(r)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus ${r.name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({ kind: 'room', id: r.id, label: r.name })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : isAssetCategory ? (
              assets.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada aset pada kategori ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Kode Aset</th>
                        <th className="px-3 py-2">Nama Barang</th>
                        <th className="px-3 py-2">Merek / Spesifikasi</th>
                        <th className="px-3 py-2">Lokasi</th>
                        <th className="px-3 py-2">Kondisi</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {assets.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-mono">{a.asset_code}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{a.name}</div>
                            <div className="text-[11px] text-slate-500">{a.category}</div>
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {[a.brand, a.model].filter(Boolean).join(' ') || '-'}
                          </td>
                          <td className="px-3 py-2">{a.room ? `${a.room.code} - ${a.room.name}` : '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={conditionBadgeVariant(a.asset_condition)}>
                              {CONDITION_LABELS[a.asset_condition] ?? a.asset_condition}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit aset ${a.name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditAsset(a)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus aset ${a.name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({ kind: 'asset', id: a.id, label: a.name })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'peminjaman-pengembalian' ? (
              loans.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada data peminjaman.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">No. Pinjam</th>
                        <th className="px-3 py-2">Peminjam</th>
                        <th className="px-3 py-2">Barang</th>
                        <th className="px-3 py-2">Tgl Pinjam / Kembali</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {loans.map((l) => (
                        <tr key={l.id}>
                          <td className="px-3 py-2 font-mono">{l.loan_no}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{l.borrower_name}</td>
                          <td className="px-3 py-2">
                            {l.asset_name} ({l.quantity})
                          </td>
                          <td className="px-3 py-2">
                            {l.loan_date}
                            {l.return_date ? ` → ${l.return_date}` : ''}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={l.status === 'dikembalikan' ? 'success' : 'warning'}>
                              {l.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                {l.status === 'dipinjam' && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px] gap-1"
                                    onClick={() => void handleReturnLoan(l)}
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Kembalikan
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus peminjaman ${l.loan_no}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'loan',
                                      id: l.id,
                                      label: `${l.asset_name} (${l.loan_no})`,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'pemindahan-aset' ? (
              movements.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada riwayat pemindahan aset.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">Kode / Nama Aset</th>
                        <th className="px-3 py-2">Asal Ruang</th>
                        <th className="px-3 py-2">Tujuan Ruang</th>
                        <th className="px-3 py-2">Petugas</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2">{m.moved_date}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {m.asset_code ? `${m.asset_code} - ` : ''}
                            {m.asset_name}
                          </td>
                          <td className="px-3 py-2">{m.from_location}</td>
                          <td className="px-3 py-2">{m.to_location}</td>
                          <td className="px-3 py-2">{m.pic_name || '-'}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Hapus mutasi ${m.asset_name}`}
                                className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                onClick={() =>
                                  setDeleteTarget({ kind: 'movement', id: m.id, label: m.asset_name })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'pengadaan-barang' ? (
              procurements.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada usulan pengadaan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">No. Usulan</th>
                        <th className="px-3 py-2">Nama Barang</th>
                        <th className="px-3 py-2">Qty</th>
                        <th className="px-3 py-2">Estimasi Biaya</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {procurements.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-mono">{p.request_no}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{p.item_name}</div>
                            <div className="text-[11px] text-slate-500">{p.category}</div>
                          </td>
                          <td className="px-3 py-2">{p.quantity}</td>
                          <td className="px-3 py-2 font-mono">{formatRupiah(p.estimated_cost)}</td>
                          <td className="px-3 py-2">
                            <Badge variant={p.status === 'selesai' ? 'success' : p.status === 'disetujui' ? 'info' : 'outline'}>
                              {p.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                {p.status === 'diajukan' && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px]"
                                    onClick={() => void handleAdvanceProcurement(p, 'disetujui')}
                                  >
                                    Setujui
                                  </Button>
                                )}
                                {p.status === 'disetujui' && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px]"
                                    onClick={() => void handleAdvanceProcurement(p, 'dibeli')}
                                  >
                                    Dibeli
                                  </Button>
                                )}
                                {p.status === 'dibeli' && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px]"
                                    onClick={() => void handleAdvanceProcurement(p, 'selesai')}
                                  >
                                    Selesai
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit pengadaan ${p.item_name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditProcurement(p)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus pengadaan ${p.item_name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({ kind: 'procurement', id: p.id, label: p.item_name })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : disposals.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data penghapusan / penyusutan.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Kode Aset</th>
                      <th className="px-3 py-2">Nama Aset</th>
                      <th className="px-3 py-2">Nilai Perolehan</th>
                      <th className="px-3 py-2">Nilai Buku</th>
                      <th className="px-3 py-2">Jenis &amp; Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {disposals.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2 font-mono">{d.asset_code || '-'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          <div>{d.asset_name}</div>
                          {d.reason && <div className="text-[11px] text-slate-500">{d.reason}</div>}
                        </td>
                        <td className="px-3 py-2 font-mono">{formatRupiah(d.acquisition_value)}</td>
                        <td className="px-3 py-2 font-mono">{formatRupiah(d.book_value)}</td>
                        <td className="px-3 py-2">
                          <Badge variant={d.action_type === 'penghapusan' ? 'danger' : 'warning'}>
                            {d.action_type} • {d.effective_date}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <PermissionGate permission={SARPRAS_ASSET_PERMISSION}>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Hapus disposal ${d.asset_name}`}
                              className="h-7 px-2 text-rose-600 hover:text-rose-700"
                              onClick={() =>
                                setDeleteTarget({ kind: 'disposal', id: d.id, label: d.asset_name })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </PermissionGate>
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

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Konfirmasi Hapus Data Sarpras"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data "${deleteTarget.label}"? Tindakan ini tercatat di audit log.`
            : ''
        }
        affectedItemName={deleteTarget?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
