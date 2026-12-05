'use client';

import React, { useEffect, useState } from 'react';
import { perpustakaanApi } from '@/features/perpustakaan/perpustakaan-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus } from 'lucide-react';

export function PerpustakaanSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [report, setReport] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');

  const isWritable = ['kategori-buku', 'data-anggota', 'e-book'].includes(submoduleSlug);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (submoduleSlug === 'laporan-literasi') {
        setReport(await perpustakaanApi.getLiteracyReport());
      } else if (submoduleSlug === 'kategori-buku') {
        setRows(await perpustakaanApi.listCategories());
      } else if (submoduleSlug === 'data-anggota') {
        setRows(await perpustakaanApi.listMembers());
      } else if (submoduleSlug === 'e-book') {
        setRows(await perpustakaanApi.listEbooks());
      } else if (submoduleSlug === 'denda-keterlambatan') {
        setRows(await perpustakaanApi.listLoanHistory(true));
      } else {
        setRows(await perpustakaanApi.listLoanHistory(false));
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Perpustakaan.');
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
      if (submoduleSlug === 'kategori-buku') {
        await perpustakaanApi.createCategory({ ddc_code: fieldA, name: fieldB, description: fieldC || undefined });
      } else if (submoduleSlug === 'data-anggota') {
        await perpustakaanApi.createMember({ full_name: fieldA, member_type: fieldB || 'siswa' });
      } else if (submoduleSlug === 'e-book') {
        await perpustakaanApi.createEbook({ title: fieldA, author: fieldB || undefined, category: fieldC || 'Umum' });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data perpustakaan.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">08. Perpustakaan</Badge>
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
          <CardHeader><CardTitle className="text-sm font-semibold">Tambah Data Perpustakaan</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kategori-buku' ? 'Kode DDC' : submoduleSlug === 'data-anggota' ? 'Nama Anggota' : 'Judul E-Book'}
                </label>
                <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kategori-buku' ? 'Nama Kategori' : submoduleSlug === 'data-anggota' ? 'Tipe (siswa / guru / staf)' : 'Penulis'}
                </label>
                <Input required={submoduleSlug === 'kategori-buku'} value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
              </div>
              {submoduleSlug !== 'data-anggota' && (
                <div>
                  <label className="block text-xs font-medium mb-1">{submoduleSlug === 'kategori-buku' ? 'Deskripsi' : 'Kategori'}</label>
                  <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                </div>
              )}
              <div className="sm:col-span-2 flex justify-end"><Button type="submit" size="sm" className="text-xs">Simpan</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {submoduleSlug === 'laporan-literasi' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Koleksi Buku</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.books_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Kategori DDC</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.categories_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Anggota Terdaftar</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.members_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Koleksi E-Book</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.ebooks_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Total Peminjaman</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{report.loans_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Terlambat Kembali</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-rose-600">{report.loans_overdue ?? 0}</CardContent></Card>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Daftar Data Perpustakaan</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data perpustakaan...</p>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Kode / Nomor</th>
                      <th className="px-3 py-2">Judul / Nama</th>
                      <th className="px-3 py-2">Detail</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((r: any) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-mono">{r.ddc_code || r.member_no || r.book?.isbn || '-'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.name || r.full_name || r.title || r.book?.title || '-'}</td>
                        <td className="px-3 py-2 text-slate-600">{r.author || r.member_type || r.description || r.borrower?.username || '-'}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{r.status || (r.returned_at ? 'dikembalikan' : 'aktif')}</Badge></td>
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
