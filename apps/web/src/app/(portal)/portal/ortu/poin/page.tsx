'use client';

import React from 'react';
import { useGuardian } from '@/lib/guardian-context';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { Award } from 'lucide-react';
import { ChildSwitcher, OrtuPageHeader, OrtuPanel, OrtuStatTile } from '@/features/portal/ortu/ortu-ui';

function fmt(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function OrtuPoinPage() {
  const { guardian, activeChild, activeChildId, setActiveChildId, activePoints, isLoading, isError, refetchAll } = useGuardian();
  const children = guardian?.children ?? [];
  const points = activePoints ?? [];
  const prestasi = points.filter((p) => p.kind === 'prestasi');
  const pelanggaran = points.filter((p) => p.kind === 'pelanggaran');

  if (isLoading) return <div className="py-20"><LoadingSpinner label="Memuat poin sikap..." size="lg" /></div>;
  if (isError) return <div className="py-16"><ErrorState message="Gagal memuat poin. Coba lagi." onRetry={() => refetchAll()} /></div>;

  return (
    <div className="flex flex-col gap-3.5 text-slate-900">
      <OrtuPageHeader
        icon={<Award className="h-4 w-4" />}
        title="Poin Sikap & Kedisiplinan"
        description={
          <>
            {activeChild?.name} &middot; {prestasi.length} prestasi &middot; {pelanggaran.length} pelanggaran
          </>
        }
        right={<ChildSwitcher items={children} activeId={activeChildId} onSelect={setActiveChildId} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <OrtuStatTile label="Prestasi" value={String(prestasi.length)} sub="Catatan positif" tone="emerald" />
        <OrtuStatTile label="Pelanggaran" value={String(pelanggaran.length)} sub="Catatan negatif" tone="rose" />
      </div>

      <OrtuPanel tone="violet" icon={<Award className="h-4 w-4" />} title="Riwayat Poin Sikap">
        {points.length === 0 ? (
          <EmptyState title="Belum ada catatan poin" description="Belum ada poin prestasi maupun pelanggaran tercatat." />
        ) : (
          <div className="divide-y divide-slate-200 -mx-1">
            {points.map((p) => (
              <div key={p.id} className="px-2 py-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900">{p.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{p.category} &middot; {fmt(p.point_date)} &middot; {p.recorder_name}</p>
                  {p.note && <p className="text-xs text-slate-600 mt-1">{p.note}</p>}
                </div>
                <span className={'text-sm font-medium shrink-0 ' + (p.kind === 'prestasi' ? 'text-emerald-700' : 'text-rose-700')}>
                  {p.kind === 'prestasi' ? '+' : ''}{p.points} poin
                </span>
              </div>
            ))}
          </div>
        )}
      </OrtuPanel>
    </div>
  );
}
