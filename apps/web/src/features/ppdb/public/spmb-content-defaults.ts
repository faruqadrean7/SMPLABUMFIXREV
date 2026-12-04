import {
  Award,
  BookCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  UploadCloud,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface SpmbFlowStepItem {
  step: string;
  icon: string;
  title: string;
  desc: string;
}

export type SpmbTrackAccent = 'navy' | 'gold' | 'green' | 'purple' | 'teal';

export interface SpmbTrackCardItem {
  code?: string;
  title: string;
  quota_label: string;
  description: string;
  highlights: string[];
  image_url: string;
  accent: SpmbTrackAccent;
  cta_label?: string;
}

export type SpmbProgramCode = 'reguler' | 'tahfidz' | 'icp' | 'inklusi';

export interface SpmbProgramQuotaConfig {
  code: SpmbProgramCode;
  label: string;
  rombel_count: number;
  student_quota: number;
  offline_filled_quota: number;
}

export const DEFAULT_PROGRAM_QUOTAS: SpmbProgramQuotaConfig[] = [
  { code: 'reguler', label: 'Reguler', rombel_count: 4, student_quota: 128, offline_filled_quota: 0 },
  { code: 'icp', label: 'ICP (International Class Program)', rombel_count: 2, student_quota: 64, offline_filled_quota: 0 },
  { code: 'tahfidz', label: 'Tahfiz', rombel_count: 2, student_quota: 64, offline_filled_quota: 0 },
  { code: 'inklusi', label: 'Inklusi', rombel_count: 0, student_quota: 0, offline_filled_quota: 0 },
];

export const DEFAULT_FLOW_TITLE = 'Alur Pendaftaran — 6 Tahap';
export const DEFAULT_FLOW_SUBTITLE =
  'Pendaftaran, verifikasi data, pengumpulan berkas, tes akademik & wawancara, daftar ulang, hingga pengambilan seragam.';

export const DEFAULT_FLOW_STEPS: SpmbFlowStepItem[] = [
  {
    step: '01',
    icon: 'FileText',
    title: 'Akun Pendaftaran',
    desc: 'Calon murid melakukan pembayaran formulir dengan (klik pada menu DAFTAR sesuai dengan program yang dipilih).',
  },
  {
    step: '02',
    icon: 'CheckCircle2',
    title: 'Verifikasi Data',
    desc: 'Panitia memverifikasi pembayaran, lalu akun Dashboard Calon Siswa dikirim melalui WhatsApp.',
  },
  {
    step: '03',
    icon: 'UploadCloud',
    title: 'Pengumpulan Berkas',
    desc: 'Calon peserta didik atau orang tua menyerahkan dokumen persyaratan pendaftaran kepada panitia PPDB untuk diperiksa dan diverifikasi kelengkapannya.',
  },
  {
    step: '04',
    icon: 'Users',
    title: 'Tes Akademik dan Wawancara',
    desc: 'Calon murid mengikuti tes akademik dan wawancara sesuai dengan jadwal yang tampil pada Dashboard.',
  },
  {
    step: '05',
    icon: 'Award',
    title: 'Pengumuman dan Daftar Ulang',
    desc: 'Jika dinyatakan lolos maka melakukan pembayaran daftar ulang dan melengkapi berkas.',
  },
  {
    step: '06',
    icon: 'GraduationCap',
    title: 'Pengambilan Seragam',
    desc: 'Peserta didik yang telah menyelesaikan proses pendaftaran dan administrasi dapat mengambil seragam sekolah sesuai jadwal dan ketentuan yang ditetapkan oleh panitia.',
  },
];

export const DEFAULT_TRACK_CARDS: SpmbTrackCardItem[] = [
  {
    code: 'reguler',
    title: 'Program Reguler',
    quota_label: '4 Kelas • 128 Siswa',
    description: 'Program reguler SMP Laboratorium UM berbasis Kurikulum Merdeka dan penguatan pengalaman industri.',
    highlights: ['Menggunakan kurikulum merdeka', 'EDUI (Edukasi Dunia Usaha dan Industri)'],
    image_url: '/images/hero-academic.jpg',
    accent: 'navy',
    cta_label: 'DAFTAR',
  },
  {
    code: 'icp',
    title: 'Program ICP',
    quota_label: '2 Kelas • 64 Siswa',
    description: 'International Class Program yang memadukan Kurikulum Merdeka dengan kurikulum Cambridge.',
    highlights: [
      'Menggunakan kurikulum merdeka',
      'Menggunakan kurikulum Cambridge (mapel Science, Math, English)',
      'LABEL',
      'IPT',
      'Checkpoint',
      'English Fun Adventure (EFA)',
    ],
    image_url: '/images/news-lesson-study.jpg',
    accent: 'teal',
    cta_label: 'DAFTAR',
  },
  {
    code: 'tahfidz',
    title: 'Program Tahfiz',
    quota_label: '2 Kelas • 64 Siswa',
    description: 'Program pembinaan tahfiz Al-Qur\'an terpadu dengan metode UMMI dan evaluasi uji publik.',
    highlights: ['Metode UMMI', 'Pondok Tahfiz', 'LABBAIK', 'Uji Publik (Wisuda Tahfidz)'],
    image_url: '/images/keunggulan-04.jpg',
    accent: 'purple',
    cta_label: 'DAFTAR',
  },
  {
    code: 'inklusi',
    title: 'Program Inklusi',
    quota_label: '4 Siswa',
    description: 'Layanan pendidikan inklusif dengan pendampingan pengembangan diri dan pembelajaran luar ruang.',
    highlights: ['Kelas Pengembangan Diri', 'Outdoor Learning'],
    image_url: '/images/keunggulan-03.jpg',
    accent: 'green',
    cta_label: 'DAFTAR',
  },
];

export const FLOW_ICON_OPTIONS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: 'FileText', label: 'Formulir / Dokumen', icon: FileText },
  { value: 'CreditCard', label: 'Pembayaran', icon: CreditCard },
  { value: 'CheckCircle2', label: 'Verifikasi', icon: CheckCircle2 },
  { value: 'Users', label: 'Wawancara / Peserta', icon: Users },
  { value: 'ClipboardCheck', label: 'Ujian / Seleksi', icon: ClipboardCheck },
  { value: 'UploadCloud', label: 'Unggah Berkas / Daftar Ulang', icon: UploadCloud },
  { value: 'Award', label: 'Pengumuman / Prestasi', icon: Award },
  { value: 'Calendar', label: 'Jadwal', icon: Calendar },
  { value: 'GraduationCap', label: 'Aktivasi / Kelulusan', icon: GraduationCap },
  { value: 'Sparkles', label: 'Khusus / Tambahan', icon: Sparkles },
];

export function resolveFlowIcon(name?: string): LucideIcon {
  return FLOW_ICON_OPTIONS.find((item) => item.value === name)?.icon ?? FileText;
}

export const TRACK_ACCENT_STYLES: Record<
  SpmbTrackAccent,
  {
    label: string;
    iconBg: string;
    titleText: string;
    bulletDot: string;
    ctaText: string;
    badgeBg: string;
    icon: LucideIcon;
  }
> = {
  navy: {
    label: 'Biru Navy',
    iconBg: 'bg-[#0A3D62]',
    titleText: 'text-[#062940]',
    bulletDot: 'bg-[#0A3D62]',
    ctaText: 'text-[#0A3D62] hover:text-[#C89332]',
    badgeBg: 'bg-[#0A3D62]/90 text-white',
    icon: BookOpen,
  },
  gold: {
    label: 'Emas Prestasi',
    iconBg: 'bg-[#C89332]',
    titleText: 'text-[#C89332]',
    bulletDot: 'bg-[#C89332]',
    ctaText: 'text-[#C89332] hover:text-[#B57C23]',
    badgeBg: 'bg-[#C89332]/95 text-white',
    icon: Award,
  },
  green: {
    label: 'Hijau Afirmasi',
    iconBg: 'bg-[#1E7A46]',
    titleText: 'text-[#1E7A46]',
    bulletDot: 'bg-[#1E7A46]',
    ctaText: 'text-[#1E7A46] hover:text-[#166037]',
    badgeBg: 'bg-[#1E7A46]/90 text-white',
    icon: HeartHandshake,
  },
  purple: {
    label: 'Ungu Tahfidz',
    iconBg: 'bg-[#7C3AED]',
    titleText: 'text-[#7C3AED]',
    bulletDot: 'bg-[#7C3AED]',
    ctaText: 'text-[#7C3AED] hover:text-[#6D28D9]',
    badgeBg: 'bg-[#7C3AED]/90 text-white',
    icon: BookCheck,
  },
  teal: {
    label: 'Teal ICP / Khusus',
    iconBg: 'bg-[#0F766E]',
    titleText: 'text-[#0F766E]',
    bulletDot: 'bg-[#0F766E]',
    ctaText: 'text-[#0F766E] hover:text-[#0D5B54]',
    badgeBg: 'bg-[#0F766E]/90 text-white',
    icon: Sparkles,
  },
};

export const PRESET_TRACK_IMAGES: { label: string; url: string }[] = [
  { label: 'Pembelajaran Akademik', url: '/images/hero-academic.jpg' },
  { label: 'Prestasi & Olimpiade (OSN)', url: '/images/news-osn.jpg' },
  { label: 'Pembinaan & Karakter', url: '/images/keunggulan-03.jpg' },
  { label: 'Program Tahfidz & Al-Qur\'an', url: '/images/keunggulan-04.jpg' },
  { label: 'Lesson Study / ICP', url: '/images/news-lesson-study.jpg' },
  { label: 'Kegiatan Siswa SPMB', url: '/images/ppdb-students.jpg' },
  { label: 'Lingkungan & Gerbang Sekolah', url: '/images/school-gate.jpg' },
];
