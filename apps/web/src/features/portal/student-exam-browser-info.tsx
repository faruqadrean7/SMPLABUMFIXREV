import { ExternalLink, MonitorPlay, ShieldCheck } from 'lucide-react';
import { StudentPageHeader } from './mascot/student-ui';

export function StudentExamBrowserInfo() {
  return (
    <div className="space-y-6">
      <StudentPageHeader title="Informasi ujian" subtitle="Persiapkan perangkatmu sebelum ujian dimulai." />
      <section className="portal-card space-y-4 p-6">
        <span className="student-menu-icon"><MonitorPlay aria-hidden="true" /></span>
        <h2 className="text-xl font-bold">Ujian melalui browser</h2>
        <p className="text-sm leading-relaxed text-slate-600">Ujian CBT dibuka di ruang ujian khusus melalui browser perangkat. Gunakan perangkat dan jadwal yang ditentukan sekolah.</p>
        <div className="flex gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600"><ShieldCheck className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" /><p>Pastikan koneksi stabil. Siapkan kartu ujian dan ikuti instruksi pengawas sebelum mulai.</p></div>
        <a href="/portal/siswa/cbt?mode=browser" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Buka ruang CBT di browser<ExternalLink className="h-4 w-4" aria-hidden="true" /></a>
        <p className="text-xs text-slate-600">Ruang ujian dibuka di tab baru.</p>
      </section>
    </div>
  );
}
