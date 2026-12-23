'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/providers/auth-provider';
import { hasPermission, isReadOnlyRole } from '@/lib/rbac/evaluator';
import { ADMIN_NAV_SECTIONS } from '@/lib/rbac/navigation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { AdminCommandCenter } from '@/features/reports/dashboard/command-center';

/**
 * /admin — Pusat kendali operasional sekolah.
 *
 * - Pengguna dengan izin dashboard eksekutif mendapat command center penuh
 *   (KPI, analitik, persetujuan, peringatan, aktivitas) yang seluruhnya
 *   bersumber dari API.
 * - Pengguna operasional tanpa izin eksekutif mendapat ruang kerja adaptif
 *   berbasis permission (tidak memanggil endpoint eksekutif, jadi tidak 403).
 */
export default function AdminDashboardPage() {
  const { user } = useAuth();

  const isReadOnly = isReadOnlyRole(user?.roles);
  const userRoles = (user?.roles as string[]) || [];

  const displayName =
    user?.profile?.name ||
    user?.profile?.fullName ||
    user?.username ||
    (isReadOnly ? 'Pengawas / Komite' : 'Administrator');

  const canViewExecutive = hasPermission(user, [
    'executive.dashboard.view',
    'dashboard.executive',
    'principal',
  ]);

  const canViewActivity = hasPermission(user, ['audit.read']);

  const canManageApprovals =
    !isReadOnly &&
    (hasPermission(user, ['executive.approval.manage']) ||
      userRoles.some((r) => ['super_admin', 'admin', 'principal'].includes(r)));

  if (canViewExecutive) {
    return (
      <div data-testid="dashboard-executive-view">
        <AdminCommandCenter
          userName={displayName}
          canManageApprovals={canManageApprovals}
          canViewActivity={canViewActivity}
        />
      </div>
    );
  }

  // Ruang kerja adaptif untuk role operasional (tanpa akses eksekutif).
  const accessibleModules = ADMIN_NAV_SECTIONS.flatMap((section) =>
    section.items
      .filter((item) => item.href !== '/admin' && hasPermission(user, item.permission))
      .map((item) => ({
        sectionTitle: section.title || 'Layanan Utama',
        ...item,
        visibleChildren: item.children?.filter((c) => hasPermission(user, c.permission)) ?? [],
      }))
  ).filter((item) => !item.children?.length || item.visibleChildren.length > 0);

  return (
    <div className="space-y-6" data-testid="dashboard-adaptive-workspace">
      <div className="campus-welcome rounded-xl bg-gradient-to-r from-brand-blue to-blue-900 p-6 text-white shadow-elevated">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Badge variant="outline" className="border-white/30 bg-white/10 text-xs text-white">
                Ruang Kerja Operasional
              </Badge>
              {userRoles.length > 0 && (
                <span className="font-mono text-xs uppercase text-blue-200">{userRoles.join(', ')}</span>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Selamat Datang, {displayName}!</h1>
            <p className="mt-1 max-w-2xl text-sm text-blue-100">
              Pilih modul operasional yang tersedia sesuai wewenang peran Anda untuk mengelola layanan sekolah secara langsung.
            </p>
          </div>
          <Badge variant="default" className="self-start border-none bg-brand-teal px-3 py-1.5 text-xs text-white md:self-auto">
            <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Sesi Terverifikasi
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {accessibleModules.map((mod) => (
          <Card key={mod.href + mod.title} className="flex flex-col justify-between transition-shadow hover:shadow-elevated">
            <CardHeader className="pb-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{mod.sectionTitle}</div>
              <CardTitle className="text-base text-slate-900">{mod.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {mod.visibleChildren.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {mod.visibleChildren.slice(0, 4).map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      className="flex items-center justify-between rounded-md bg-blue-50/70 px-2.5 py-1.5 text-xs font-medium text-brand-blue transition-colors hover:bg-blue-100/70 hover:text-blue-800"
                    >
                      <span>{child.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              ) : (
                <Link
                  href={mod.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-blue hover:text-blue-800"
                >
                  <span>Buka {mod.title}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
