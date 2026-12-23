import { Award, Bell, CalendarCheck, FileSpreadsheet, HeartHandshake, Receipt, UserRound, Users } from 'lucide-react';
import type { GuardianTone } from './guardian-mobile-ui';

export function guardianMobileLinks(childId: string) {
  return [
    { name: 'Presensi & izin', href: '/portal/ortu/presensi', icon: CalendarCheck, tone: 'mint' as GuardianTone },
    { name: 'Nilai & rapor', href: '/portal/ortu/nilai', icon: FileSpreadsheet, tone: 'sky' as GuardianTone },
    { name: 'Biaya sekolah', href: '/portal/ortu/biaya', icon: Receipt, tone: 'honey' as GuardianTone },
    { name: 'Catatan sikap', href: '/portal/ortu/poin', icon: Award, tone: 'coral' as GuardianTone },
    { name: 'Anak saya', href: '/portal/ortu/anak', icon: Users, tone: 'sky' as GuardianTone },
    { name: 'Konseling', href: '/portal/ortu/konseling', icon: HeartHandshake, tone: 'rose' as GuardianTone },
    { name: 'Notifikasi', href: '/portal/ortu/notifikasi', icon: Bell, tone: 'lilac' as GuardianTone },
    ...(childId ? [{ name: 'Profil anak', href: `/portal/ortu/anak/${childId}`, icon: UserRound, tone: 'mint' as GuardianTone }] : []),
  ];
}
