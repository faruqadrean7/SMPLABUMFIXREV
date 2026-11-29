'use client';

import React, { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import { useChildTahfidz } from '@/lib/use-guardian-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { StudentReportPortalSection } from '@/components/shared/student-report-portal-section';
import { TahfidzRecordsView } from '@/components/shared/tahfidz-records-view';

export default function OrtuNilaiPage() {
  const [activeTab, setActiveTab] = useState<'nilai' | 'progress' | 'semester' | 'tahfidz'>('nilai');
  const { guardian, activeChild, activeChildId, setActiveChildId, activeGrades, isLoading, isError, refetchAll } =
    useGuardian();
  const childTahfidzQuery = useChildTahfidz(activeChildId);
  const showTahfidzTab =
    childTahfidzQuery?.data?.program_type === 'tahfidz' ||
    (childTahfidzQuery?.data?.records?.length ?? 0) > 0;
  const children = guardian?.children ?? [];
  const grades = (activeGrades ?? []).filter((g) => typeof g.final_score === 'number');

  if (isLoading) return <div className="py-20"><LoadingSpinner label="Memuat nilai..." size="lg" /></div>;
  if (isError) return <div className="py-16"><ErrorState message="Gagal memuat nilai. Coba lagi." onRetry={() => refetchAll()} /></div>;

  return (
    <div className="flex flex-col gap-3.5 text-slate-900">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold tracking-tight">Nilai Akademik &amp; Rapor Resmi</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {activeChild?.name} &middot; {activeChild?.class_name}
          </p>
        </div>
        {children.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveChildId(c.id)}
                className={
                  'px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ' +
                  (c.id === activeChildId
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100')
                }
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'nilai' as const, label: 'Nilai Mapel' },
          { key: 'progress' as const, label: 'E-Progress Report' },
          { key: 'semester' as const, label: 'E-Rapor Semester' },
          ...(showTahfidzTab ? [{ key: 'tahfidz' as const, label: 'Capaian Tahfidz' }] : []),
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
        {activeTab === 'nilai' && (
          <>
            {grades.length === 0 ? (
              <EmptyState title="Nilai belum tersedia" description="Guru belum menginput nilai untuk periode berjalan." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                      <th className="py-2 pr-3 font-bold">Mata Pelajaran</th>
                      <th className="py-2 px-2 font-bold text-center">KKTP</th>
                      <th className="py-2 px-2 font-bold text-center">Formatif</th>
                      <th className="py-2 px-2 font-bold text-center">Sumatif</th>
                      <th className="py-2 px-2 font-bold text-center">STS</th>
                      <th className="py-2 px-2 font-bold text-center">Akhir</th>
                      <th className="py-2 pl-2 font-bold text-center">Predikat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((g) => (
                      <tr key={g.subject_code} className="border-b border-slate-100">
                        <td className="py-2 pr-3">
                          <p className="font-semibold">{g.subject_name}</p>
                          <p className="text-[11px] text-slate-500">{g.teacher_name}</p>
                        </td>
                        <td className="py-2 px-2 text-center text-slate-500">{g.kktp}</td>
                        <td className="py-2 px-2 text-center">{g.formative_avg}</td>
                        <td className="py-2 px-2 text-center">{g.summative_avg}</td>
                        <td className="py-2 px-2 text-center">{g.sts_score}</td>
                        <td className="py-2 px-2 text-center font-bold">{g.final_score}</td>
                        <td className="py-2 pl-2 text-center">
                          <span
                            className={
                              'px-2 py-0.5 rounded-md text-[11px] font-bold ' +
                              (g.status === 'Tuntas' ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white')
                            }
                          >
                            {g.predicate}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'progress' && (
          <StudentReportPortalSection mode="progress" studentId={activeChildId || undefined} />
        )}

        {activeTab === 'semester' && (
          <StudentReportPortalSection mode="semester" studentId={activeChildId || undefined} />
        )}

        {activeTab === 'tahfidz' && (
          <TahfidzRecordsView
            data={childTahfidzQuery?.data}
            isLoading={Boolean(childTahfidzQuery?.isLoading)}
            isError={Boolean(childTahfidzQuery?.isError)}
            onRetry={() => childTahfidzQuery?.refetch?.()}
            showSummaryBanner
          />
        )}
      </div>
    </div>
  );
}
