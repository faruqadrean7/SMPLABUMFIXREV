'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/features/reports/reports-api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { Printer, FileText, Search } from 'lucide-react';

interface RosterStudent {
  no: number;
  id: string;
  nis: string;
  nisn: string;
  full_name: string;
  gender: string;
  birth_place: string;
  birth_date?: string | null;
  father_name: string;
  father_phone: string;
  mother_name: string;
  mother_phone: string;
  student_phone: string;
  address: string;
  program_type: string;
  status: string;
}

interface HomeroomRosterResponse {
  can_select_any_class: boolean;
  available_classes: Array<{ id: string; name: string; homeroom_teacher: string }>;
  selected_class: { id: string; name: string; grade_level?: string; homeroom_teacher: string } | null;
  kpi: { total: number; male: number; female: number };
  students: RosterStudent[];
}

export function HomeroomRosterTab() {
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [printing, setPrinting] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<HomeroomRosterResponse>({
    queryKey: ['homeroom-roster', selectedClassId],
    queryFn: () => reportsApi.getHomeroomRoster(selectedClassId || undefined),
  });

  if (isLoading) {
    return (
      <Card className="border-slate-200">
        <CardContent className="p-8 flex justify-center">
          <LoadingSpinner label="Memuat leger & kontak siswa kelas..." />
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card className="border-red-200">
        <CardContent className="p-6 text-center text-xs text-red-700 space-y-2">
          <p>Gagal memuat leger siswa kelas perwalian.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Coba Lagi
          </Button>
        </CardContent>
      </Card>
    );
  }

  const activeClassId = selectedClassId || data.selected_class?.id || '';
  const filtered = data.students.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.full_name.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q)
    );
  });

  const handlePrintAbsen = async () => {
    if (!activeClassId) return;
    setPrinting(true);
    try {
      await reportsApi.openPrintableAttendancePdf({ class_id: activeClassId, slots: 10 });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Leger Biodata &amp; Kontak Darurat ({data.selected_class?.name || '-'})
              </CardTitle>
              <CardDescription className="text-xs">
                Wali Kelas: {data.selected_class?.homeroom_teacher || '-'} • Total Aktif: {data.kpi.total} (L: {data.kpi.male}, P: {data.kpi.female})
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {data.available_classes.length > 1 && (
                <select
                  value={activeClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                >
                  {data.available_classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={handlePrintAbsen}
                isLoading={printing}
                disabled={!activeClassId}
                className="h-8 text-xs gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Daftar Hadir</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 max-w-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIS, atau NISN..."
              className="h-8 text-xs"
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum Ada Siswa Aktif"
              description="Tidak ada siswa aktif yang terdaftar di kelas ini."
            />
          ) : (
            <div className="overflow-x-auto border rounded-lg border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2">No</th>
                    <th className="p-2">NIS / NISN</th>
                    <th className="p-2">Nama Lengkap</th>
                    <th className="p-2 text-center">L/P</th>
                    <th className="p-2">Ayah &amp; No HP</th>
                    <th className="p-2">Ibu &amp; No HP</th>
                    <th className="p-2">HP Siswa &amp; Domisili</th>
                    <th className="p-2 text-right">Buku Induk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-2 text-slate-500">{st.no}</td>
                      <td className="p-2 font-mono">
                        <div>{st.nis}</div>
                        <div className="text-[10px] text-slate-400">{st.nisn}</div>
                      </td>
                      <td className="p-2 font-semibold text-slate-900">
                        <div>{st.full_name}</div>
                        <Badge variant="info" className="text-[10px] uppercase mt-0.5">
                          {st.program_type}
                        </Badge>
                      </td>
                      <td className="p-2 text-center">{st.gender}</td>
                      <td className="p-2">
                        <div>{st.father_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{st.father_phone}</div>
                      </td>
                      <td className="p-2">
                        <div>{st.mother_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{st.mother_phone}</div>
                      </td>
                      <td className="p-2 max-w-[220px]">
                        <div className="font-mono text-[11px]">{st.student_phone}</div>
                        <div className="text-[11px] text-slate-500 truncate" title={st.address}>
                          {st.address}
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <Link href={`/admin/master/students/${st.id}/buku-induk`}>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] gap-1">
                            <FileText className="h-3 w-3" />
                            <span>Lihat</span>
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
