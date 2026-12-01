import React from 'react';
import Link from 'next/link';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { Labi, type LabiExpression } from './labi';

/**
 * Reusable playful UI primitives for the student portal. Presentation only —
 * they carry no data logic. Colors come from the `.portal-siswa` scoped theme.
 */

type Tone = 'coral' | 'sun' | 'mint' | 'grape' | 'sky';

export function StudentPageHeader({
  title,
  subtitle,
  icon: Icon,
  expression,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  expression?: LabiExpression;
}) {
  return (
    <div className="siswa-hero siswa-card relative mb-4 flex items-center gap-3.5 sm:gap-4 overflow-hidden px-4 sm:px-5 py-4 text-white shadow-md">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15 blur-xl"
      />
      {Icon && (
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 border border-white/25 backdrop-blur-xs shadow-2xs">
          <Icon className="h-5 w-5 text-white" />
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <h1 className="truncate text-lg font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm font-medium text-white/90">{subtitle}</p>}
      </div>
      {expression && (
        <div className="relative ml-auto hidden shrink-0 sm:block">
          <Labi expression={expression} size={56} />
        </div>
      )}
    </div>
  );
}

export function StatTile({
  label,
  value,
  icon: Icon,
  tone = 'sky',
  unit,
  sub,
  href,
  cta,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  unit?: string;
  sub?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className={`portal-card portal-card-hover tile-${tone} flex flex-col justify-between p-3.5 sm:p-4`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {Icon && (
            <div className={`portal-chip tile-${tone} flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
          )}
          <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
            {label}
          </span>
        </div>
      </div>
      <div className="mt-2.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums text-slate-900 sm:text-3xl">
            {value}
          </span>
          {unit && <span className="text-xs font-semibold text-slate-400">{unit}</span>}
        </div>
        {sub && <p className="mt-0.5 truncate text-xs font-medium text-slate-500">{sub}</p>}
      </div>
      {href && cta && (
        <div className="mt-2.5 border-t border-slate-100 pt-2">
          <Link href={href} className="flex items-center justify-between text-xs font-bold text-slate-700 transition-colors hover:text-blue-900">
            <span>{cta}</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`portal-card p-4 ${className}`}>
      {title && <h3 className="mb-3 text-sm font-extrabold text-slate-800">{title}</h3>}
      {children}
    </div>
  );
}
