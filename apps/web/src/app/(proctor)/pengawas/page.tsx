'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AccessDenied } from '@/components/shared/access-denied';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { useAuth } from '@/providers/auth-provider';
import LiveCbtMonitorPage from '@/app/(admin)/admin/cbt/monitor/page';
import { canAccessProctorWorkspace } from '@/lib/cbt/proctor-access';

export default function ProctorWorkspacePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/masuk?redirect=/pengawas');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return <LoadingSpinner label="Memverifikasi akses pengawas ruang..." size="lg" />;
  }

  if (!isAuthenticated || !user) return null;

  if (!canAccessProctorWorkspace(user)) {
    return (
      <AccessDenied
        title="Akses Ruang Pengawas Ditolak"
        description="Halaman ini hanya dapat diakses oleh pengawas ruang atau akun yang memiliki izin CBT proctor."
      />
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 font-sans text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <LiveCbtMonitorPage />
      </div>
    </main>
  );
}
