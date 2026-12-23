'use client';

import Link from 'next/link';
import { ChevronRight, Users } from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import { GuardianFeatureIcon } from '@/features/portal/ortu/guardian-mobile-ui';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';

export default function GuardianChildrenPage() {
  const { guardian, setActiveChildId, isLoading, isError, refetchAll } = useGuardian();
  if (isLoading) return <LoadingSpinner label="Memuat data anak…" />;
  if (isError) return <ErrorState message="Data anak belum dapat dimuat." onRetry={refetchAll} />;
  const children = guardian.children.filter((child) => child.id);
  return <div className="guardian-children-page"><div className="guardian-page-heading"><h1>Anak saya</h1><p>Pilih anak untuk melihat profil dan perkembangan sekolahnya.</p></div>
    {!children.length && <p className="guardian-data-note">Belum ada anak tertaut. Hubungi tata usaha sekolah untuk memperbarui data perwalian.</p>}
    <div className="guardian-children-list">{children.map((child) => <Link key={child.id} href={`/portal/ortu/anak/${child.id}`} onClick={() => setActiveChildId(child.id)}><GuardianFeatureIcon icon={Users} tone="sky" /><span className="min-w-0 flex-1"><strong className="block">{child.name}</strong><span className="text-sm text-slate-600">{child.class_name}</span></span><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>)}</div>
  </div>;
}
