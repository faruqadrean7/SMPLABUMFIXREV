'use client';

import React, { useEffect, useState } from 'react';
import { sarprasApi } from '@/features/sarpras/sarpras-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus } from 'lucide-react';

export function SarprasSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [report, setReport] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [numA, setNumA] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isRoom = ['inventaris-ruangan', 'gedung-bangunan', 'ruang-kelas', 'laboratorium'].includes(submoduleSlug);
  const isAssetCategory = ['perangkat-it', 'meja-kursi', 'peralatan-olahraga', 'peralatan-kantor'].includes(submoduleSlug);
  const isWritable = isRoom || ['peminjaman-pengembalian', 'pemindahan-aset', 'pengadaan-barang', 'penghapusan-penyusutan'].includes(submoduleSlug);

  const roomType =
    submoduleSlug === 'gedung-bangunan'
      ? 'gedung'
      : submoduleSlug === 'ruang-kelas'
        ? 'kelas'
        : submoduleSlug === 'laboratorium'
          ? 'laboratorium'
          : 'ruangan';

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (submoduleSlug === 'laporan-kondisi-aset') {
        setReport(await sarprasApi.getConditionReport());
      } else if (isRoom) {
        setRows(await sarprasApi.listRooms(submoduleSlug === 'inventaris-ruangan' ? undefined : roomType));
      } else if (isAssetCategory) {
        setRows(await sarprasApi.listAssets());
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        setRows(await sarprasApi.listLoans());
      } else if (submoduleSlug === 'pemindahan-aset') {
        setRows(await sarprasApi.listMovements());
      } else if (submoduleSlug === 'pengadaan-barang') {
        setRows(await sarprasApi.listProcurements());
      } else if (submoduleSlug === 'penghapusan-penyusutan') {
        setRows(await sarprasApi.listDisposals());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Sarpras.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (isRoom) {
        await sarprasApi.createRoom({ code: fieldA, name: fieldB, room_type: roomType, building_name: fieldC || undefined, capacity: Number(numA || 32) });
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        await sarprasApi.createLoan({ asset_name: fieldA, borrower_name: fieldB, quantity: Number(numA || 1), loan_date: dateVal });
      } else if (submoduleSlug === 'pemindahan-aset') {
        await sarprasApi.createMovement({ asset_name: fieldA, from_location: fieldB, to_location: fieldC, moved_date: dateVal });
      } else if (submoduleSlug === 'pengadaan-barang') {
        await sarprasApi.createProcurement({ item_name: fieldA, category: fieldB || 'Umum', quantity: Number(numA || 1), estimated_cost: Number(fieldC || 0) });
      } else if (submoduleSlug === 'penghapusan-penyusutan') {
        await sarprasApi.createDisposal({ asset_name: fieldA, action_type: fieldB || 'penyusutan', effective_date: dateVal, book_value: Number(numA || 0) });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setNumA('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data Sarpras.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">07. Sarana &amp; Prasarana</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">{submoduleSlug.replace(/-/g, ' ')}</h1>
        </div>
        {isWritable && (
          <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Tutup Form' : 'Tambah Data'}
          </Button>
        )}
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}

      {showForm && isWritable && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Tambah Data Sarpras</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">{isRoom ? 'Kode Ruang / Gedung' : 'Nama Barang / Aset'}</label>
                <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isRoom ? 'Nama Ruang / Gedung' : submoduleSlug === 'peminjaman-pengembalian' ? 'Nama Peminjam' : submoduleSlug === 'pemindahan-aset' ? 'Lokasi Asal' : submoduleSlug === 'pengadaan-barang' ? 'Kategori' : 'Jenis (penyusutan / penghapusan)'}
                </label>
                <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
              </div>
              {(isRoom || submoduleSlug === 'pemindahan-aset' || submoduleSlug === 'pengadaan-barang') && (
                <div>
                  <label className="block text-xs font-medium mb-1">{isRoom ? 'Gedung' : submoduleSlug === 'pemindahan-aset' ? 'Lokasi Tujuan' : 'Estimasi Biaya (Rp)'}</label>
                  <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">{isRoom ? 'Kapasitas' : submoduleSlug === 'penghapusan-penyusutan' ? 'Nilai Buku (Rp)' : 'Jumlah'}</label>
                <Input type="number" value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
              </div>
              {!isRoom && submoduleSlug !== 'pengadaan-barang' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal</label>
                  <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                </div>
              )}
              <div className="sm:col-span-2 flex justify-end"><Button type="submit" size="sm" className="text-xs">Simpan</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {submoduleSlug === 'laporan-kondisi-aset' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Total Aset Terdaftar</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.assets_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Aset Kondisi Baik</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-emerald-600">{report.assets_good ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Aset Rusak</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-rose-600">{report.assets_damaged ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Total Ruangan &amp; Gedung</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.rooms_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Peminjaman Aktif</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-amber-600">{report.active_loans ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Usulan Pengadaan</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.procurements_pending ?? 0}</CardContent></Card>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Daftar Data Sarpras</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data Sarpras...</p>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Kode / Nomor</th>
                      <th className="px-3 py-2">Nama / Barang</th>
                      <th className="px-3 py-2">Detail</th>
                      <th className="px-3 py-2">Status / Kondisi</th>
                      {submoduleSlug === 'peminjaman-pengembalian' && <th className="px-3 py-2">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((r: any) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-mono">{r.code || r.loan_no || r.request_no || r.asset_code || '-'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.name || r.asset_name || r.item_name || '-'}</td>
                        <td className="px-3 py-2 text-slate-600">{r.borrower_name || (r.from_location ? `${r.from_location} → ${r.to_location}` : r.building_name || r.category || r.action_type || '-')}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{r.status || r.condition || 'aktif'}</Badge></td>
                        {submoduleSlug === 'peminjaman-pengembalian' && (
                          <td className="px-3 py-2">
                            {r.status === 'dipinjam' && (
                              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={async () => { await sarprasApi.returnLoan(r.id); await loadData(); }}>
                                Kembalikan
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
