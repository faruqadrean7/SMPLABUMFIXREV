import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { ComplaintForm } from '@/features/public-relations/components';
import { StudentPageHeader } from '@/features/portal/mascot/student-ui';

export default function StudentSafeReportPage() {
  return (
    <div className="space-y-5">
      <StudentPageHeader title="Lapor aman" subtitle="Sampaikan pengaduan melalui layanan resmi sekolah." icon={ShieldCheck} />
      <Link href="/portal/siswa/lapor/lacak" className="inline-flex min-h-12 items-center rounded-xl border border-indigo-200 bg-white px-4 text-sm font-semibold text-indigo-700">Lacak status laporan</Link>
      <ComplaintForm />
    </div>
  );
}
