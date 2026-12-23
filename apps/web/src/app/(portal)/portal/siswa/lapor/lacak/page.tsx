import { Suspense } from 'react';
import { ComplaintTracker } from '@/features/public-relations/components';
import { StudentPageHeader } from '@/features/portal/mascot/student-ui';

export default function StudentReportTrackingPage() {
  return <div className="space-y-5"><StudentPageHeader title="Lacak laporan" subtitle="Gunakan kode tiket yang kamu simpan saat mengirim laporan." /><Suspense fallback={<p role="status">Memuat pelacakan laporan…</p>}><ComplaintTracker /></Suspense></div>;
}
