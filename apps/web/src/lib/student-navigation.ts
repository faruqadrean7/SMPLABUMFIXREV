import {
  LayoutDashboard,
  MonitorPlay,
  Calendar,
  CalendarDays,
  CheckSquare,
  FileSpreadsheet,
  Award,
  HeartHandshake,
  BookOpen,
  Globe,
  Target,
  Layers,
  ShieldAlert,
  Receipt,
  Bell,
  Trophy,
  LucideIcon,
} from 'lucide-react';
import { StudentProgramType, StudentProgramProfileData } from './use-student-data';

export type { StudentProgramType };

export type StudentNavSectionId = 'umum' | 'akademik' | 'pembinaan' | 'keuangan' | 'help';

export const STUDENT_NAV_SECTIONS: { id: StudentNavSectionId; label: string }[] = [
  { id: 'umum', label: 'Informasi Umum' },
  { id: 'akademik', label: 'Akademik' },
  { id: 'pembinaan', label: 'Pembinaan' },
  { id: 'keuangan', label: 'Keuangan' },
  { id: 'help', label: 'Bantuan' },
];

export interface StudentNavLink {
  name: string;
  href: string;
  icon: LucideIcon;
  section: StudentNavSectionId;
  badge?: string;
  badgeColor?: string;
}

export function getStudentNavLinks(
  programType?: StudentProgramType,
  programProfile?: StudentProgramProfileData | Record<string, any>
): StudentNavLink[] {
  const currentProg = programType || 'reguler';

  const umumLinks: StudentNavLink[] = [
    {
      name: 'Ringkasan & Beranda',
      href: '/portal/siswa/dashboard',
      icon: LayoutDashboard,
      section: 'umum',
    },
    {
      name: 'Jadwal Pelajaran',
      href: '/portal/siswa/jadwal',
      icon: Calendar,
      section: 'umum',
    },
    {
      name: 'Kalender Pendidikan',
      href: '/portal/siswa/jadwal?tab=kalender',
      icon: CalendarDays,
      section: 'umum',
    },
  ];

  const akademikLinks: StudentNavLink[] = [];

  // Menu akademik mengikuti program belajar siswa.
  if (currentProg === 'tahfidz') {
    const currentJuz = programProfile?.current_juz ?? 2;
    akademikLinks.push({
      name: 'Murojaah & Tasmi',
      href: '/portal/siswa/hafalan',
      icon: BookOpen,
      section: 'akademik',
      badge: `${currentJuz} Juz`,
      badgeColor: 'bg-emerald-700 text-white',
    });
  } else if (currentProg === 'icp') {
    akademikLinks.push({
      name: 'Jadwal & Portofolio ICP',
      href: '/portal/siswa/cambridge',
      icon: Globe,
      section: 'akademik',
      badge: 'Cambridge',
      badgeColor: 'bg-blue-800 text-white',
    });
  } else if (currentProg === 'inklusi') {
    akademikLinks.push({
      name: 'Program Inklusi & PPI',
      href: '/portal/siswa/ppi',
      icon: Target,
      section: 'akademik',
      badge: 'PPI Aktif',
      badgeColor: 'bg-purple-700 text-white',
    });
  } else if (currentProg === 'reguler') {
    akademikLinks.push({
      name: 'Proyek P5 & Karya',
      href: '/portal/siswa/p5',
      icon: Layers,
      section: 'akademik',
      badge: 'P5 Aktif',
      badgeColor: 'bg-slate-700 text-white',
    });
  }

  akademikLinks.push(
    {
      name: 'Modul Online',
      href: '/portal/siswa/tugas?tab=modul',
      icon: BookOpen,
      section: 'akademik',
    },
    {
      name: 'Tugas',
      href: '/portal/siswa/tugas',
      icon: CheckSquare,
      section: 'akademik',
    },
    {
      name: 'Nilai Tugas & Ulangan',
      href: '/portal/siswa/nilai',
      icon: FileSpreadsheet,
      section: 'akademik',
    },
    {
      name: 'Ujian CBT',
      href: '/portal/siswa/cbt',
      icon: MonitorPlay,
      section: 'akademik',
    }
  );

  const pembinaanLinks: StudentNavLink[] = [
    {
      name: 'Tatib & Poin Karakter',
      href: '/portal/siswa/poin',
      icon: Award,
      section: 'pembinaan',
    },
    {
      name: 'Ekstrakurikuler',
      href: '/portal/siswa/poin?tab=ekskul',
      icon: Trophy,
      section: 'pembinaan',
    },
    {
      name: 'Prestasi',
      href: '/portal/siswa/poin?tab=poin&kind=prestasi',
      icon: Award,
      section: 'pembinaan',
    },
    {
      name: 'Perizinan',
      href: '/portal/siswa/perizinan',
      icon: CalendarDays,
      section: 'pembinaan',
    },
    {
      name: 'Konseling',
      href: '/portal/siswa/konseling',
      icon: HeartHandshake,
      section: 'pembinaan',
    },
  ];

  const keuanganLinks: StudentNavLink[] = [
    {
      name: 'Tagihan & Riwayat Pembayaran',
      href: '/portal/siswa/tagihan',
      icon: Receipt,
      section: 'keuangan',
    },
  ];

  const helpLinks: StudentNavLink[] = [
    {
      name: 'Notifikasi Sekolah',
      href: '/portal/notifikasi',
      icon: Bell,
      section: 'help',
    },
    {
      name: 'Lapor Bullying',
      href: '/lapor',
      icon: ShieldAlert,
      section: 'help',
    },
  ];

  return [...umumLinks, ...akademikLinks, ...pembinaanLinks, ...keuanganLinks, ...helpLinks];
}
