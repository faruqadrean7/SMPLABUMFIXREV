'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/features/reports/reports-api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { Users, GraduationCap, Compass, Home, Layers } from 'lucide-react';

interface DemographicsData {
  kpi: {
    total_students: number;
    male_count: number;
    female_count: number;
    active_rombel_count: number;
    total_configured_classes: number;
    avg_per_active_class: number;
    target_quota_per_class: number;
  };
  by_class: Array<{
    class_id: string;
    class_name: string;
    grade_level: string;
    homeroom_teacher: string;
    capacity: number;
    male: number;
    female: number;
    total: number;
  }>;
  by_religion: Array<{ label: string; count: number; percentage: number }>;
  by_age_group: Array<{ label: string; male: number; female: number; total: number; percentage: number }>;
  by_transportation: Array<{ label: string; count: number; percentage: number }>;
  by_living_with: Array<{ label: string; count: number; percentage: number }>;
  by_program: Array<{ label: string; count: number; percentage: number }>;
}

export function ExecutiveDemographicsSection() {
  const { data, isLoading, isError } = useQuery<DemographicsData>({
    queryKey: ['executive-demographics'],
    queryFn: () => reportsApi.getExecutiveDemographics(),
  });

  if (isLoading) {
    return (
      <Card className="border-slate-200 mt-6">
        <CardContent className="p-6 flex justify-center">
          <LoadingSpinner label="Memuat analisis demografi & rombel..." />
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return null;
  }

  const activeClasses = data.by_class.filter((c) => c.total > 0);

  return (
    <div className="space-y-6 mt-8">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
          Demografi &amp; Sebaran Rombel
        </span>
        <h2 className="text-lg font-bold text-slate-900">
          Profil Siswa Aktif per Kelas, Agama, Usia, &amp; Mobilitas
        </h2>
      </div>

      {/* KPI Ringkas Demografi */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500">Total Siswa Aktif</p>
            <p className="text-2xl font-bold text-slate-900">{data.kpi.total_students}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500">Putra (L) / Putri (P)</p>
            <p className="text-xl font-bold text-slate-900">
              {data.kpi.male_count} <span className="text-slate-400">/</span> {data.kpi.female_count}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500">Rombel Aktif</p>
            <p className="text-2xl font-bold text-brand-blue">{data.kpi.active_rombel_count}</p>
            <p className="text-[10px] text-slate-400">dari {data.kpi.total_configured_classes} slot kelas</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500">Rata-rata / Rombel Aktif</p>
            <p className="text-2xl font-bold text-emerald-700">{data.kpi.avg_per_active_class}</p>
            <p className="text-[10px] text-slate-400">Target kuota: {data.kpi.target_quota_per_class}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500">Program Belajar</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {data.by_program.map((p) => (
                <span key={p.label} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {p.label}: {p.count}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabel Rombel & Agama / Umur */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-blue" />
              <span>Komposisi Siswa per Rombel Aktif</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Hanya menampilkan rombel yang memiliki siswa aktif
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-y border-slate-200 sticky top-0">
                <tr>
                  <th className="p-2.5">Kelas</th>
                  <th className="p-2.5">Wali Kelas</th>
                  <th className="p-2.5 text-center">L</th>
                  <th className="p-2.5 text-center">P</th>
                  <th className="p-2.5 text-center">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeClasses.map((cls) => (
                  <tr key={cls.class_id}>
                    <td className="p-2 font-semibold text-slate-900">{cls.class_name}</td>
                    <td className="p-2 text-slate-600">{cls.homeroom_teacher}</td>
                    <td className="p-2 text-center">{cls.male}</td>
                    <td className="p-2 text-center">{cls.female}</td>
                    <td className="p-2 text-center font-bold text-brand-blue">{cls.total}</td>
                  </tr>
                ))}
                {activeClasses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-slate-400">
                      Belum ada rombel dengan siswa aktif.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-slate-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-brand-blue" />
                <span>Kelompok Umur Siswa Aktif</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="p-2">Kelompok Umur</th>
                    <th className="p-2 text-center">L</th>
                    <th className="p-2 text-center">P</th>
                    <th className="p-2 text-center">Total</th>
                    <th className="p-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.by_age_group.map((row) => (
                    <tr key={row.label}>
                      <td className="p-2 font-medium">{row.label}</td>
                      <td className="p-2 text-center">{row.male}</td>
                      <td className="p-2 text-center">{row.female}</td>
                      <td className="p-2 text-center font-bold">{row.total}</td>
                      <td className="p-2 text-right text-slate-500">{row.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="border-slate-200">
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-brand-blue" />
                  <span>Agama</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                {data.by_religion
                  .filter((r) => r.count > 0)
                  .map((r) => (
                    <div key={r.label} className="flex justify-between">
                      <span className="text-slate-600">{r.label}</span>
                      <span className="font-semibold">{r.count} ({r.percentage}%)</span>
                    </div>
                  ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-brand-blue" />
                  <span>Transportasi</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                {data.by_transportation.slice(0, 5).map((r) => (
                  <div key={r.label} className="flex justify-between gap-2">
                    <span className="text-slate-600 truncate">{r.label}</span>
                    <span className="font-semibold shrink-0">{r.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5 text-brand-blue" />
                  <span>Tempat Tinggal</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                {data.by_living_with.map((r) => (
                  <div key={r.label} className="flex justify-between gap-2">
                    <span className="text-slate-600 truncate">{r.label}</span>
                    <span className="font-semibold shrink-0">{r.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
