'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MyTuServiceRequestsPanel } from '@/features/tata-usaha/my-tu-requests-panel';

export default function StaffLayananSuratPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Layanan Surat &amp; Legalisir Tata Usaha
          </h1>
          <p className="text-sm text-slate-600">
            Ajukan surat keterangan kerja/aktif atau legalisir dokumen dan unduh salinan resmi ber-QR setelah disetujui TU.
          </p>
        </div>
        <Link href="/portal/staf">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Portal Staf
          </Button>
        </Link>
      </div>

      <MyTuServiceRequestsPanel />
    </div>
  );
}
