'use client';

import React from 'react';

/**
 * Komponen tema bersama untuk seluruh Portal Orang Tua.
 * Hanya presentasi — tidak mengambil data dan tidak mengubah perilaku halaman.
 */

export const ORTU_TONE = {
  emerald: {
    icon: 'bg-emerald-600 text-white',
    soft: 'bg-emerald-50 text-emerald-700',
    blob: 'bg-emerald-100/70',
    link: 'text-emerald-700 hover:text-emerald-800',
    bar: 'bg-emerald-500',
  },
  sky: {
    icon: 'bg-sky-600 text-white',
    soft: 'bg-sky-50 text-sky-700',
    blob: 'bg-sky-100/70',
    link: 'text-sky-700 hover:text-sky-800',
    bar: 'bg-sky-500',
  },
  amber: {
    icon: 'bg-orange-500 text-white',
    soft: 'bg-orange-50 text-orange-700',
    blob: 'bg-orange-100/70',
    link: 'text-orange-700 hover:text-orange-800',
    bar: 'bg-orange-500',
  },
  violet: {
    icon: 'bg-violet-600 text-white',
    soft: 'bg-violet-50 text-violet-700',
    blob: 'bg-violet-100/70',
    link: 'text-violet-700 hover:text-violet-800',
    bar: 'bg-violet-500',
  },
  rose: {
    icon: 'bg-rose-600 text-white',
    soft: 'bg-rose-50 text-rose-700',
    blob: 'bg-rose-100/70',
    link: 'text-rose-700 hover:text-rose-800',
    bar: 'bg-rose-500',
  },
} as const;

export type OrtuTone = keyof typeof ORTU_TONE;

/** Kepala halaman: judul, konteks anak, dan slot aksi di kanan. */
export function OrtuPageHeader({
  title,
  description,
  icon,
  right,
}: {
  title: string;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="guardian-page-header flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900">{title}</h1>
          {description ? <p className="mt-0.5 truncate text-xs text-slate-500">{description}</p> : null}
        </div>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

/** Pemilih anak berbentuk pil, dipakai di beberapa halaman. */
export function ChildSwitcher({
  items,
  activeId,
  onSelect,
}: {
  items: Array<{ id: string; name: string }>;
  activeId?: string;
  onSelect: (id: string) => void;
}) {
  if (items.length <= 1) return null;

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih anak">
      {items.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c.id)}
          aria-pressed={c.id === activeId}
          className={
            'rounded-full px-3 py-1.5 text-xs font-bold transition ' +
            (c.id === activeId
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')
          }
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

/** Panel bersudut lembut dengan header opsional (terang atau hijau tua). */
export function OrtuPanel({
  icon,
  title,
  subtitle,
  action,
  tone = 'emerald',
  variant = 'plain',
  children,
  className = '',
}: {
  icon?: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  tone?: OrtuTone;
  variant?: 'plain' | 'dark';
  children: React.ReactNode;
  className?: string;
}) {
  const t = ORTU_TONE[tone];
  const isDark = variant === 'dark';

  return (
    <section
      className={`guardian-panel overflow-hidden rounded-2xl bg-white shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 ${className}`}
    >
      {title ? (
        <header
          className={
            isDark
              ? 'flex items-center justify-between gap-2 bg-emerald-800 px-4 py-3 text-white'
              : 'flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3'
          }
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {icon ? (
              <span
                className={
                  isDark
                    ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white'
                    : `flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.soft}`
                }
              >
                {icon}
              </span>
            ) : null}
            <div className="min-w-0">
              <h2 className={`truncate text-sm font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {title}
              </h2>
              {subtitle ? (
                <p className={`truncate text-xs ${isDark ? 'text-emerald-100' : 'text-slate-500'}`}>{subtitle}</p>
              ) : null}
            </div>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={isDark ? 'bg-slate-50/60 p-3.5' : 'p-3.5'}>{children}</div>
    </section>
  );
}

/** Kartu angka ringkas untuk ringkasan di atas daftar. */
export function OrtuStatTile({
  label,
  value,
  sub,
  tone = 'emerald',
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: OrtuTone;
  icon?: React.ReactNode;
}) {
  const t = ORTU_TONE[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-3.5 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5">
      <div aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full ${t.blob}`} />
      <div className="relative flex items-center gap-2">
        {icon ? (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.icon}`}>{icon}</span>
        ) : null}
        <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
      </div>
      <p className="relative mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">{value}</p>
      {sub ? <p className="relative mt-0.5 truncate text-xs text-slate-500">{sub}</p> : null}
    </div>
  );
}
