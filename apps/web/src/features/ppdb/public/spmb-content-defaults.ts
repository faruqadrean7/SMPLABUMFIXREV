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
  { code: 'reguler', label: 'Reguler', rombel_count: 0, student_quota: 0, offline_filled_quota: 0 },
  { code: 'tahfidz', label: 'Tahfidz', rombel_count: 0, student_quota: 0, offline_filled_quota: 0 },
  { code: 'icp', label: 'ICP (International Class Program)', rombel_count: 0, student_quota: 0, offline_filled_quota: 0 },
  { code: 'inklusi', label: 'Inklusi', rombel_count: 0, student_quota: 0, offline_filled_quota: 0 },
];

export const DEFAULT_FLOW_TITLE = 'Alur Pendaftaran — 4 Tahap';
export const DEFAULT_FLOW_SUBTITLE =
  'Pendaftaran, seleksi ujian & wawancara, daftar ulang, sampai resmi menjadi peserta didik SMP Laboratorium UM.';

export const DEFAULT_FLOW_STEPS: SpmbFlowStepItem[] = [
  {
    step: '01',
    icon: 'FileText',
    title: 'Formulir Pendaftaran',
    desc: 'Isi nama, NIS, asal sekolah, program pilihan, nomor WhatsApp, dan unggah bukti pembayaran formulir',
  },
  {
    step: '02',
    icon: 'CheckCircle2',
    title: 'Verifikasi & Akun',
    desc: 'Panitia memverifikasi pembayaran, lalu akun Dashboard Calon Siswa dikirim melalui WhatsApp',
  },
  {
    step: '03',
    icon: 'Users',
    title: 'Ujian & Wawancara',
    desc: 'Ikuti ujian seleksi dan wawancara sesuai jadwal yang tampil di dashboard',
  },
  {
    step: '04',
    icon: 'UploadCloud',
    title: 'Pengumuman & Daftar Ulang',
    desc: 'Jika lulus: lengkapi data diri, orang tua, asal sekolah, nilai, berkas, dan bayar daftar ulang',
  },
  {
    step: '05',
    icon: 'GraduationCap',
    title: 'Aktivasi Akun Resmi',
    desc: 'Akun siswa & orang tua diterbitkan, data masuk master data sekolah — resmi jadi peserta didik',
  },
];

export const DEFAULT_TRACK_CARDS: SpmbTrackCardItem[] = [
  {
    code: 'REGULER',
    title: 'Jalur Reguler',
    quota_label: 'Kuota 60% Rombel',
    description: 'Penilaian nilai rapor, tes pemetaan skolastik, dan wawancara peminatan.',
    highlights: ['Kurikulum Merdeka', 'Mastery Learning', 'Pembinaan karakter & adab'],
    image_url: '/images/hero-academic.jpg',
    accent: 'navy',
    cta_label: 'Detail & Daftar Jalur',
  },
  {
    code: 'PRESTASI',
    title: 'Jalur Prestasi',
    quota_label: 'Kuota 20% Rombel',
    description: 'Untuk peraih juara OSN, O2SN, FLS2N, atau prestasi non-akademik lainnya.',
    highlights: ['Bebas tes tulis akademik', 'Prioritas kuota', 'Sertifikat / piagam prestasi'],
    image_url: '/images/news-osn.jpg',
    accent: 'gold',
    cta_label: 'Detail & Daftar Jalur',
  },
  {
    code: 'AFIRMASI',
    title: 'Jalur Afirmasi',
    quota_label: 'Kuota 15% Rombel',
    description: 'Untuk pemegang KIP, PKH, atau terdaftar DTKS.',
    highlights: ['Bantuan subsidi pendidikan', 'Kesempatan yang sama', 'Pendampingan khusus'],
    image_url: '/images/keunggulan-03.jpg',
    accent: 'green',
    cta_label: 'Detail & Daftar Jalur',
  },
  {
    code: 'TAHFIDZ',
    title: "Jalur Tahfidz Qur'an",
    quota_label: 'Kuota 5% Rombel',
    description: "Untuk penghafal Al-Qur'an minimal 2 Juz mutqin.",
    highlights: ["Uji tasmi' langsung", 'Pembinaan intensif', 'Integrasi kurikulum akademik'],
    image_url: '/images/keunggulan-04.jpg',
    accent: 'purple',
    cta_label: 'Detail & Daftar Jalur',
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
