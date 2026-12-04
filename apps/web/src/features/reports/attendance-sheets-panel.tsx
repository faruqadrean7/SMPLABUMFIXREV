'use client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { classesApi } from '@/features/master/classes-api';
import { reportsApi } from '@/features/reports/reports-api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { Printer, Download, Calendar } from 'lucide-react';

interface MatrixResponse {
  class: { id: string; name: string; academic_year: string; homeroom_teacher: string };
  month: number;
  month_name: string;
  year: number;
  days_in_month: number;
  summary: { H: number; S: number; I: number; A: number; T: number };
  rows: Array<{
    no: number;
    id: string;
    nis: string;
    full_name: string;
    gender: string;
    days: Record<number, string>;
    totals: { H: number; S: number; I: number; A: number; T: number };
  }>;
}

export function AttendanceSheetsPanel() {
  const now = new Date();
  const [classId, setClassId] = useState('');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [printingBlank, setPrintingBlank] = useState(false);
  const [exportingMatrix, setExportingMatrix] = useState(false);

  const { data: classesData } = useQuery({
    queryKey: ['classes-all-for-reports'],
    queryFn: () => classesApi.list({ page: 1, limit: 100 }),
  });

  const classes = React.useMemo(() => classesData?.data || [], [classesData?.data]);
  useEffect(() => {
    if (!classId && classes.length > 0) {
      setClassId(classes[0].id);
    }
  }, [classes, classId]);

  const { data: matrix, isLoading } = useQuery<MatrixResponse>({
    queryKey: ['attendance-monthly-matrix', classId, month, year],
    queryFn: () => reportsApi.getMonthlyAttendanceMatrix({ class_id: classId, month, year }),
    enabled: Boolean(classId),
  });

  const handlePrintBlank = async () => {
    if (!classId) return;
    setPrintingBlank(true);
    try {
      await reportsApi.openPrintableAttendancePdf({ class_id: classId, slots: 10 });
    } finally {
      setPrintingBlank(false);
    }
  };

  const handleExportMatrix = async (format: 'csv' | 'pdf') => {
    if (!classId) return;
    setExportingMatrix(true);
    try {
      const blob = await reportsApi.exportMonthlyAttendanceMatrix({
        class_id: classId,
        month,
        year,
        format,
      });
      if (format === 'pdf') {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => window.URL.revokeObjectURL(url), 15_000);
      } else {
        reportsApi.triggerBlobDownload(blob, `rekap_absen_${year}_${month}.csv`);
      }
    } finally {
      setExportingMatrix(false);
    }
  };

  return (
    <Card className="border-slate-200 mt-6">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-blue" />
              <span>Daftar Hadir Cetak (Absen_Cetak) &amp; Matriks Rekap Bulanan 1–31 (Rekap_Absen)</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Cetak lembar presensi harian kosong per kelas atau ekspor matriks rekapitulasi harian sebulan penuh.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  Bulan {m}
                </option>
              ))}
            </select>

            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-8 w-20 rounded-md border border-slate-200 px-2 text-xs"
            />

            <Button
              size="sm"
              variant="outline"
              onClick={handlePrintBlank}
              isLoading={printingBlank}
              disabled={!classId}
              className="h-8 text-xs gap-1"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Absen Cetak PDF</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => handleExportMatrix('csv')}
              isLoading={exportingMatrix}
              disabled={!classId}
              className="h-8 text-xs gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Matriks CSV</span>
            </Button>

            <Button
              size="sm"
              onClick={() => handleExportMatrix('pdf')}
              isLoading={exportingMatrix}
              disabled={!classId}
              className="h-8 text-xs gap-1"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Matriks PDF</span>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <LoadingSpinner label="Memuat matriks presensi bulanan..." />
        ) : !matrix || matrix.rows.length === 0 ? (
          <EmptyState
            title="Belum Ada Siswa Aktif di Kelas"
            description="Pilih kelas dengan siswa aktif untuk menampilkan matriks presensi."
          />
        ) : (
          <div className="overflow-x-auto border rounded-lg border-slate-200">
            <table className="w-full text-[11px] text-center">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-1.5 sticky left-0 bg-slate-50">No</th>
                  <th className="p-1.5 text-left sticky left-7 bg-slate-50 min-w-[150px]">Nama Siswa</th>
                  <th className="p-1.5">L/P</th>
                  {Array.from({ length: matrix.days_in_month }, (_, i) => i + 1).map((d) => (
                    <th key={d} className="p-1 min-w-[22px]">{d}</th>
                  ))}
                  <th className="p-1 bg-emerald-50 text-emerald-700">H</th>
                  <th className="p-1 bg-amber-50 text-amber-700">S</th>
                  <th className="p-1 bg-blue-50 text-blue-700">I</th>
                  <th className="p-1 bg-rose-50 text-rose-700">A</th>
                  <th className="p-1 bg-slate-100">T</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matrix.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-1.5 sticky left-0 bg-white text-slate-500">{r.no}</td>
                    <td className="p-1.5 text-left font-medium sticky left-7 bg-white">{r.full_name}</td>
                    <td className="p-1.5">{r.gender}</td>
                    {Array.from({ length: matrix.days_in_month }, (_, i) => i + 1).map((d) => (
                      <td key={d} className="p-1 font-mono text-[10px]">
                        {r.days[d] || '.'}
                      </td>
                    ))}
                    <td className="p-1 font-bold text-emerald-700">{r.totals.H}</td>
                    <td className="p-1">{r.totals.S}</td>
                    <td className="p-1">{r.totals.I}</td>
                    <td className="p-1 font-semibold text-rose-700">{r.totals.A}</td>
                    <td className="p-1">{r.totals.T}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
