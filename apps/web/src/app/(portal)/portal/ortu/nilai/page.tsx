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
import { GuardianMobileGrades } from '@/features/portal/ortu/guardian-mobile-ui';
import { ChildSwitcher, OrtuPageHeader, OrtuPanel } from '@/features/portal/ortu/ortu-ui';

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
      <OrtuPageHeader
        icon={<FileCheck2 className="h-4 w-4" />}
        title="Nilai Akademik & Rapor Resmi"
        description={
          <>
            {activeChild?.name} &middot; {activeChild?.class_name}
          </>
        }
        right={<ChildSwitcher items={children} activeId={activeChildId} onSelect={setActiveChildId} />}
      />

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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === tab.key
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <OrtuPanel tone="sky" icon={<FileCheck2 className="h-4 w-4" />} title="Rincian Nilai & Rapor">
        {activeTab === 'nilai' && (
          <>
            {grades.length === 0 ? (
              <EmptyState title="Nilai belum tersedia" description="Guru belum menginput nilai untuk periode berjalan." />
            ) : (
              <div>
                <GuardianMobileGrades grades={grades} />
                <div className="hidden lg:block overflow-x-auto">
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
      </OrtuPanel>
    </div>
  );
}
