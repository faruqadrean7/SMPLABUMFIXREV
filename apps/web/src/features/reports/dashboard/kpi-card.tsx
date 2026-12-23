'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  description?: string;
  icon: React.ReactNode;
  href?: string;
  /** Membuka drill-down di tempat (tanpa pindah halaman). */
  onClick?: () => void;
  tone?: 'default' | 'warning' | 'danger' | 'success';
  loading?: boolean;
  error?: string | null;
  testId?: string;
}

const toneClass: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'text-slate-900',
  warning: 'text-amber-600',
  danger: 'text-rose-600',
  success: 'text-emerald-600',
};

const INTERACTIVE_CLASS =
  'group block w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-brand-blue hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue';

export function KpiCard({
  label,
  value,
  description,
  icon,
  href,
  onClick,
  tone = 'default',
  loading,
  error,
  testId,
}: KpiCardProps) {
  const body = (
    <div className="campus-kpi flex h-full flex-col justify-between gap-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span className="campus-symbol text-slate-400" aria-hidden="true">
          {icon}
        </span>
      </div>

      {loading ? (
        <div className="h-8 w-20 animate-pulse rounded bg-slate-200" aria-hidden="true" />
      ) : error ? (
        <p className="text-sm font-semibold text-rose-600">Gagal dimuat</p>
      ) : (
        <p className={`text-2xl font-bold tabular-nums ${toneClass[tone]}`} data-testid={testId}>
          {value}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">{error ?? description}</p>
        {href || onClick ? (
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        ) : null}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={INTERACTIVE_CLASS}
        aria-label={`${label}: lihat rincian`}
        aria-haspopup="dialog"
      >
        {body}
      </button>
    );
  }

  if (href) {
    return (
      <Link href={href} className={INTERACTIVE_CLASS} aria-label={`${label}: buka detail`}>
        {body}
      </Link>
    );
  }

  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">{body}</div>;
}
