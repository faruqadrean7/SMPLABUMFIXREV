'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { X, Table2, AlertTriangle, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reportsApi } from '../reports-api';
import type { DashboardFilterParams, DrilldownMetric } from '../types';

interface DrillDownPanelProps {
  metric: DrilldownMetric | null;
  filters: DashboardFilterParams;
  periodLabel?: string;
  onClose: () => void;
}

/** Tautan modul sumber agar pengguna bisa menyelesaikan temuan di halaman aslinya. */
const MODULE_LINK: Partial<Record<DrilldownMetric, { href: string; label: string }>> = {
  students: { href: '/admin/master/students', label: 'Buka data induk siswa' },
  'attendance-unrecorded': { href: '/admin/academic/attendance', label: 'Buka presensi harian' },
  'syllabus-incomplete': { href: '/admin/academic/journals', label: 'Buka jurnal mengajar' },
  'grading-incomplete': { href: '/admin/academic/grades', label: 'Buka penilaian' },
  'pending-approvals': { href: '/admin/executive/approvals', label: 'Buka antrean persetujuan' },
};

const PER_PAGE = 10;

export function DrillDownPanel({ metric, filters, periodLabel, onClose }: DrillDownPanelProps) {
  const [page, setPage] = useState(1);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  // Setiap metrik/filter baru selalu mulai dari halaman 1 agar tidak ada halaman kosong.
  useEffect(() => {
    setPage(1);
  }, [metric, filters.school_id, filters.academic_year_id, filters.semester_id]);

  useEffect(() => {
    if (!metric) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [metric, onClose]);

  const query = useQuery({
    queryKey: ['exec', 'drilldown', metric, filters, page],
    queryFn: async () => (await reportsApi.getExecutiveDrilldown(metric as DrilldownMetric, { ...filters, page, per_page: PER_PAGE })).data,
    enabled: Boolean(metric),
    staleTime: 60 * 1000,
  });

  if (!metric) return null;

  const data = query.data;
  const moduleLink = MODULE_LINK[metric];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 backdrop-blur-xs sm:p-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drilldown-title"
        data-testid="drilldown-panel"
        className="my-4 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-blue">
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Rincian data
            </p>
            <h2 id="drilldown-title" className="mt-0.5 text-base font-bold text-slate-900">
              {data?.title ?? 'Memuat rincian…'}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {periodLabel ? `${periodLabel} • ` : ''}
              {data ? `${data.meta.total} baris` : 'Menghitung baris…'}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4" aria-live="polite">
          {query.isLoading ? (
            <div className="space-y-2" aria-busy="true">
              <span className="sr-only">Memuat rincian data…</span>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : query.isError ? (
            <div role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Gagal memuat rincian data.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 h-7 px-2 text-[11px]"
                onClick={() => query.refetch()}
              >
                Coba lagi
              </Button>
            </div>
          ) : !data || data.rows.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-xs text-slate-600">
              Tidak ada baris untuk filter dan periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">{data.title}</caption>
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    {data.columns.map((col) => (
                      <th key={col.key} scope="col" className="whitespace-nowrap py-2 pr-3 font-semibold">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr key={(row.id as string) ?? index} className="border-b border-slate-100 text-slate-700">
                      {data.columns.map((col) => (
                        <td key={col.key} className="py-2 pr-3 align-top">
                          {row[col.key] === null || row[col.key] === undefined ? '—' : String(row[col.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              disabled={!data || data.meta.current_page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman rincian sebelumnya"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Sebelumnya
            </Button>
            <span className="px-1 text-[11px] text-slate-500">
              Halaman {data?.meta.current_page ?? 1} dari {data?.meta.last_page ?? 1}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              disabled={!data || data.meta.current_page >= data.meta.last_page}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Halaman rincian berikutnya"
            >
              Berikutnya
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          {moduleLink ? (
            <Link
              href={moduleLink.href}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
            >
              {moduleLink.label}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
