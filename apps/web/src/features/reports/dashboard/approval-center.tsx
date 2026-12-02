'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, XCircle, Clock, Inbox, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ApprovalQueue, ApprovalQueueItem } from '../types';

interface ApprovalCenterProps {
  data?: ApprovalQueue;
  loading?: boolean;
  error?: string | null;
  onDecide: (id: string, action: 'approve' | 'reject', notes?: string) => Promise<void>;
  approvalsHref?: string;
}

const categoryLabel: Record<string, string> = {
  leave_request: 'Izin / Cuti',
  facility_purchase: 'Peminjaman Fasilitas',
  report_card: 'Pengesahan E-Rapor',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function ApprovalCenter({ data, loading, error, onDecide, approvalsHref = '/admin/executive/approvals' }: ApprovalCenterProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  const items: ApprovalQueueItem[] = data?.items ?? [];
  const canManage = Boolean(data?.can_manage);

  const submit = async (item: ApprovalQueueItem, action: 'approve' | 'reject') => {
    let notes: string | undefined;
    if (action === 'reject') {
      const reason = rejectReason.trim();
      if (!reason) {
        setActionError('Alasan penolakan wajib diisi.');
        return;
      }
      notes = reason;
    }

    setBusyId(item.id);
    setActionError(null);
    try {
      await onDecide(item.id, action, notes);
      setRejectingId(null);
      setRejectReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Keputusan gagal diproses.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card data-testid="approval-center">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Pusat Persetujuan</CardTitle>
            <CardDescription className="text-xs text-slate-600">
              Antrean nyata dari workflow izin, peminjaman fasilitas, dan pengesahan e-rapor.
            </CardDescription>
          </div>
          <Badge variant="outline" className="shrink-0 bg-orange-50 text-orange-700 border-orange-200">
            {data?.total ?? 0} menunggu
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {actionError ? (
          <p role="alert" className="flex items-center gap-1.5 rounded-md bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {actionError}
          </p>
        ) : null}

        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            <span className="sr-only">Memuat antrean persetujuan…</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-lg bg-slate-50 px-3 py-6 text-center">
            <Inbox className="h-6 w-6 text-slate-400" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">Tidak ada pengajuan menunggu.</p>
            <p className="text-[11px] text-slate-500">Semua pengajuan pada periode ini sudah diputuskan.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.slice(0, 5).map((item) => (
              <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px] border-slate-200 text-slate-600">
                        {categoryLabel[item.category] ?? item.category}
                      </Badge>
                      <span className="truncate text-xs font-semibold text-slate-800">{item.title}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{item.details}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatDate(item.submittedAt)} • {item.requesterRole}
                    </p>
                  </div>

                  {canManage ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        disabled={busyId === item.id}
                        onClick={() => submit(item, 'approve')}
                        aria-label={`Setujui ${item.title}`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                        Setujui
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50"
                        disabled={busyId === item.id}
                        onClick={() => {
                          setRejectingId(item.id);
                          setRejectReason('');
                          setActionError(null);
                        }}
                        aria-label={`Tolak ${item.title}`}
                        aria-expanded={rejectingId === item.id}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                        Tolak
                      </Button>
                    </div>
                  ) : (
                    <Badge variant="outline" className="shrink-0 text-[10px] text-slate-500">
                      Hanya lihat
                    </Badge>
                  )}
                </div>

                {rejectingId === item.id ? (
                  <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50/60 p-2">
                    <label htmlFor={`reject-reason-${item.id}`} className="mb-1 block text-[11px] font-semibold text-rose-800">
                      Alasan penolakan (wajib)
                    </label>
                    <textarea
                      id={`reject-reason-${item.id}`}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={2}
                      maxLength={500}
                      className="w-full rounded-md border border-rose-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-rose-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      placeholder="Tuliskan alasan agar pemohon memahami keputusan."
                    />
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Button
                        size="sm"
                        className="h-7 bg-rose-600 px-2 text-[11px] text-white hover:bg-rose-700"
                        disabled={busyId === item.id || rejectReason.trim().length === 0}
                        onClick={() => submit(item, 'reject')}
                      >
                        Kirim penolakan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => {
                          setRejectingId(null);
                          setRejectReason('');
                        }}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 ? (
          <Link
            href={approvalsHref}
            className="inline-flex items-center text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
          >
            Lihat seluruh antrean persetujuan →
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}
