export interface HrmFormState {
  employee_profile_id: string;
  // Status / Jabatan pegawai
  job_title: string;
  employee_category: 'guru_kepsek' | 'ktu' | 'tendik' | 'guru';
  status_upt: string;
  status_dapodik: string;
  rank_grade: string;
  tmt_entry: string;
  is_certified: boolean;
  is_active: boolean;
  // Pendidikan
  level: string;
  institution_name: string;
  entry_year: string;
  graduation_year: string;
  front_title: string;
  back_title: string;
  // Karier / Kepangkatan
  tier_order: string;
  tier_name: string;
  sk_number: string;
  sk_date: string;
  issuing_institution: string;
  approving_official: string;
  is_active_tier: boolean;
  // Sertifikasi & Pelatihan
  certification_type: string;
  study_field: string;
  certificate_number: string;
  nrg: string;
  participant_number: string;
  valid_from: string;
  valid_until: string;
  qualification: string;
  // Kontrak & SK
  number: string;
  title: string;
  start_date: string;
  end_date: string;
  issuer: string;
  contract_status: 'aktif' | 'diperpanjang' | 'berakhir' | 'nonaktif';
  // Penugasan & Beban Kerja
  academic_year_label: string;
  role_or_subject: string;
  weekly_hours: string;
  equivalence_hours: string;
  assignment_status: 'aktif' | 'selesai';
  // Penilaian Kinerja
  period_label: string;
  score: string;
  predicate: string;
  reviewer_name: string;
  reviewed_at: string;
  // Penggajian
  period_month: string;
  base_salary: string;
  allowances: string;
  deductions: string;
  payroll_status: 'draft' | 'disetujui' | 'dibayar';
  // Pensiun / Pemberhentian
  offboarding_type: 'pensiun' | 'mutasi' | 'berhenti';
  effective_date: string;
  reason: string;
  offboarding_status: 'diproses' | 'selesai';
  // Keluarga
  full_name: string;
  relationship: 'pasangan' | 'anak' | 'orang_tua' | 'wali';
  child_order: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  education_level: string;
  occupation: string;
  marital_status: string;
  notes: string;
}

export function createEmptyHrmForm(): HrmFormState {
  const nowMonth = new Date().toISOString().slice(0, 7);
  return {
    employee_profile_id: '',
    job_title: '',
    employee_category: 'guru_kepsek',
    status_upt: 'GT/PT',
    status_dapodik: 'GTY/PTY',
    rank_grade: '',
    tmt_entry: '',
    is_certified: false,
    is_active: true,
    level: 'S1',
    institution_name: '',
    entry_year: '',
    graduation_year: '',
    front_title: '',
    back_title: '',
    tier_order: '1',
    tier_name: '',
    sk_number: '',
    sk_date: '',
    issuing_institution: '',
    approving_official: '',
    is_active_tier: true,
    certification_type: 'Sertifikat Pendidik (PPG)',
    study_field: '',
    certificate_number: '',
    nrg: '',
    participant_number: '',
    valid_from: '',
    valid_until: '',
    qualification: '',
    number: '',
    title: '',
    start_date: '',
    end_date: '',
    issuer: '',
    contract_status: 'aktif',
    academic_year_label: '2026/2027',
    role_or_subject: '',
    weekly_hours: '24',
    equivalence_hours: '0',
    assignment_status: 'aktif',
    period_label: '2026 Semester 1',
    score: '85',
    predicate: '',
    reviewer_name: 'Kepala Sekolah',
    reviewed_at: '',
    period_month: nowMonth,
    base_salary: '3500000',
    allowances: '500000',
    deductions: '0',
    payroll_status: 'draft',
    offboarding_type: 'pensiun',
    effective_date: '',
    reason: '',
    offboarding_status: 'diproses',
    full_name: '',
    relationship: 'anak',
    child_order: '',
    gender: 'L',
    birth_place: '',
    birth_date: '',
    education_level: '',
    occupation: '',
    marital_status: 'Kawin',
    notes: '',
  };
}

export function formatIdr(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '-';
  return String(value).slice(0, 10);
}

export function daysUntil(dateString: string | null | undefined): number | null {
  if (!dateString) return null;
  const target = new Date(String(dateString).slice(0, 10));
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    if (maybeAxios.response?.data?.message) {
      return maybeAxios.response.data.message;
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

export function computeAutoPredicate(scoreRaw: string | number): string {
  const score = Number(scoreRaw);
  if (Number.isNaN(score)) return 'Baik';
  if (score >= 91) return 'Amat Baik';
  if (score >= 76) return 'Baik';
  if (score >= 61) return 'Cukup';
  return 'Kurang';
}

export const HRM_FALLBACK_EQUIVALENCE_PRESETS = [
  { code: 'custom', label: 'Pilih preset tugas ekuivalensi (opsional)', hours: 0 },
  { code: 'wakasek', label: 'Wakil Kepala Sekolah / Ka. Perpus / Ka. Lab (+12 JP)', hours: 12 },
  { code: 'walas', label: 'Wali Kelas (+2 JP)', hours: 2 },
  { code: 'pembina', label: 'Pembina OSIS / Ekstrakurikuler (+2 JP)', hours: 2 },
  { code: 'koordinator', label: 'Koordinator P5 / Inklusif / Ketua TPPK (+2 JP)', hours: 2 },
  { code: 'piket', label: 'Guru Piket / Anggota TPPK (+1 JP)', hours: 1 },
];
