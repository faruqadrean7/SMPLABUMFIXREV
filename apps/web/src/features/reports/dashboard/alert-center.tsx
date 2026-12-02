'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { AlertCenterData } from '../types';

interface AlertCenterProps {
  data?: AlertCenterData;
  loading?: boolean;
  error?: string | null;
}

const severityMeta = {
  high: { label: 'Tinggi', className: 'bg-rose-50 text-rose-700 border-rose-200', Icon: AlertOctagon },
  medium: { label: 'Sedang', className: 'bg-amber-50 text-amber-700 border-amber-200', Icon: AlertTriangle },
  low: { label: 'Rendah', className: 'bg-slate-50 text-slate-600 border-slate-200', Icon: Info },
} as const;

export function AlertCenter({ data, loading, error }: AlertCenterProps) {
  const items = data?.items ?? [];

  return (
    <Card data-testid="alert-center">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Peringatan Operasional</CardTitle>
            <CardDescription className="text-xs text-slate-600">
              Dihasilkan dari kondisi data aktual, bukan daftar statis.
            </CardDescription>
          </div>
          <span className="shrink-0 rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {data?.total ?? 0} isu
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            <span className="sr-only">Memuat peringatan operasional…</span>
            {[0, 1].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-lg bg-emerald-50/60 px-3 py-6 text-center">
            <ShieldCheck className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            <p className="text-xs font-medium text-emerald-800">Tidak ada peringatan aktif.</p>
            <p className="text-[11px] text-emerald-700/80">Seluruh indikator operasional berada pada ambang normal.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((alert) => {
              const meta = severityMeta[alert.severity] ?? severityMeta.low;
              const Icon = meta.Icon;
              return (
                <li key={alert.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
                  <div className="flex items-start gap-2">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${meta.className}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">{alert.title}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{alert.description}</p>
                      {alert.link ? (
                        <Link
                          href={alert.link}
                          className="mt-1 inline-block text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
                        >
                          Tindak lanjuti →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
