'use client';

import React from 'react';

export interface ChartSeries {
  label: string;
  color: string;
  values: Array<number | null>;
}

interface TrendChartProps {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  unit?: string;
  ariaLabel: string;
  /** Nilai maksimum sumbu Y; jika tidak diisi dihitung otomatis. */
  maxValue?: number;
}

/**
 * Grafik garis SVG ringan tanpa dependensi eksternal.
 * Alasan: proyek belum memiliki charting library, dan kebutuhan dashboard
 * hanya butuh line/bar sederhana. SVG murni menghindari tambahan bundle
 * (recharts ~100KB) sekaligus menjaga aksesibilitas (aria-label + tabel fallback).
 */
export function TrendChart({ labels, series, height = 200, unit = '', ariaLabel, maxValue }: TrendChartProps) {
  const width = 720;
  const padding = { top: 14, right: 14, bottom: 26, left: 40 };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;

  const allValues = series.flatMap((s) => s.values).filter((v): v is number => v !== null && Number.isFinite(v));
  const autoMax = allValues.length > 0 ? Math.max(...allValues) : 1;
  const max = Math.max(maxValue ?? autoMax, 1);
  const steps = 4;

  const x = (index: number) => padding.left + (labels.length <= 1 ? plotW / 2 : (index / (labels.length - 1)) * plotW);
  const y = (value: number) => padding.top + plotH - (Math.max(0, Math.min(value, max)) / max) * plotH;

  const buildPath = (values: Array<number | null>) => {
    const segments: string[] = [];
    let started = false;
    values.forEach((value, index) => {
      if (value === null || !Number.isFinite(value)) {
        started = false;
        return;
      }
      segments.push(`${started ? 'L' : 'M'}${x(index).toFixed(1)},${y(value).toFixed(1)}`);
      started = true;
    });
    return segments.join(' ');
  };

  const tickLabels = labels.length <= 6
    ? labels
    : [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]];

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} className="w-full h-auto">
        {Array.from({ length: steps + 1 }).map((_, i) => {
          const value = (max / steps) * i;
          const yPos = y(value);
          return (
            <g key={i}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={yPos}
                y2={yPos}
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text x={padding.left - 6} y={yPos + 3} textAnchor="end" fontSize={9} fill="#64748b">
                {Math.round(value)}
                {unit}
              </text>
            </g>
          );
        })}

        {tickLabels.map((label, i) => {
          const index = labels.length <= 6 ? i : i === 0 ? 0 : i === 1 ? Math.floor(labels.length / 2) : labels.length - 1;
          return (
            <text key={label + i} x={x(index)} y={height - 8} textAnchor="middle" fontSize={9} fill="#64748b">
              {label}
            </text>
          );
        })}

        {series.map((s) => (
          <g key={s.label}>
            <path d={buildPath(s.values)} fill="none" stroke={s.color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
            {s.values.map((value, index) =>
              value === null || !Number.isFinite(value) ? null : (
                <circle key={index} cx={x(index)} cy={y(value)} r={2.4} fill={s.color}>
                  <title>{`${s.label} • ${labels[index]}: ${value}${unit}`}</title>
                </circle>
              )
            )}
          </g>
        ))}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface BarListProps {
  items: Array<{ label: string; value: number }>;
  unit?: string;
  emptyLabel?: string;
}

export function BarList({ items, unit = '', emptyLabel = 'Belum ada data.' }: BarListProps) {
  if (items.length === 0) {
    return <p className="text-xs text-slate-500 py-4 text-center">{emptyLabel}</p>;
  }

  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <ul className="space-y-2" aria-label="Distribusi data">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 truncate pr-2">{item.label}</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {item.value}
              {unit}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-blue"
              style={{ width: `${Math.max(4, Math.round((item.value / max) * 100))}%` }}
              aria-hidden="true"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ChartTableFallback({ headers, rows, caption }: { headers: string[]; rows: Array<Array<string | number>>; caption: string }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded">
        Lihat data tabel
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-slate-200 text-slate-600">
              {headers.map((h) => (
                <th key={h} scope="col" className="py-1.5 pr-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-slate-100 text-slate-700">
                {row.map((cell, j) => (
                  <td key={j} className="py-1.5 pr-3 tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
