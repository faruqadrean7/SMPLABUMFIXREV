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
        right={<ChildSwitcher children={children} activeId={activeChildId} onSelect={setActiveChildId} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <OrtuStatTile label="Prestasi" value={String(prestasi.length)} sub="Catatan positif" tone="emerald" />
        <OrtuStatTile label="Pelanggaran" value={String(pelanggaran.length)} sub="Catatan negatif" tone="rose" />
      </div>

      <OrtuPanel tone="violet" icon={<Award className="h-4 w-4" />} title="Riwayat Poin Sikap">
        {points.length === 0 ? (
          <EmptyState title="Belum ada catatan poin" description="Belum ada poin prestasi maupun pelanggaran tercatat." />
        ) : (
          <div className="space-y-2">
            {points.map((p) => (
              <div key={p.id} className={'rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-900/5 border-l-4 ' + (p.kind === 'prestasi' ? 'border-l-emerald-600' : 'border-l-rose-600')}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold truncate">{p.title}</h4>
                    <p className="text-[11px] text-slate-500">{p.category} &middot; {fmt(p.point_date)} &middot; {p.recorder_name}</p>
                  </div>
                  <span className={'px-2.5 py-0.5 rounded-md text-xs font-bold shrink-0 ' + (p.kind === 'prestasi' ? 'bg-emerald-700 text-white' : 'bg-rose-600 text-white')}>
                    {p.kind === 'prestasi' ? '+' : ''}{p.points}
                  </span>
                </div>
                {p.note && <p className="text-[11px] text-slate-600 mt-1">{p.note}</p>}
              </div>
            ))}
          </div>
        )}
      </OrtuPanel>
    </div>
  );
}
