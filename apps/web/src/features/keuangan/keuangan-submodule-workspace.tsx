'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  keuanganApi,
  KeuanganBudgetRecord,
  KeuanganCashRecord,
  KeuanganFeeTypeRecord,
  KeuanganHonorariumRecord,
  KeuanganPaymentProofRecord,
  KeuanganPayrollRecord,
  KeuanganReconciliationRecord,
  KeuanganSummaryStats,
} from '@/features/keuangan/keuangan-api';
import {
  createEmptyKeuanganForm,
  extractErrorMessage,
  formatRupiah,
  formatShortDate,
  KeuanganFormState,
} from '@/features/keuangan/keuangan-helpers';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PermissionGate } from '@/components/shared/permission-gate';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  Wallet,
  TrendingUp,
  Coins,
  Scale,
} from 'lucide-react';

interface PendingDelete {
  id: string;
  label: string;
  kind: 'cash' | 'budget' | 'honorarium' | 'reconciliation';
}

const KEUANGAN_WRITE_PERMISSION = ['finance.fee.manage', 'finance.payment.verify'];

export function KeuanganSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const mod = ECOSYSTEM_MODULES.keuangan;
  const submodule = mod.submodules[submoduleSlug] ?? Object.values(mod.submodules)[0];

  const [summary, setSummary] = useState<KeuanganSummaryStats | null>(null);
  const [feeRows, setFeeRows] = useState<KeuanganFeeTypeRecord[]>([]);
  const [payrollRows, setPayrollRows] = useState<KeuanganPayrollRecord[]>([]);
  const [proofRows, setProofRows] = useState<KeuanganPaymentProofRecord[]>([]);
  const [cashRows, setCashRows] = useState<KeuanganCashRecord[]>([]);
  const [budgetRows, setBudgetRows] = useState<KeuanganBudgetRecord[]>([]);
  const [honorariumRows, setHonorariumRows] = useState<KeuanganHonorariumRecord[]>([]);
  const [reconRows, setReconRows] = useState<KeuanganReconciliationRecord[]>([]);

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<KeuanganFormState>(() => createEmptyKeuanganForm());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isCashSlug = submoduleSlug === 'kas-masuk' || submoduleSlug === 'kas-keluar';
  const isBudgetSlug = submoduleSlug === 'anggaran-sekolah' || submoduleSlug === 'rapbs-rkas';
  const isWritable =
    isCashSlug || isBudgetSlug || submoduleSlug === 'honorarium' || submoduleSlug === 'rekonsiliasi-transaksi';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const term = search.trim() || undefined;
    try {
      const [sumData] = await Promise.all([keuanganApi.getSummary().catch(() => null)]);
      if (sumData) setSummary(sumData);

      if (submoduleSlug === 'uang-kegiatan' || submoduleSlug === 'biaya-pendaftaran') {
        setFeeRows(await keuanganApi.listFeeTypes(term));
      } else if (submoduleSlug === 'penggajian') {
        setPayrollRows(await keuanganApi.listPayrolls(term));
      } else if (submoduleSlug === 'bukti-pembayaran') {
        setProofRows(await keuanganApi.listPaymentProofs(term));
      } else if (isCashSlug) {
        setCashRows(await keuanganApi.listCashTransactions(submoduleSlug === 'kas-masuk' ? 'masuk' : 'keluar', term));
      } else if (isBudgetSlug) {
        setBudgetRows(await keuanganApi.listBudgets(submoduleSlug === 'rapbs-rkas' ? 'rapbs_rkas' : 'anggaran', term));
      } else if (submoduleSlug === 'honorarium') {
        setHonorariumRows(await keuanganApi.listHonorariums(term));
      } else if (submoduleSlug === 'rekonsiliasi-transaksi') {
        setReconRows(await keuanganApi.listReconciliations(term));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memuat data Keuangan.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, search, isCashSlug, isBudgetSlug]);

  useEffect(() => {
    setShowForm(false);
    setEditingId(null);
    setPendingDelete(null);
    setDeleteError(null);
    setMessage(null);
    setError(null);
    setForm(createEmptyKeuanganForm());
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(createEmptyKeuanganForm());
    setError(null);
    setMessage(null);
    setShowForm(true);
  };

  const openEditCash = (row: KeuanganCashRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKeuanganForm(),
      category: row.category,
      description: row.description,
      amount: String(Number(row.amount ?? 0)),
      transaction_date: formatShortDate(row.transaction_date),
      cash_status: row.status,
    });
    setShowForm(true);
  };

  const openEditBudget = (row: KeuanganBudgetRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKeuanganForm(),
      budget_year: row.budget_year,
      code: row.code,
      program_name: row.program_name,
      funding_source: row.funding_source,
      planned_amount: String(Number(row.planned_amount ?? 0)),
      realized_amount: String(Number(row.realized_amount ?? 0)),
      budget_status: row.status,
    });
    setShowForm(true);
  };

  const openEditHonorarium = (row: KeuanganHonorariumRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKeuanganForm(),
      recipient_name: row.recipient_name,
      activity_name: row.activity_name,
      payment_date: formatShortDate(row.payment_date),
      amount: String(Number(row.amount ?? 0)),
      honorarium_status: row.status,
      notes: row.notes || '',
      record_cash_out: true,
    });
    setShowForm(true);
  };

  const openEditRecon = (row: KeuanganReconciliationRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKeuanganForm(),
      reconciliation_date: formatShortDate(row.reconciliation_date),
      bank_reference: row.bank_reference,
      bank_amount: String(Number(row.bank_amount ?? 0)),
      system_amount: String(Number(row.system_amount ?? 0)),
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      if (isCashSlug) {
        const payload = {
          transaction_type: (submoduleSlug === 'kas-masuk' ? 'masuk' : 'keluar') as 'masuk' | 'keluar',
          category: form.category,
          description: form.description,
          amount: Number(form.amount || 0),
          transaction_date: form.transaction_date,
          status: form.cash_status,
        };
        if (editingId) await keuanganApi.updateCashTransaction(editingId, payload);
        else await keuanganApi.createCashTransaction(payload);
      } else if (isBudgetSlug) {
        const payload = {
          budget_year: form.budget_year || String(new Date().getFullYear()),
          budget_type: (submoduleSlug === 'rapbs-rkas' ? 'rapbs_rkas' : 'anggaran') as 'anggaran' | 'rapbs_rkas',
          code: form.code,
          program_name: form.program_name,
          funding_source: form.funding_source || 'BOS / Komite',
          planned_amount: Number(form.planned_amount || 0),
          realized_amount: Number(form.realized_amount || 0),
          status: form.budget_status,
        };
        if (editingId) await keuanganApi.updateBudget(editingId, payload);
        else await keuanganApi.createBudget(payload);
      } else if (submoduleSlug === 'honorarium') {
        const payload = {
          recipient_name: form.recipient_name,
          activity_name: form.activity_name,
          payment_date: form.payment_date,
          amount: Number(form.amount || 0),
          status: form.honorarium_status,
          notes: form.notes || undefined,
          record_cash_out: form.record_cash_out,
        };
        if (editingId) await keuanganApi.updateHonorarium(editingId, payload);
        else await keuanganApi.createHonorarium(payload);
      } else if (submoduleSlug === 'rekonsiliasi-transaksi') {
        const payload = {
          reconciliation_date: form.reconciliation_date,
          bank_reference: form.bank_reference,
          bank_amount: Number(form.bank_amount || 0),
          system_amount: Number(form.system_amount || 0),
          notes: form.notes || undefined,
        };
        if (editingId) await keuanganApi.updateReconciliation(editingId, payload);
        else await keuanganApi.createReconciliation(payload);
      }

      setShowForm(false);
      setEditingId(null);
      setMessage(editingId ? 'Perubahan data keuangan berhasil disimpan.' : 'Data keuangan berhasil disimpan.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menyimpan data keuangan.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPayrollPaid = async (row: KeuanganPayrollRecord) => {
    try {
      await keuanganApi.updatePayrollStatus(row.id, { status: 'dibayar', record_cash_out: true });
      setMessage(`Gaji ${row.employee?.full_name || ''} periode ${row.period_month} ditandai dibayar.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memperbarui status pembayaran gaji.'));
    }
  };

  const handleMarkHonorariumPaid = async (row: KeuanganHonorariumRecord) => {
    try {
      await keuanganApi.updateHonorarium(row.id, { status: 'dibayar', record_cash_out: true });
      setMessage(`Honorarium ${row.recipient_name} ditandai dibayar & dicatat ke Kas Keluar.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menandai honorarium dibayar.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { id, kind } = pendingDelete;
      if (kind === 'cash') await keuanganApi.deleteCashTransaction(id);
      else if (kind === 'budget') await keuanganApi.deleteBudget(id);
      else if (kind === 'honorarium') await keuanganApi.deleteHonorarium(id);
      else if (kind === 'reconciliation') await keuanganApi.deleteReconciliation(id);

      setPendingDelete(null);
      setMessage('Data keuangan berhasil dihapus.');
      await loadData();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Gagal menghapus data keuangan.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-block rounded bg-[#0a3d62] px-2 py-0.5 text-[11px] font-bold text-white">
            MODUL 05 — KEUANGAN SEKOLAH
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{submodule.title}</h1>
          <p className="text-sm text-slate-600">{submodule.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/finance/fee-types">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Jenis Biaya
            </Button>
          </Link>
          <Link href="/admin/finance/invoices">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Tagihan Siswa
            </Button>
          </Link>
          <Link href="/admin/finance/payments">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Verifikasi Pembayaran
            </Button>
          </Link>
          {isWritable && (
            <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
              <Button onClick={openCreateForm} size="sm" className="gap-1.5 bg-[#0a3d62] hover:bg-[#0c4a78]">
                <Plus className="h-4 w-4" />
                Tambah Data
              </Button>
            </PermissionGate>
          )}
        </div>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Saldo Kas Operasional</p>
                <p className="text-lg font-bold text-slate-900">{formatRupiah(summary.cash_balance)}</p>
                <p className="text-[11px] text-slate-500">
                  Masuk {formatRupiah(summary.cash_in_total)} • Keluar {formatRupiah(summary.cash_out_total)}
                </p>
              </div>
              <Wallet className="h-5 w-5 text-[#0a3d62]" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Sisa Anggaran RAPBS</p>
                <p className="text-lg font-bold text-slate-900">{formatRupiah(summary.budget_remaining_total)}</p>
                <p className="text-[11px] text-slate-500">Pagu {formatRupiah(summary.budget_planned_total)}</p>
              </div>
              <TrendingUp className="h-5 w-5 text-emerald-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Honorarium Diajukan</p>
                <p className="text-lg font-bold text-slate-900">{formatRupiah(summary.pending_honorariums_total)}</p>
                <p className="text-[11px] text-amber-700">{summary.pending_honorariums_count} pengajuan pending</p>
              </div>
              <Coins className="h-5 w-5 text-amber-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Pembayaran Siswa Verified</p>
                <p className="text-lg font-bold text-slate-900">{formatRupiah(summary.verified_payments_total)}</p>
                <p className="text-[11px] text-slate-500">
                  {summary.mismatched_reconciliations_count} rekonsiliasi selisih
                </p>
              </div>
              <Scale className="h-5 w-5 text-blue-600" />
            </CardContent>
          </Card>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && isWritable && (
        <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
          <Card className="border-slate-300 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold">
                {editingId ? `Ubah Data ${submodule.title}` : `Input ${submodule.title}`}
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {isCashSlug && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        {submoduleSlug === 'kas-masuk' ? 'Sumber Dana / Kategori' : 'Pos Pengeluaran / Kategori'}
                      </label>
                      <Input
                        required
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        placeholder={submoduleSlug === 'kas-masuk' ? 'Dana BOS / Komite' : 'ATK / Sarpras / Listrik'}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Uraian Transaksi</label>
                      <Input
                        required
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Keterangan lengkap transaksi"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nominal (Rp)</label>
                      <Input
                        type="number"
                        min={1}
                        required
                        value={form.amount}
                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Transaksi &amp; Status</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="date"
                          required
                          value={form.transaction_date}
                          onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
                          className="text-xs"
                        />
                        <select
                          value={form.cash_status}
                          onChange={(e) =>
                            setForm({ ...form, cash_status: e.target.value as KeuanganFormState['cash_status'] })
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-xs"
                        >
                          <option value="tercatat">Tercatat</option>
                          <option value="terverifikasi">Terverifikasi</option>
                          <option value="dibatalkan">Dibatalkan</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {isBudgetSlug && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kode Pos Anggaran</label>
                      <Input
                        required
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                        placeholder="RKAS-01 / POS-LAB"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Program / Unit Kerja</label>
                      <Input
                        required
                        value={form.program_name}
                        onChange={(e) => setForm({ ...form, program_name: e.target.value })}
                        placeholder="Pengembangan Perpustakaan / Operasional KBM"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tahun &amp; Sumber Dana</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={form.budget_year}
                          onChange={(e) => setForm({ ...form, budget_year: e.target.value })}
                          placeholder="2026"
                          className="text-xs"
                        />
                        <Input
                          value={form.funding_source}
                          onChange={(e) => setForm({ ...form, funding_source: e.target.value })}
                          placeholder="BOS / Komite"
                          className="text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Pagu Anggaran (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={form.planned_amount}
                        onChange={(e) => setForm({ ...form, planned_amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Realisasi Terpakai (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.realized_amount}
                        onChange={(e) => setForm({ ...form, realized_amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Status Anggaran</label>
                      <select
                        value={form.budget_status}
                        onChange={(e) =>
                          setForm({ ...form, budget_status: e.target.value as KeuanganFormState['budget_status'] })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="draft">Draft Rencana</option>
                        <option value="disetujui">Disetujui</option>
                        <option value="berjalan">Berjalan</option>
                      </select>
                    </div>
                  </>
                )}

                {submoduleSlug === 'honorarium' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Penerima Honor</label>
                      <Input
                        required
                        value={form.recipient_name}
                        onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                        placeholder="Ahmad Fauzi, S.Pd."
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kegiatan / Tugas Tambahan</label>
                      <Input
                        required
                        value={form.activity_name}
                        onChange={(e) => setForm({ ...form, activity_name: e.target.value })}
                        placeholder="Pembina Ekskul / Pengawas PAS"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nominal Honorarium (Rp)</label>
                      <Input
                        type="number"
                        min={1}
                        required
                        value={form.amount}
                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal &amp; Status Bayar</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="date"
                          required
                          value={form.payment_date}
                          onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                          className="text-xs"
                        />
                        <select
                          value={form.honorarium_status}
                          onChange={(e) =>
                            setForm({ ...form, honorarium_status: e.target.value as 'diajukan' | 'dibayar' })
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-xs"
                        >
                          <option value="diajukan">Diajukan</option>
                          <option value="dibayar">Dibayar</option>
                        </select>
                      </div>
                    </div>
                    {editingId && form.honorarium_status === 'dibayar' && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <input
                          id="hon-cash-out"
                          type="checkbox"
                          checked={form.record_cash_out}
                          onChange={(e) => setForm({ ...form, record_cash_out: e.target.checked })}
                        />
                        <label htmlFor="hon-cash-out" className="text-xs text-slate-700">
                          Catat otomatis sebagai transaksi Kas Keluar saat ditandai dibayar
                        </label>
                      </div>
                    )}
                  </>
                )}

                {submoduleSlug === 'rekonsiliasi-transaksi' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Referensi Mutasi Bank / VA</label>
                      <Input
                        required
                        value={form.bank_reference}
                        onChange={(e) => setForm({ ...form, bank_reference: e.target.value })}
                        placeholder="VA-BRI-20261205"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Mutasi</label>
                      <Input
                        type="date"
                        required
                        value={form.reconciliation_date}
                        onChange={(e) => setForm({ ...form, reconciliation_date: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nominal Mutasi Bank (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={form.bank_amount}
                        onChange={(e) => setForm({ ...form, bank_amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nominal Tercatat Sistem (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={form.system_amount}
                        onChange={(e) => setForm({ ...form, system_amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium">Catatan Rekonsiliasi</label>
                      <Input
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                        placeholder="Penjelasan selisih / nomor batch VA"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="bg-[#0a3d62] hover:bg-[#0c4a78]">
                    {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-sm font-semibold">Daftar {submodule.title}</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari transaksi / program / nama..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadData} className="text-xs">
              Cari
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data keuangan...</p>
          ) : (
            <div className="overflow-x-auto">
              {submoduleSlug === 'uang-kegiatan' || submoduleSlug === 'biaya-pendaftaran' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Kode</th>
                      <th className="px-3 py-2">Jenis Biaya</th>
                      <th className="px-3 py-2">Kategori</th>
                      <th className="px-3 py-2">Tarif Standar</th>
                      <th className="px-3 py-2">Terkumpul Lunas</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {feeRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada jenis biaya terdaftar. Gunakan tombol Jenis Biaya di atas untuk mengelola tarif.
                        </td>
                      </tr>
                    ) : (
                      feeRows.map((f) => (
                        <tr key={f.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{f.code}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{f.name}</td>
                          <td className="px-3 py-2">{f.category || 'umum'}</td>
                          <td className="px-3 py-2 font-semibold">{formatRupiah(f.default_amount)}</td>
                          <td className="px-3 py-2">
                            {formatRupiah(f.collected_amount ?? 0)}
                            <span className="ml-1 text-[11px] text-slate-500">
                              ({f.paid_items_count ?? 0} item lunas)
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={f.is_active ? 'success' : 'outline'}>
                              {f.is_active ? 'Aktif' : 'Nonaktif'}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'penggajian' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2">Pegawai</th>
                      <th className="px-3 py-2">Gaji + Tunjangan</th>
                      <th className="px-3 py-2">Potongan</th>
                      <th className="px-3 py-2">Gaji Bersih</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {payrollRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada data penggajian.
                        </td>
                      </tr>
                    ) : (
                      payrollRows.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-semibold">{p.period_month}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {p.employee?.full_name || '-'}
                            {p.employee?.nip && (
                              <span className="block text-[11px] font-normal text-slate-500">NIP {p.employee.nip}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {formatRupiah(Number(p.base_salary) + Number(p.allowances))}
                          </td>
                          <td className="px-3 py-2 text-rose-600">{formatRupiah(p.deductions)}</td>
                          <td className="px-3 py-2 font-bold">{formatRupiah(p.net_salary)}</td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                p.status === 'dibayar' ? 'success' : p.status === 'disetujui' ? 'info' : 'outline'
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            {p.status !== 'dibayar' && (
                              <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => handleMarkPayrollPaid(p)}
                                >
                                  Bayar
                                </Button>
                              </PermissionGate>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'bukti-pembayaran' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">No. Kuitansi / Ref</th>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Siswa / Pembayar</th>
                      <th className="px-3 py-2">No. Tagihan &amp; Kanal</th>
                      <th className="px-3 py-2">Nominal</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {proofRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada arsip bukti pembayaran.
                        </td>
                      </tr>
                    ) : (
                      proofRows.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {p.receipt_number || p.external_reference || p.id.slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-3 py-2">{formatShortDate(p.payment_date)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {p.invoice?.student?.full_name || '-'}
                          </td>
                          <td className="px-3 py-2">
                            {p.invoice?.invoice_no || '-'}
                            {p.channel ? ` (${p.channel})` : ''}
                          </td>
                          <td className="px-3 py-2 font-semibold">{formatRupiah(p.amount)}</td>
                          <td className="px-3 py-2">
                            <Badge variant={p.status === 'terverifikasi' ? 'success' : 'warning'}>{p.status}</Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : isCashSlug ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">No. Bukti</th>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">{submoduleSlug === 'kas-masuk' ? 'Sumber Dana' : 'Pos Anggaran'}</th>
                      <th className="px-3 py-2">Uraian</th>
                      <th className="px-3 py-2">Nominal</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {cashRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada transaksi kas.
                        </td>
                      </tr>
                    ) : (
                      cashRows.map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{c.transaction_no}</td>
                          <td className="px-3 py-2">{formatShortDate(c.transaction_date)}</td>
                          <td className="px-3 py-2">{c.category}</td>
                          <td className="px-3 py-2 text-slate-800">{c.description}</td>
                          <td className="px-3 py-2 font-semibold">{formatRupiah(c.amount)}</td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                c.status === 'terverifikasi'
                                  ? 'success'
                                  : c.status === 'dibatalkan'
                                    ? 'danger'
                                    : 'info'
                              }
                            >
                              {c.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditCash(c)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: c.id,
                                    label: `${c.transaction_no} - ${c.description}`,
                                    kind: 'cash',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : isBudgetSlug ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Kode / Tahun</th>
                      <th className="px-3 py-2">Program / Unit Kerja</th>
                      <th className="px-3 py-2">Sumber Dana</th>
                      <th className="px-3 py-2">Pagu Anggaran</th>
                      <th className="px-3 py-2">Realisasi</th>
                      <th className="px-3 py-2">Sisa Anggaran</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {budgetRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-500">
                          Belum ada data anggaran / RAPBS.
                        </td>
                      </tr>
                    ) : (
                      budgetRows.map((b) => {
                        const remaining =
                          b.remaining_amount ?? Math.max(0, Number(b.planned_amount) - Number(b.realized_amount));
                        return (
                          <tr key={b.id}>
                            <td className="px-3 py-2 font-mono font-semibold">
                              {b.code}
                              <span className="block text-[11px] font-normal text-slate-500">TA {b.budget_year}</span>
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900">{b.program_name}</td>
                            <td className="px-3 py-2">{b.funding_source}</td>
                            <td className="px-3 py-2 font-semibold">{formatRupiah(b.planned_amount)}</td>
                            <td className="px-3 py-2 text-blue-700">{formatRupiah(b.realized_amount)}</td>
                            <td className="px-3 py-2 font-semibold text-emerald-700">{formatRupiah(remaining)}</td>
                            <td className="px-3 py-2">
                              <Badge variant={b.status === 'berjalan' ? 'success' : 'info'}>{b.status}</Badge>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditBudget(b)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingDelete({
                                      id: b.id,
                                      label: `${b.code} - ${b.program_name}`,
                                      kind: 'budget',
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                </Button>
                              </PermissionGate>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'honorarium' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Nama Penerima</th>
                      <th className="px-3 py-2">Kegiatan</th>
                      <th className="px-3 py-2">Nominal</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {honorariumRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada data honorarium.
                        </td>
                      </tr>
                    ) : (
                      honorariumRows.map((h) => (
                        <tr key={h.id}>
                          <td className="px-3 py-2">{formatShortDate(h.payment_date)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{h.recipient_name}</td>
                          <td className="px-3 py-2">{h.activity_name}</td>
                          <td className="px-3 py-2 font-semibold">{formatRupiah(h.amount)}</td>
                          <td className="px-3 py-2">
                            <Badge variant={h.status === 'dibayar' ? 'success' : 'warning'}>{h.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
                              {h.status === 'diajukan' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="mr-1 h-7 px-2 text-xs"
                                  onClick={() => handleMarkHonorariumPaid(h)}
                                >
                                  Bayar
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => openEditHonorarium(h)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: h.id,
                                    label: `${h.recipient_name} - ${h.activity_name}`,
                                    kind: 'honorarium',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Tanggal Mutasi</th>
                      <th className="px-3 py-2">Referensi Bank / VA</th>
                      <th className="px-3 py-2">Nominal Bank</th>
                      <th className="px-3 py-2">Nominal Sistem</th>
                      <th className="px-3 py-2">Selisih</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reconRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada data rekonsiliasi transaksi bank / VA.
                        </td>
                      </tr>
                    ) : (
                      reconRows.map((rec) => {
                        const variance =
                          rec.variance_amount ?? Number(rec.bank_amount) - Number(rec.system_amount);
                        return (
                          <tr key={rec.id}>
                            <td className="px-3 py-2">{formatShortDate(rec.reconciliation_date)}</td>
                            <td className="px-3 py-2 font-mono font-semibold">{rec.bank_reference}</td>
                            <td className="px-3 py-2">{formatRupiah(rec.bank_amount)}</td>
                            <td className="px-3 py-2">{formatRupiah(rec.system_amount)}</td>
                            <td className="px-3 py-2 font-semibold text-rose-600">
                              {variance === 0 ? 'Rp 0' : formatRupiah(variance)}
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant={rec.status === 'cocok' ? 'success' : 'danger'}>{rec.status}</Badge>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <PermissionGate permission={KEUANGAN_WRITE_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditRecon(rec)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingDelete({
                                      id: rec.id,
                                      label: rec.bank_reference,
                                      kind: 'reconciliation',
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                </Button>
                              </PermissionGate>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Konfirmasi Hapus Data Keuangan"
        description="Penghapusan transaksi atau anggaran akan tercatat di log audit keuangan."
        affectedItemName={pendingDelete?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        error={deleteError}
      />
    </div>
  );
}
