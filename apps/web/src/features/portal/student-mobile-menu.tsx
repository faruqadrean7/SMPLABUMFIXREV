'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Search, QrCode, MonitorPlay, LogOut, LockKeyhole } from 'lucide-react';
import { getStudentNavLinks, STUDENT_NAV_SECTIONS } from '@/lib/student-navigation';
import { useStudentDashboard } from '@/lib/use-student-data';
import { StudentPageHeader } from './mascot/student-ui';
import { studentMobileHref } from './student-mobile-navigation';
import { RoleSwitcher } from '@/components/shell/shared/role-switcher';
import { useAuth } from '@/providers/auth-provider';
import { StudentFeatureIcon, studentDestinationTone } from './student-visual-theme';
import { cbtApi } from '@/features/cbt/cbt-api';

const SECTION_LABELS: Record<string, string> = {
  umum: 'Belajar & kegiatan', akademik: 'Program belajarmu', pembinaan: 'Layanan siswa',
  pengembangan: 'Kembangkan dirimu', keuangan: 'Dokumen & administrasi', help: 'Bantuan & keamanan',
};

/** Navigation only: permissions and program membership remain server-controlled. */
export function StudentMobileMenu() {
  const { logout } = useAuth();
  const [query, setQuery] = useState('');
  const [cbtLocked, setCbtLocked] = useState(false);
  const { data } = useStudentDashboard();
  const links = getStudentNavLinks(data?.programType, data?.programProfile);
  const filtered = links.filter((link) => link.name.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));

  useEffect(() => {
    let mounted = true;
    cbtApi.getAccessControl()
      .then((response) => { if (mounted) setCbtLocked(Boolean(response.data?.is_locked)); })
      .catch(() => { /* Backend tetap menjadi otoritas; jangan mengunci menu karena kegagalan baca. */ });
    return () => { mounted = false; };
  }, []);

  return (
    <div className="student-menu-page student-menu-hub space-y-6">
      <StudentPageHeader title="Ruang siswa" subtitle="Mau ke mana hari ini? Pilih kebutuhanmu." />
      <Link href="/portal/siswa/dokumen" className="student-identity-link">
        <span className="student-menu-icon"><QrCode aria-hidden="true" /></span>
        <span className="flex-1"><strong className="block">Kartu pelajar digital</strong><span className="text-sm text-slate-600">Identitas dan dokumen sekolah</span></span>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </Link>
      <label className="student-menu-search">
        <Search className="h-5 w-5 text-slate-500" aria-hidden="true" />
        <span className="sr-only">Cari menu siswa</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari menu atau layanan sekolah" />
      </label>
      {STUDENT_NAV_SECTIONS.map((section) => {
        const items = filtered.filter((link) => link.section === section.id);
        if (!items.length) return null;
        return (
          <section key={section.id} aria-labelledby={`menu-${section.id}`}>
            <h2 id={`menu-${section.id}`} className="mb-3 text-sm font-bold text-slate-600">{SECTION_LABELS[section.id] || section.label}</h2>
            <div className="student-menu-group">
              {items.map(({ href, icon: Icon, name, badge }) => {
                const isCbtLocked = href === '/portal/siswa/cbt' && cbtLocked;
                if (isCbtLocked) {
                  return (
                    <div key={href} aria-disabled="true" className="student-menu-row cursor-not-allowed opacity-60">
                      <StudentFeatureIcon icon={LockKeyhole} tone="coral" />
                      <span className="min-w-0 flex-1"><span className="block font-semibold">{name} terkunci</span><span className="text-xs text-slate-600">Dibuka saat jadwal ujian aktif</span></span>
                    </div>
                  );
                }
                return (
                  <Link key={href} href={studentMobileHref(href)} className="student-menu-row">
                    <StudentFeatureIcon icon={Icon} tone={studentDestinationTone(href)} />
                    <span className="min-w-0 flex-1"><span className="block font-semibold">{name}</span>{badge && <span className="text-xs text-slate-600">{badge}</span>}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
      {!filtered.length && <p role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Menu tidak ditemukan. Coba kata seperti jadwal, dokumen, atau konseling.</p>}
      <div className="student-browser-note"><MonitorPlay className="h-5 w-5 shrink-0" aria-hidden="true" /><p><strong className="block">Informasi ujian sekolah</strong>Ujian CBT diakses melalui browser perangkat sesuai arahan pengawas.</p></div>
      <div className="space-y-3 border-t border-slate-200 pt-5">
        <RoleSwitcher />
        <button type="button" onClick={() => { void logout(); }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700"><LogOut className="h-4 w-4" aria-hidden="true" />Keluar akun siswa</button>
      </div>
    </div>
  );
}
