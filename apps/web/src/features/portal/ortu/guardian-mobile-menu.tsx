'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LogOut, Megaphone, Search } from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import { useAuth } from '@/providers/auth-provider';
import { RoleSwitcher } from '@/components/shell/shared/role-switcher';
import { GuardianFeatureIcon } from './guardian-mobile-ui';
import { guardianMobileLinks } from './guardian-mobile-navigation';

export function GuardianMobileMenu() {
  const { guardian, activeChildId } = useGuardian();
  const { logout } = useAuth();
  const [query, setQuery] = useState('');
  const items = [...guardianMobileLinks(activeChildId), { name: 'Pengumuman sekolah', href: '/portal/ortu/pengumuman', icon: Megaphone, tone: 'coral' as const }];
  const visible = items.filter((item) => item.name.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));
  return <div className="guardian-menu-page">
    <div className="guardian-page-heading"><h1>Ruang orang tua</h1><p>Layanan sekolah untuk mendampingi anak.</p></div>
    <label className="guardian-menu-search"><Search className="h-5 w-5" aria-hidden="true" /><span className="sr-only">Cari layanan orang tua</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari layanan sekolah" /></label>
    <section aria-labelledby="guardian-menu-heading"><h2 id="guardian-menu-heading">Layanan untuk keluarga</h2><div className="guardian-menu-grid">{visible.map((item) => <Link key={item.href} href={item.href}><GuardianFeatureIcon icon={item.icon} tone={item.tone} /><span>{item.name}</span></Link>)}</div>{!visible.length && <p role="status" className="guardian-data-note">Layanan tidak ditemukan. Coba kata seperti nilai, presensi, atau biaya.</p>}</section>
    <section className="guardian-menu-account"><h2>Akun orang tua</h2><p className="font-semibold">{guardian.name}</p><RoleSwitcher /><button type="button" onClick={() => { void logout(); }}><LogOut className="h-4 w-4" aria-hidden="true" />Keluar akun orang tua</button></section>
  </div>;
}
