'use client';

import React from 'react';
import { HeartPulse, Pill, ClipboardList, Stethoscope } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function UksPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">12. UKS (Usaha Kesehatan Sekolah)</h1>
        <p className="text-sm text-slate-600">
          Layanan kesehatan sekolah, rekam kunjungan UKS, dan stok obat (modul siap dikembangkan pada tahap berikutnya).
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">Kunjungan &amp; Pemeriksaan</CardTitle>
            <Stethoscope className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Catatan kunjungan siswa sakit, tindakan pertama, dan notifikasi wali.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">Stok Obat &amp; P3K</CardTitle>
            <Pill className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Pemantauan persediaan obat, alat kesehatan, dan tanggal kedaluwarsa.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">Rekam Kesehatan Berkala</CardTitle>
            <ClipboardList className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Riwayat tinggi/berat badan, imunisasi, dan skrining kesehatan siswa.
          </CardContent>
        </Card>
      </div>

      <Card className="border-dashed bg-slate-50/70">
        <CardContent className="flex items-center gap-3 py-6 text-sm text-slate-600">
          <HeartPulse className="h-5 w-5 text-rose-400 shrink-0" />
          <span>
            Kerangka menu UKS sudah aktif. Fitur detail akan dikerjakan bertahap sesuai prioritas modul.
          </span>
        </CardContent>
      </Card>
    </div>
  );
}
