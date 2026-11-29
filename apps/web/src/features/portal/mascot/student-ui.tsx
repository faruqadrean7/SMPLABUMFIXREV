import React from 'react';
import type { LucideIcon } from 'lucide-react';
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
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div className={`tile-${tone} siswa-card siswa-lift relative overflow-hidden p-3.5 sm:p-4 text-white shadow-md`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full bg-white/20"
      />
      {Icon && (
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -right-2 h-14 w-14 text-white/15"
        />
      )}
      <div className="relative flex items-center justify-between gap-2">
        {Icon && (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 border border-white/25 backdrop-blur-xs">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      <div className="relative mt-2.5 text-2xl sm:text-3xl font-extrabold leading-none tabular-nums">{value}</div>
      <div className="relative mt-1.5 text-xs font-bold tracking-wide opacity-95 truncate">{label}</div>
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
    <div className={`siswa-card border-2 border-indigo-50 bg-white p-4 shadow-sm ${className}`}>
      {title && <h3 className="mb-3 text-sm font-extrabold text-slate-800">{title}</h3>}
      {children}
    </div>
  );
}
