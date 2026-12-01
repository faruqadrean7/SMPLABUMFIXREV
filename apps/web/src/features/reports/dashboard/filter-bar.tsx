'use client';

import React from 'react';
import { CalendarRange, Building2, RefreshCw, Filter, X } from 'lucide-react';
import type { ExecutiveFilterOptions, DashboardFilterParams } from '../types';

interface FilterBarProps {
  options?: ExecutiveFilterOptions;
  value: DashboardFilterParams;
  onChange: (next: DashboardFilterParams) => void;
  onRefresh: () => void;
  isFetching?: boolean;
  periodLabel?: string;
}

const selectClass =
  'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 shadow-xs focus:border-brand-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:bg-slate-100 disabled:text-slate-400';

export function DashboardFilterBar({ options, value, onChange, onRefresh, isFetching, periodLabel }: FilterBarProps) {
  const semesters = (options?.semesters ?? []).filter(
    (s) => !value.academic_year_id || s.academic_year_id === value.academic_year_id
  );

  const hasActiveFilter = Boolean(value.academic_year_id || value.semester_id || value.school_id);

  return (
    <section
      aria-label="Filter global dashboard"
      className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex items-center gap-2 pb-1 text-xs font-semibold text-slate-600">
            <Filter className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
            Filter
          </div>

          {options?.can_switch_school ? (
            <div className="w-full sm:w-52">
              <label htmlFor="filter-school" className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                <Building2 className="h-3 w-3" aria-hidden="true" />
                Sekolah
              </label>
              <select
                id="filter-school"
                className={selectClass}
                value={value.school_id ?? ''}
                onChange={(e) => onChange({ ...value, school_id: e.target.value || undefined })}
              >
                <option value="">Semua sekolah (global)</option>
                {(options?.schools ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="w-full sm:w-48">
            <label htmlFor="filter-year" className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
              <CalendarRange className="h-3 w-3" aria-hidden="true" />
              Tahun ajaran
            </label>
            <select
              id="filter-year"
              className={selectClass}
              value={value.academic_year_id ?? ''}
              onChange={(e) => {
                const nextYear = e.target.value || undefined;
                onChange({ ...value, academic_year_id: nextYear, semester_id: undefined });
              }}
            >
              <option value="">Aktif (otomatis)</option>
              {(options?.academic_years ?? []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                  {y.is_active ? ' • aktif' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-40">
            <label htmlFor="filter-semester" className="mb-1 block text-[11px] font-medium text-slate-600">
              Semester
            </label>
            <select
              id="filter-semester"
              className={selectClass}
              value={value.semester_id ?? ''}
              onChange={(e) => onChange({ ...value, semester_id: e.target.value || undefined })}
              disabled={semesters.length === 0}
            >
              <option value="">Aktif (otomatis)</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.is_active ? ' • aktif' : ''}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => onChange({})}
              className="inline-flex items-center gap-1 self-end rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <p className="text-[11px] text-slate-500" aria-live="polite">
            {periodLabel ?? 'Periode mengikuti tahun ajaran aktif'}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-blue"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isFetching ? 'Memuat…' : 'Perbarui'}
          </button>
        </div>
      </div>
    </section>
  );
}
