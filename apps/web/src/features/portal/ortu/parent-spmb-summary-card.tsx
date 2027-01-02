'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Download, FileCheck2, PackageCheck } from 'lucide-react';
import { apiFetch } from '@/features/ppdb/api-fetch';

interface PaymentStatusSummary {
  verified: boolean;
  receipt_no: string | null;
  amount: number | string | null;
  verified_at: string | null;
  has_proof: boolean;
  rejection_reason: string | null;
  receipt_download_url: string | null;
}

interface UniformStatusItem {
  uniform_item_id: string;
  item_name: string;
  item_code: string | null;
  category: string | null;
  size: string | null;
  quantity: number;
  is_delivered: boolean;
  delivered_at: string | null;
  delivered_by_name: string | null;
  received_by_name: string | null;
  notes: string | null;
}

interface ChildSpmbSummary {
  has_spmb_record: boolean;
  applicant_id: string | null;
  registration_no?: string;
  full_name?: string;
  program_choice?: string;
  admission_type?: string;
  payments?: {
    dpp: PaymentStatusSummary;
    uniform: PaymentStatusSummary;
  } | null;
  uniforms: UniformStatusItem[];
}

function formatRupiahSimple(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 'Sesuai Tagihan';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
}

export function ParentSpmbSummaryCard({ childId }: { childId: string }) {
  const [summary, setSummary] = useState<ChildSpmbSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<'dpp' | 'uniform' | null>(null);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setDownloadErr(null);

    apiFetch(`/api/v1/me/children/${childId}/spmb-summary`, {
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) setSummary(json?.data ?? null);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [childId]);

  async function handleDownloadReceipt(kind: 'dpp' | 'uniform') {
    if (!summary?.applicant_id) return;
    setDownloading(kind);
    setDownloadErr(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${summary.applicant_id}/digital-receipt/${kind}`, {
        headers: { Accept: 'application/pdf' },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message ?? 'Gagal mengunduh kwitansi digital.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kwitansi-${kind}-${summary.registration_no ?? 'spmb'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setDownloadErr(err instanceof Error ? err.message : 'Gagal mengunduh kwitansi digital.');
    } finally {
      setDownloading(null);
    }
  }

  if (loading || !summary?.has_spmb_record || !summary.payments) {
    return null;
  }

  const deliveredCount = summary.uniforms.filter((u) => u.is_delivered).length;
  const totalUniforms = summary.uniforms.length;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Bukti Pembayaran Digital Daftar Ulang &amp; Status Seragam (SPMB)
            </h3>
            <p className="text-xs text-slate-500">
              No. Pendaftaran {summary.registration_no} &middot; Kwitansi resmi otomatis muncul setelah verifikasi panitia.
            </p>
          </div>
        </div>
      </div>

      {downloadErr && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {downloadErr}
        </div>
      )}

      {/* 2 Kartu Kwitansi Digital: Daftar Ulang & Seragam */}
      <div className="grid gap-3 md:grid-cols-2">
        {(
          [
            { key: 'dpp', title: 'Pembayaran Daftar Ulang (VA Sistem UM)', data: summary.payments.dpp },
            { key: 'uniform', title: 'Pembayaran Seragam & Perlengkapan', data: summary.payments.uniform },
          ] as const
        ).map(({ key, title, data }) => (
          <div
            key={key}
            className={`rounded-xl border p-3.5 ${
              data.verified
                ? 'border-emerald-200 bg-emerald-50/60'
                : data.rejection_reason
                  ? 'border-rose-200 bg-rose-50/50'
                  : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">{title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Nominal: <span className="font-semibold">{formatRupiahSimple(data.amount)}</span>
                </p>
              </div>
              {data.verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Lunas Terverifikasi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  <Clock className="h-3 w-3" /> {data.has_proof ? 'Menunggu Verifikasi' : 'Belum Diunggah'}
                </span>
              )}
            </div>

            {data.verified && data.receipt_no && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/70 pt-2.5">
                <div className="text-[11px] text-emerald-900">
                  No. Kwitansi: <span className="font-mono font-bold">{data.receipt_no}</span>
                </div>
                <button
                  type="button"
                  disabled={downloading === key}
                  onClick={() => handleDownloadReceipt(key)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading === key ? 'Mengunduh...' : 'Unduh Bukti Digital PDF'}
                </button>
              </div>
            )}

            {data.rejection_reason && !data.verified && (
              <p className="mt-2 text-[11px] text-rose-700">Catatan Revisi: {data.rejection_reason}</p>
            )}
          </div>
        ))}
      </div>

      {/* Checklist Status Penyerahan Seragam */}
      {totalUniforms > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <p className="text-xs font-bold text-slate-800">Status Penerimaan Seragam Sekolah</p>
            </div>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
              {deliveredCount} / {totalUniforms} item diterima
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {summary.uniforms.map((u) => (
              <div
                key={u.uniform_item_id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  u.is_delivered ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800">{u.item_name}</p>
                  <p className="text-[11px] text-slate-500">
                    Ukuran: <span className="font-semibold">{u.size ?? 'Belum dipilih'}</span>
                    {u.is_delivered && u.received_by_name ? ` • Diterima: ${u.received_by_name}` : ''}
                  </p>
                </div>
                {u.is_delivered ? (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Sudah Diterima
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Belum Diterima
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
