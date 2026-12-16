'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { PermissionGate } from '@/components/shared/permission-gate';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface UniformItem {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  available_sizes: string[];
  target_gender: 'all' | 'L' | 'P';
  stock_qty: number;
  is_active: boolean;
  sort_order: number;
}

interface ApplicantUniformEntry {
  uniform_item_id: string;
  item_name: string;
  item_code: string | null;
  category: string | null;
  available_sizes: string[];
  record_id: string | null;
  size: string | null;
  quantity: number;
  is_delivered: boolean;
  delivered_at: string | null;
  delivered_by_name: string | null;
  received_by_name: string | null;
  notes: string | null;
}

interface ApplicantDistributionRow {
  applicant_id: string;
  student_id: string | null;
  registration_no: string;
  full_name: string;
  gender: string | null;
  status: string;
  program_choice: string | null;
  wave_name: string | null;
  uniform_paid_verified: boolean;
  uniform_receipt_no: string | null;
  delivered_count: number;
  total_items_count: number;
  is_all_delivered: boolean;
  items: ApplicantUniformEntry[];
}

interface RecapSizeRow {
  size: string;
  needed_qty: number;
  delivered_qty: number;
  shortage_qty: number;
}

interface RecapItemRow {
  uniform_item_id: string;
  name: string;
  code: string | null;
  category: string | null;
  target_gender: string;
  stock_qty: number;
  needed_qty: number;
  delivered_qty: number;
  shortage_qty: number;
  stock_gap_qty: number;
  pending_size_selection_qty: number;
  by_size: RecapSizeRow[];
}

interface DistributionPayload {
  items: UniformItem[];
  applicants: ApplicantDistributionRow[];
  recap: RecapItemRow[];
  totals: {
    applicants_count: number;
    uniform_paid_count: number;
    total_needed_qty: number;
    total_delivered_qty: number;
    total_shortage_qty: number;
  };
}

export default function AdminPpdbSeragamPage() {
  return (
    <PermissionGate permission={['ppdb.applicant.read', 'ppdb.applicant.verify', 'ppdb.wave.manage']}>
      <PpdbSeragamManager />
    </PermissionGate>
  );
}

function PpdbSeragamManager() {
  const [data, setData] = useState<DistributionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<'checklist' | 'recap' | 'master'>('checklist');

  const [search, setSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'incomplete' | 'complete'>('all');
  const [savingApplicantId, setSavingApplicantId] = useState<string | null>(null);
  const [draftChanges, setDraftChanges] = useState<
    Record<string, Record<string, { size: string; is_delivered: boolean; received_by_name: string }>>
  >({});

  // Master item form state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [itemCategory, setItemCategory] = useState('Seragam Harian');
  const [itemSizesText, setItemSizesText] = useState('S, M, L, XL, XXL, 3XL');
  const [itemGender, setItemGender] = useState<'all' | 'L' | 'P'>('all');
  const [itemStock, setItemStock] = useState('0');
  const [savingItem, setSavingItem] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadDistributions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (deliveryFilter !== 'all') params.set('delivery_status', deliveryFilter);
      const res = await apiFetch(`/api/v1/ppdb/uniform-distributions?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memuat data seragam SPMB.');
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data seragam.');
    } finally {
      setLoading(false);
    }
  }, [search, deliveryFilter]);

  useEffect(() => {
    loadDistributions();
  }, [loadDistributions]);

  function getEntryState(appId: string, entry: ApplicantUniformEntry) {
    return (
      draftChanges[appId]?.[entry.uniform_item_id] ?? {
        size: entry.size ?? '',
        is_delivered: entry.is_delivered,
        received_by_name: entry.received_by_name ?? '',
      }
    );
  }

  function updateEntryState(
    appId: string,
    entry: ApplicantUniformEntry,
    patch: Partial<{ size: string; is_delivered: boolean; received_by_name: string }>
  ) {
    const current = getEntryState(appId, entry);
    setDraftChanges((prev) => ({
      ...prev,
      [appId]: {
        ...(prev[appId] ?? {}),
        [entry.uniform_item_id]: {
          ...current,
          ...patch,
        },
      },
    }));
  }

  async function saveApplicantChecklist(app: ApplicantDistributionRow) {
    setSavingApplicantId(app.applicant_id);
    setError(null);
    setFeedback(null);
    try {
      const payloadItems = app.items.map((entry) => {
        const state = getEntryState(app.applicant_id, entry);
        return {
          uniform_item_id: entry.uniform_item_id,
          size: state.size || null,
          quantity: entry.quantity || 1,
          is_delivered: state.is_delivered,
          received_by_name: state.received_by_name.trim() || null,
        };
      });

      const res = await apiFetch(`/api/v1/ppdb/applications/${app.applicant_id}/uniforms`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: payloadItems }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan checklist seragam.');
      setFeedback(`Checklist seragam untuk ${app.full_name} berhasil disimpan.`);
      setDraftChanges((prev) => {
        const copy = { ...prev };
        delete copy[app.applicant_id];
        return copy;
      });
      await loadDistributions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan checklist seragam.');
    } finally {
      setSavingApplicantId(null);
    }
  }

  async function handleSaveMasterItem(e: FormEvent) {
    e.preventDefault();
    if (!itemName.trim()) return;
    setSavingItem(true);
    setError(null);
    setFeedback(null);
    try {
      const sizes = itemSizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const url = editingItemId
        ? `/api/v1/ppdb/uniform-items/${editingItemId}`
        : '/api/v1/ppdb/uniform-items';
      const method = editingItemId ? 'PATCH' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: itemName.trim(),
          code: itemCode.trim() || null,
          category: itemCategory.trim() || 'Seragam Sekolah',
          available_sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL', 'XXL', '3XL', 'All Size'],
          target_gender: itemGender,
          stock_qty: Math.max(0, Number(itemStock || 0)),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan item seragam.');
      setFeedback(json.message ?? 'Item seragam berhasil disimpan.');
      resetItemForm();
      await loadDistributions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan item seragam.');
    } finally {
      setSavingItem(false);
    }
  }

  function startEditItem(item: UniformItem) {
    setEditingItemId(item.id);
    setItemName(item.name);
    setItemCode(item.code ?? '');
    setItemCategory(item.category ?? 'Seragam Harian');
    setItemSizesText((item.available_sizes ?? []).join(', '));
    setItemGender(item.target_gender ?? 'all');
    setItemStock(String(item.stock_qty ?? 0));
  }

  function resetItemForm() {
    setEditingItemId(null);
    setItemName('');
    setItemCode('');
    setItemCategory('Seragam Harian');
    setItemSizesText('S, M, L, XL, XXL, 3XL');
    setItemGender('all');
    setItemStock('0');
  }

  async function handleDeleteItem(id: string) {
    setConfirmDeleteId(null);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/v1/ppdb/uniform-items/${id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menghapus item seragam.');
      setFeedback('Item seragam berhasil dihapus.');
      await loadDistributions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus item seragam.');
    }
  }

  function exportRecapCsv() {
    if (!data?.recap) return;
    const rows: string[][] = [
      ['Nama Item', 'Kode', 'Kategori', 'Stok', 'Kebutuhan Total', 'Sudah Diterima', 'Kekurangan Belum Diterima', 'Selisih Stok Pengadaan', 'Rincian per Ukuran'],
    ];
    for (const r of data.recap) {
      const breakdown = r.by_size.map((b) => `${b.size}: butuh ${b.needed_qty}, terima ${b.delivered_qty}, kurang ${b.shortage_qty}`).join(' | ');
      rows.push([
        r.name,
        r.code ?? '',
        r.category ?? '',
        String(r.stock_qty),
        String(r.needed_qty),
        String(r.delivered_qty),
        String(r.shortage_qty),
        String(r.stock_gap_qty),
        breakdown,
      ]);
    }
    const safeCell = (val: string) => {
      const cleaned = String(val ?? '').replace(/\r?\n/g, ' ');
      const formulaSafe = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
      return `"${formulaSafe.replace(/"/g, '""')}"`;
    };
    const csv = rows.map((cols) => cols.map(safeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-seragam-spmb-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sub-Menu Seragam &amp; Perlengkapan (SPMB)</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Kelola item seragam yang dibagikan panitia, centang item yang sudah diterimakan ke Orang Tua, serta pantau rekap otomatis kekurangan yang perlu disediakan per item &amp; ukuran.
          </p>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      {data?.totals && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase text-slate-500">Murid Daftar Ulang</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{data.totals.applicants_count}</p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase text-slate-500">Bayar Seragam Lunas</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{data.totals.uniform_paid_count}</p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase text-slate-500">Total Kebutuhan Item</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{data.totals.total_needed_qty}</p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase text-slate-500">Sudah Diterimakan</p>
            <p className="mt-1 text-2xl font-bold text-teal-700">{data.totals.total_delivered_qty}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase text-amber-800">Kekurangan Disediakan</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">{data.totals.total_shortage_qty}</p>
          </div>
        </div>
      )}

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {feedback && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>}

      {/* Navigasi Tab */}
      <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2 shadow-xs">
        {[
          { id: 'checklist' as const, label: '1. Checklist Penyerahan ke Orang Tua' },
          { id: 'recap' as const, label: '2. Rekap Kebutuhan & Kekurangan' },
          { id: 'master' as const, label: `3. Master Item Seragam (${data?.items.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Checklist Penyerahan */}
      {tab === 'checklist' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4 shadow-xs">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama murid, nomor pendaftaran, atau NISN..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value as 'all' | 'incomplete' | 'complete')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">Semua Status Penyerahan</option>
              <option value="incomplete">Belum Lengkap Diterima</option>
              <option value="complete">Sudah Lengkap Diterima</option>
            </select>
          </div>

          {loading ? (
            <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">Memuat checklist seragam...</div>
          ) : !data || data.applicants.length === 0 ? (
            <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">
              Belum ada murid pada tahap daftar ulang / diterima untuk distribusi seragam, atau tambahkan master item seragam terlebih dahulu.
            </div>
          ) : (
            <div className="space-y-4">
              {data.applicants.map((app) => (
                <div key={app.applicant_id} className="rounded-xl border bg-white p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{app.full_name}</h3>
                        <span className="font-mono text-xs text-slate-500">{app.registration_no}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                          {app.gender === 'P' ? 'Perempuan' : 'Laki-laki'} &middot; {app.program_choice ?? 'reguler'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Pembayaran Seragam:{' '}
                        <strong className={app.uniform_paid_verified ? 'text-emerald-700' : 'text-amber-700'}>
                          {app.uniform_paid_verified
                            ? `Lunas Terverifikasi (${app.uniform_receipt_no ?? 'OK'})`
                            : 'Belum Diverifikasi Lunas'}
                        </strong>
                        {' • '}Penyerahan: <strong>{app.delivered_count}/{app.total_items_count}</strong> item
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={savingApplicantId === app.applicant_id || app.items.length === 0}
                      onClick={() => saveApplicantChecklist(app)}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {savingApplicantId === app.applicant_id ? 'Menyimpan...' : 'Simpan Checklist Seragam'}
                    </button>
                  </div>

                  {app.items.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Belum ada master item seragam aktif. Tambahkan item pada tab 3.
                    </p>
                  ) : (
                    <div className="grid gap-2.5 md:grid-cols-2">
                      {app.items.map((entry) => {
                        const state = getEntryState(app.applicant_id, entry);
                        const sizes =
                          Array.isArray(entry.available_sizes) && entry.available_sizes.length > 0
                            ? entry.available_sizes
                            : ['S', 'M', 'L', 'XL', 'XXL', '3XL', 'All Size'];
                        return (
                          <div
                            key={entry.uniform_item_id}
                            className={`rounded-lg border p-3 space-y-2 ${
                              state.is_delivered ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <label className="inline-flex items-start gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={state.is_delivered}
                                  onChange={(e) =>
                                    updateEntryState(app.applicant_id, entry, { is_delivered: e.target.checked })
                                  }
                                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                                />
                                <span>
                                  {entry.item_name}
                                  <span className="block font-normal text-[11px] text-slate-500">
                                    {entry.category ?? 'Seragam'} &middot; Centang bila sudah diserahkan ke Ortu
                                  </span>
                                </span>
                              </label>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <select
                                value={state.size}
                                onChange={(e) =>
                                  updateEntryState(app.applicant_id, entry, { size: e.target.value })
                                }
                                className="rounded-md border bg-white px-2.5 py-1.5 text-xs"
                              >
                                <option value="">-- Ukuran --</option>
                                {sizes.map((s) => (
                                  <option key={s} value={s}>
                                    Ukuran {s}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                placeholder="Nama penerima (Ortu/Wali)"
                                value={state.received_by_name}
                                onChange={(e) =>
                                  updateEntryState(app.applicant_id, entry, { received_by_name: e.target.value })
                                }
                                className="rounded-md border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Rekap Kebutuhan & Kekurangan */}
      {tab === 'recap' && (
        <div className="rounded-xl border bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Rekap Kebutuhan &amp; Kekurangan Seragam</h2>
              <p className="text-xs text-slate-500">
                Dihitung otomatis dari daftar murid daftar ulang / diterima dikurangi item yang sudah dicentang diterima Orang Tua.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportRecapCsv}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Unduh Rekap CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Cetak Rekap
              </button>
            </div>
          </div>

          {!data || data.recap.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada data master item seragam.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-600 uppercase">
                    <th className="p-3">Item Seragam</th>
                    <th className="p-3">Stok Gudang</th>
                    <th className="p-3">Kebutuhan Total</th>
                    <th className="p-3">Sudah Diterima</th>
                    <th className="p-3 text-amber-800">Kekurangan Disediakan</th>
                    <th className="p-3 text-rose-800">Kurang Belanja vs Stok</th>
                    <th className="p-3">Rincian Kekurangan per Ukuran</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.recap.map((r) => (
                    <tr key={r.uniform_item_id} className="align-top hover:bg-slate-50/70">
                      <td className="p-3">
                        <p className="font-bold text-slate-900">{r.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {r.category ?? '-'} &middot; Gender: {r.target_gender}
                        </p>
                      </td>
                      <td className="p-3 font-mono font-semibold">{r.stock_qty}</td>
                      <td className="p-3 font-mono font-bold text-slate-900">{r.needed_qty}</td>
                      <td className="p-3 font-mono font-bold text-emerald-700">{r.delivered_qty}</td>
                      <td className="p-3 font-mono font-bold text-amber-700">{r.shortage_qty}</td>
                      <td className="p-3 font-mono font-bold text-rose-700">{r.stock_gap_qty}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {r.by_size.map((b) => (
                            <span
                              key={b.size}
                              className={`rounded-md border px-2 py-0.5 text-[11px] ${
                                b.shortage_qty > 0
                                  ? 'border-amber-200 bg-amber-50 text-amber-900 font-semibold'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {b.size}: kurang {b.shortage_qty} (dari {b.needed_qty})
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Master Item Seragam */}
      {tab === 'master' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <form onSubmit={handleSaveMasterItem} className="rounded-xl border bg-white p-5 shadow-xs space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">
              {editingItemId ? 'Edit Item Seragam' : 'Tambah Item Seragam Panitia'}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700">Nama Item Seragam *</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Seragam Putih Biru / Batik Khas Sekolah"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Kode (Opsional)</label>
                <input
                  type="text"
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  placeholder="SRG-BATIK"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Kategori</label>
                <input
                  type="text"
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  placeholder="Seragam Harian / Olahraga / Atribut"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Untuk Jenis Kelamin</label>
                <select
                  value={itemGender}
                  onChange={(e) => setItemGender(e.target.value as 'all' | 'L' | 'P')}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="all">Semua (Laki-laki &amp; Perempuan)</option>
                  <option value="L">Khusus Laki-laki (L)</option>
                  <option value="P">Khusus Perempuan (P)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Stok Gudang Saat Ini</label>
                <input
                  type="number"
                  min={0}
                  value={itemStock}
                  onChange={(e) => setItemStock(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Daftar Ukuran (pisah koma)</label>
              <input
                type="text"
                value={itemSizesText}
                onChange={(e) => setItemSizesText(e.target.value)}
                placeholder="S, M, L, XL, XXL, 3XL"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="submit"
                disabled={savingItem}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingItem ? 'Menyimpan...' : editingItemId ? 'Simpan Perubahan' : '+ Tambah Item Seragam'}
              </button>
              {editingItemId && (
                <button
                  type="button"
                  onClick={resetItemForm}
                  className="rounded-lg border px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="rounded-xl border bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Daftar Item Seragam Panitia</h2>
            {!data || data.items.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada item seragam terdaftar. Tambahkan item pertama di sebelah kiri.</p>
            ) : (
              <div className="space-y-2.5">
                {data.items.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {item.name}
                        {item.code ? <span className="ml-2 font-mono text-xs text-slate-500">({item.code})</span> : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.category ?? '-'} &middot; Stok: <strong>{item.stock_qty}</strong> &middot; Ukuran:{' '}
                        {(item.available_sizes ?? []).join(', ')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
