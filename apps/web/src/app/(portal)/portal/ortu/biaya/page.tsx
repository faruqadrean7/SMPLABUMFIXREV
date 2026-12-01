'use client';

import React from 'react';
import { useGuardian } from '@/lib/guardian-context';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { ParentFinanceTab } from '@/features/finance/components/parent-finance-tab';
import { Wallet } from 'lucide-react';
import { ChildSwitcher, OrtuPageHeader, OrtuPanel } from '@/features/portal/ortu/ortu-ui';

export default function OrtuBiayaPage() {
  const { guardian, activeChild, activeChildId, setActiveChildId, isLoading, isError, refetchAll } = useGuardian();
  const children = guardian?.children ?? [];

  if (isLoading) return <div className="py-20"><LoadingSpinner label="Memuat tagihan..." size="lg" /></div>;
  if (isError) return <div className="py-16"><ErrorState message="Gagal memuat tagihan. Coba lagi." onRetry={() => refetchAll()} /></div>;

  return (
    <div className="flex flex-col gap-4 text-slate-900">
      <OrtuPageHeader
        icon={<Wallet className="h-4 w-4" />}
        title="Tagihan & Pembayaran SPP Sekolah"
        description={
          <>
            {activeChild?.name} &middot; Informasi Virtual Account, panduan transfer, dan unggah slip konfirmasi.
          </>
        }
        right={<ChildSwitcher children={children} activeId={activeChildId} onSelect={setActiveChildId} />}
      />

      {activeChildId ? (
        <ParentFinanceTab childId={activeChildId} />
      ) : (
        <OrtuPanel tone="amber" icon={<Wallet className="h-4 w-4" />} title="Tagihan & Pembayaran">
          <p className="py-4 text-center text-xs text-slate-500">
            Pilih data siswa untuk melihat tagihan dan konfirmasi pembayaran.
          </p>
        </OrtuPanel>
      )}
    </div>
  );
}
