import * as React from 'react';
import { cn } from '@/lib/utils';

export type InfoListStatusTone = 'warning' | 'success' | 'neutral' | 'muted';

export interface InfoListItem {
  id?: string;
  number?: string;
  title: string;
  description?: string;
  status?: string;
  tone?: InfoListStatusTone;
}

export interface InfoListPanelProps extends React.HTMLAttributes<HTMLElement> {
  title: string;
  subtitle?: string;
  meta?: string;
  items: InfoListItem[];
  footer?: React.ReactNode;
}

const TONE_CLASS: Record<InfoListStatusTone, string> = {
  warning: 'text-rose-700',
  success: 'text-emerald-700',
  neutral: 'text-slate-700',
  muted: 'text-slate-500',
};

/**
 * Panel daftar informasi tenang dengan satu container putih, garis pemisah tipis,
 * nomor opsional di kiri, isi di tengah, dan status teks biasa di kanan.
 */
export function InfoListPanel({
  title,
  subtitle,
  meta,
  items,
  footer,
  className,
  ...props
}: InfoListPanelProps) {
  const hasNumbers = items.some((item) => Boolean(item.number));

  return (
    <section
      className={cn('rounded-lg border border-slate-200 bg-white', className)}
      {...props}
    >
      <header className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 leading-snug">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-sm font-normal text-slate-500">{subtitle}</p>
          )}
        </div>
        {meta && (
          <span className="shrink-0 text-xs font-normal text-slate-500">{meta}</span>
        )}
      </header>

      <ul className="divide-y divide-slate-200">
        {items.map((item, idx) => (
          <li
            key={item.id ?? `${item.title}-${idx}`}
            className={cn(
              'flex flex-col gap-1.5 px-5 py-4 sm:grid sm:items-baseline sm:gap-x-4',
              hasNumbers ? 'sm:grid-cols-[2rem_1fr_auto]' : 'sm:grid-cols-[1fr_auto]'
            )}
          >
            {hasNumbers && (
              <span className="text-sm font-normal tabular-nums text-slate-400">
                {item.number ?? ''}
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                {item.title}
              </h3>
              {item.description && (
                <p className="mt-0.5 text-sm font-normal leading-relaxed text-slate-600">
                  {item.description}
                </p>
              )}
            </div>
            {item.status && (
              <span
                className={cn(
                  'shrink-0 text-sm font-medium sm:text-right',
                  TONE_CLASS[item.tone ?? 'neutral']
                )}
              >
                {item.status}
              </span>
            )}
          </li>
        ))}
      </ul>

      {footer && (
        <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-3">
          {footer}
        </div>
      )}
    </section>
  );
}
