'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  HeartPulse,
  Pill,
  ClipboardList,
  Stethoscope,
  ShieldAlert,
  Hospital,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { PermissionGate } from '@/components/shared/permission-gate';
import { uksApi, UksSummary } from '@/features/uks/uks-api';

interface SubmoduleShortcut {
  slug: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeText?: string;
  badgeVariant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
}

function UksDashboardContent() {
  const [summary, setSummary] = useState<UksSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await uksApi.getSummary();
      setSummary(data);
    } catch {
      setError('Gagal memuat ringkasan data UKS & Kesehatan dari server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const submodules: SubmoduleShortcut[] = [
    {
      slug: 'data-kesehatan-siswa',
      title: 'Data Kesehatan Siswa',
      description: 'Golongan darah, riwayat alergi, kondisi medis terenkripsi, dan kontak darurat wali.',
      icon: HeartPulse,
      badgeText: summary ? `${summary.profiles_total} Profil` : undefined,
      badgeVariant: 'info',
    },
    {
      slug: 'pemeriksaan-berkala',
      title: 'Pemeriksaan Berkala',
      description: 'Skrining TB/BB, indeks massa tubuh (IMT), pemeriksaan mata, dan kesehatan gigi.',
      icon: Stethoscope,
      badgeText: summary ? `${summary.periodic_checks_total} Pemeriksaan` : undefined,
      badgeVariant: 'default',
    },
    {
      slug: 'kunjungan-uks',
      title: 'Kunjungan UKS',
      description: 'Pencatatan keluhan siswa, tindakan P3K, pemakaian obat terhubung stok, dan status.',
      icon: ClipboardList,
      badgeText: summary ? `${summary.visits_total} Kunjungan` : undefined,
      badgeVariant: 'default',
    },
    {
      slug: 'kondisi-darurat',
      title: 'Kondisi Darurat',
      description: 'Penanganan insiden gawat darurat dan notifikasi otomatis kepada orang tua/wali.',
      icon: ShieldAlert,
      badgeText: summary && summary.emergency_visits_total > 0 ? `${summary.emergency_visits_total} Darurat` : 'Siaga',
      badgeVariant: summary && summary.emergency_visits_total > 0 ? 'danger' : 'outline',
    },
    {
      slug: 'inventaris-obat',
      title: 'Inventaris Obat & P3K',
      description: 'Pemantauan stok obat, pengurangan otomatis saat kunjungan, dan peringatan kedaluwarsa.',
      icon: Pill,
      badgeText: summary
        ? summary.medicines_low_stock > 0 || summary.medicines_expired_or_soon > 0
          ? `${summary.medicines_low_stock + summary.medicines_expired_or_soon} Perhatian`
          : `${summary.medicines_total} Item`
        : undefined,
      badgeVariant:
        summary && (summary.medicines_low_stock > 0 || summary.medicines_expired_or_soon > 0)
          ? 'warning'
          : 'success',
    },
    {
      slug: 'rujukan-kesehatan',
      title: 'Rujukan Kesehatan',
      description: 'Rujukan ke Puskesmas atau Rumah Sakit beserta status pendampingan dan notifikasi wali.',
      icon: Hospital,
      badgeText: summary ? `${summary.active_referrals_total} Aktif` : undefined,
      badgeVariant: summary && summary.active_referrals_total > 0 ? 'warning' : 'success',
    },
  ];

  const hasAlerts =
    summary !== null &&
    (summary.medicines_low_stock > 0 ||
      summary.medicines_expired_or_soon > 0 ||
      summary.active_referrals_total > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">UKS &amp; Kesehatan Sekolah</h1>
          <p className="text-sm text-slate-600 mt-1">
            Ringkasan profil kesehatan terenkripsi, kunjungan UKS, kondisi darurat, stok obat, dan rujukan faskes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadSummary()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
          <Link href="/admin/modul/uks/kunjungan-uks">
            <Button type="button" size="sm">
              Buka Workspace UKS
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={() => void loadSummary()} />}

      {hasAlerts && summary && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Perhatian Operasional UKS</p>
              <p className="mt-0.5 text-amber-800">
                {summary.medicines_low_stock > 0 && `${summary.medicines_low_stock} item obat stok menipis. `}
                {summary.medicines_expired_or_soon > 0 &&
                  `${summary.medicines_expired_or_soon} item obat kedaluwarsa atau mendekati batas kedaluwarsa. `}
                {summary.active_referrals_total > 0 &&
                  `${summary.active_referrals_total} rujukan kesehatan masih berstatus dirujuk.`}
              </p>
            </div>
          </div>
          <Link
            href="/admin/modul/uks/inventaris-obat"
            className="text-xs font-semibold text-amber-900 underline underline-offset-2 shrink-0"
          >
            Cek Inventaris Obat
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Profil Kesehatan
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-bold text-slate-900" data-testid="kpi-profiles">
              {isLoading ? '—' : (summary?.profiles_total ?? 0)}
            </span>
            <HeartPulse className="h-5 w-5 text-rose-600" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Kunjungan &amp; Darurat
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-visits">
                {isLoading ? '—' : (summary?.visits_total ?? 0)}
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                {isLoading ? 'Memuat...' : `${summary?.emergency_visits_total ?? 0} insiden darurat`}
              </p>
            </div>
            <ClipboardList className="h-5 w-5 text-blue-700" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Inventaris Obat
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-medicines">
                {isLoading ? '—' : (summary?.medicines_total ?? 0)}
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                {isLoading
                  ? 'Memuat...'
                  : `${summary?.medicines_low_stock ?? 0} menipis · ${summary?.medicines_expired_or_soon ?? 0} kedaluwarsa`}
              </p>
            </div>
            <Pill className="h-5 w-5 text-emerald-600" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Rujukan Aktif
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-referrals">
                {isLoading ? '—' : (summary?.active_referrals_total ?? 0)}
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                {isLoading ? 'Memuat...' : `${summary?.periodic_checks_total ?? 0} skrining berkala`}
              </p>
            </div>
            <Hospital className="h-5 w-5 text-amber-600" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {submodules.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.slug} href={`/admin/modul/uks/${item.slug}`} className="group block">
              <Card className="h-full transition-colors group-hover:border-blue-300 group-hover:bg-slate-50/60">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-slate-100 p-2 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-700">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                    </div>
                    {item.badgeText && (
                      <Badge variant={item.badgeVariant ?? 'default'}>{item.badgeText}</Badge>
                    )}
                  </div>
                  <CardDescription className="pt-1 text-xs leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <span className="inline-flex items-center text-xs font-semibold text-blue-800 group-hover:underline">
                    Kelola Submodul
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function UksPage() {
  return (
    <PermissionGate
      permission="uks.manage"
      fallback={
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
          <Lock className="mx-auto h-6 w-6 text-rose-600 mb-2" />
          <h2 className="text-sm font-bold text-slate-900">Akses Modul UKS Dibatasi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Anda memerlukan izin operasional UKS (`uks.manage`) untuk membuka dashboard kesehatan sekolah.
          </p>
        </div>
      }
    >
      <UksDashboardContent />
    </PermissionGate>
  );
}
