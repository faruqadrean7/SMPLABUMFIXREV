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
  MessageSquare,
  Megaphone,
  Library,
  FolderOpen,
  Video,
  UserCheck,
  Sparkles,
  LucideIcon,
} from 'lucide-react';
import { StudentProgramType, StudentProgramProfileData } from './use-student-data';

export type { StudentProgramType };

export type StudentNavSectionId = 'umum' | 'akademik' | 'pembinaan' | 'pengembangan' | 'keuangan' | 'help';

export const STUDENT_NAV_SECTIONS: { id: StudentNavSectionId; label: string }[] = [
  { id: 'umum', label: 'Menu Utama LMS' },
  { id: 'akademik', label: 'Pembelajaran & Ujian' },
  { id: 'pembinaan', label: 'Layanan Siswa & SISTLABUM' },
  { id: 'pengembangan', label: 'Pengembangan & Akun' },
  { id: 'keuangan', label: 'Administrasi & Keuangan' },
  { id: 'help', label: 'Bantuan & Keamanan' },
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
      name: 'Pembelajaran Saya',
      href: '/portal/siswa/pembelajaran',
      icon: BookOpen,
      section: 'umum',
    },
    {
      name: 'Tugas',
      href: '/portal/siswa/tugas',
      icon: CheckSquare,
      section: 'umum',
    },
    {
      name: 'Ujian CBT',
      href: '/portal/siswa/cbt',
      icon: MonitorPlay,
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
    {
      name: 'Nilai Tugas & Ulangan',
      href: '/portal/siswa/nilai',
      icon: FileSpreadsheet,
      section: 'umum',
    },
    {
      name: 'Diskusi & Pesan',
      href: '/portal/siswa/diskusi',
      icon: MessageSquare,
      section: 'umum',
    },
    {
      name: 'Pengumuman',
      href: '/portal/siswa/pengumuman',
      icon: Megaphone,
      section: 'umum',
    },
  ];

  const akademikLinks: StudentNavLink[] = [];

  // Menu program khusus mengikuti program belajar siswa.
  if (currentProg === 'tahfidz') {
    const currentJuz = programProfile?.current_juz ?? 2;
    akademikLinks.push({
      name: 'Murojaah & Tasmi',
      href: '/portal/siswa/hafalan',
      icon: BookOpen,
      section: 'akademik',
      badge: `${currentJuz} Juz`,
      badgeColor: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    });
  } else if (currentProg === 'icp') {
    akademikLinks.push({
      name: 'Jadwal & Portofolio ICP',
      href: '/portal/siswa/cambridge',
      icon: Globe,
      section: 'akademik',
      badge: 'Cambridge',
      badgeColor: 'bg-sky-100 text-sky-800 border border-sky-200',
    });
  } else if (currentProg === 'inklusi') {
    akademikLinks.push({
      name: 'Program Inklusi & PPI',
      href: '/portal/siswa/ppi',
      icon: Target,
      section: 'akademik',
      badge: 'PPI Aktif',
      badgeColor: 'bg-violet-100 text-violet-800 border border-violet-200',
    });
  } else if (currentProg === 'reguler') {
    akademikLinks.push({
      name: 'Proyek P5 & Karya',
      href: '/portal/siswa/p5',
      icon: Layers,
      section: 'akademik',
      badge: 'P5 Aktif',
      badgeColor: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
    });
  }

  akademikLinks.push({
    name: 'Modul Online',
    href: '/portal/siswa/tugas?tab=modul',
    icon: BookOpen,
    section: 'akademik',
  });

  const pembinaanLinks: StudentNavLink[] = [
    {
      name: 'Kehadiran & Izin',
      href: '/portal/siswa/kehadiran',
      icon: CalendarDays,
      section: 'pembinaan',
    },
    {
      name: 'Perizinan',
      href: '/portal/siswa/perizinan',
      icon: CalendarDays,
      section: 'pembinaan',
    },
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
      name: 'Konseling',
      href: '/portal/siswa/konseling',
      icon: HeartHandshake,
      section: 'pembinaan',
    },
    {
      name: 'Perpustakaan Digital',
      href: '/portal/siswa/perpustakaan',
      icon: Library,
      section: 'pembinaan',
    },
  ];

  const pengembanganLinks: StudentNavLink[] = [
    {
      name: 'Gamifikasi, Planner & Catatan',
      href: '/portal/siswa/planner-catatan',
      icon: Sparkles,
      section: 'pengembangan',
    },
    {
      name: 'Kelas Virtual',
      href: '/portal/siswa/kelas-virtual',
      icon: Video,
      section: 'pengembangan',
    },
    {
      name: 'Profil & Sesi Saya',
      href: '/portal/siswa/profil',
      icon: UserCheck,
      section: 'pengembangan',
    },
  ];

  const keuanganLinks: StudentNavLink[] = [
    {
      name: 'Dokumen & Kartu Pelajar',
      href: '/portal/siswa/dokumen',
      icon: FolderOpen,
      section: 'keuangan',
    },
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

  return [
    ...umumLinks,
    ...akademikLinks,
    ...pembinaanLinks,
    ...pengembanganLinks,
    ...keuanganLinks,
    ...helpLinks,
  ];
}
