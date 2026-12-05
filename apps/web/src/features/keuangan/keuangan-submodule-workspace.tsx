'use client';

import React, { useEffect, useState } from 'react';
import { keuanganApi } from '@/features/keuangan/keuangan-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus } from 'lucide-react';

function formatRupiah(val: unknown): string {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return String(val ?? '-');
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
}

export function KeuanganSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isWritable = ['kas-masuk', 'kas-keluar', 'anggaran-sekolah', 'rapbs-rkas', 'honorarium', 'rekonsiliasi-transaksi'].includes(submoduleSlug);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (submoduleSlug === 'uang-kegiatan' || submoduleSlug === 'biaya-pendaftaran') {
        setRows(await keuanganApi.listFeeTypes());
      } else if (submoduleSlug === 'penggajian') {
        setRows(await keuanganApi.listPayrolls());
      } else if (submoduleSlug === 'bukti-pembayaran') {
        setRows(await keuanganApi.listPaymentProofs());
      } else if (submoduleSlug === 'kas-masuk' || submoduleSlug === 'kas-keluar') {
        setRows(await keuanganApi.listCashTransactions(submoduleSlug === 'kas-masuk' ? 'masuk' : 'keluar'));
      } else if (submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas') {
        setRows(await keuanganApi.listBudgets(submoduleSlug === 'rapbs-rkas' ? 'rapbs_rkas' : 'anggaran'));
      } else if (submoduleSlug === 'honorarium') {
        setRows(await keuanganApi.listHonorariums());
      } else if (submoduleSlug === 'rekonsiliasi-transaksi') {
        setRows(await keuanganApi.listReconciliations());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Keuangan.');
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
      if (submoduleSlug === 'kas-masuk' || submoduleSlug === 'kas-keluar') {
        await keuanganApi.createCashTransaction({
          transaction_type: submoduleSlug === 'kas-masuk' ? 'masuk' : 'keluar',
          category: fieldA,
          description: fieldB,
          amount: Number(amountA || 0),
          transaction_date: dateVal,
        });
      } else if (submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas') {
        await keuanganApi.createBudget({
          budget_type: submoduleSlug === 'rapbs-rkas' ? 'rapbs_rkas' : 'anggaran',
          code: fieldA,
          program_name: fieldB,
          funding_source: fieldC || 'BOS / Komite',
          planned_amount: Number(amountA || 0),
        });
      } else if (submoduleSlug === 'honorarium') {
        await keuanganApi.createHonorarium({
          recipient_name: fieldA,
          activity_name: fieldB,
          payment_date: dateVal,
          amount: Number(amountA || 0),
        });
      } else if (submoduleSlug === 'rekonsiliasi-transaksi') {
        await keuanganApi.createReconciliation({
          reconciliation_date: dateVal,
          bank_reference: fieldA,
          bank_amount: Number(amountA || 0),
          system_amount: Number(amountB || 0),
          notes: fieldB || undefined,
        });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setAmountA('');
      setAmountB('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data keuangan.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">05. Keuangan</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">
            {submoduleSlug.replace(/-/g, ' ')}
          </h1>
        </div>
        {isWritable && (
          <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Tutup Form' : 'Tambah Data'}
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}

      {showForm && isWritable && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Tambah Transaksi / Data Keuangan</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kas-masuk' || submoduleSlug === 'kas-keluar'
                    ? 'Kategori Kas'
                    : submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas'
                      ? 'Kode Pos Anggaran'
                      : submoduleSlug === 'honorarium'
                        ? 'Nama Penerima'
                        : 'Referensi Bank / VA'}
                </label>
                <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kas-masuk' || submoduleSlug === 'kas-keluar'
                    ? 'Uraian Transaksi'
                    : submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas'
                      ? 'Nama Program'
                      : submoduleSlug === 'honorarium'
                        ? 'Nama Kegiatan'
                        : 'Catatan Rekonsiliasi'}
                </label>
                <Input required={submoduleSlug !== 'rekonsiliasi-transaksi'} value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'rekonsiliasi-transaksi' ? 'Nominal Mutasi Bank (Rp)' : 'Nominal (Rp)'}
                </label>
                <Input type="number" required value={amountA} onChange={(e) => setAmountA(e.target.value)} className="text-xs" />
              </div>
              {submoduleSlug === 'rekonsiliasi-transaksi' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Nominal Tercatat Sistem (Rp)</label>
                  <Input type="number" required value={amountB} onChange={(e) => setAmountB(e.target.value)} className="text-xs" />
                </div>
              )}
              {(submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas') && (
                <div>
                  <label className="block text-xs font-medium mb-1">Sumber Dana</label>
                  <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} placeholder="BOS / Komite" className="text-xs" />
                </div>
              )}
              {['kas-masuk', 'kas-keluar', 'honorarium', 'rekonsiliasi-transaksi'].includes(submoduleSlug) && (
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal</label>
                  <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                </div>
              )}
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" size="sm" className="text-xs">Simpan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm font-semibold">Daftar Data Keuangan</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data keuangan...</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Referensi / Nama</th>
                    <th className="px-3 py-2">Uraian / Detail</th>
                    <th className="px-3 py-2">Nominal</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        {r.transaction_no || r.code || r.bank_reference || r.recipient_name || r.employee?.full_name || r.name || r.invoice?.invoice_no || '-'}
                      </td>
                      <td className="px-3 py-2">
                        {r.description || r.program_name || r.activity_name || r.period_month || r.invoice?.student?.full_name || r.reconciliation_date || '-'}
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        {formatRupiah(r.amount ?? r.planned_amount ?? r.net_salary ?? r.bank_amount ?? r.default_amount ?? 0)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{r.status || 'aktif'}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
