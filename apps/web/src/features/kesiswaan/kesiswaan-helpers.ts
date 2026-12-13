export interface KesiswaanFormState {
  student_id: string;
  // Alamat & Kontak Darurat
  address: string;
  rt_rw: string;
  village: string;
  district: string;
  city: string;
  phone: string;
  whatsapp_number: string;
  living_with: string;
  distance_km: string;
  transportation_mode: string;
  // Riwayat Pendidikan Asal
  origin_school_name: string;
  origin_school_npsn: string;
  ijazah_number: string;
  skhun_number: string;
  sd_study_duration_years: string;
  // Keluarga
  guardian_name: string;
  relationship: 'ayah' | 'ibu' | 'wali';
  guardian_phone: string;
  occupation: string;
  is_primary: boolean;
  child_order: string;
  siblings_count: string;
  // Kenaikan Kelas
  target_class_id: string;
  joined_at: string;
  // Mutasi
  mutation_type: 'masuk' | 'keluar';
  mutation_date: string;
  origin_or_target_school: string;
  sk_number: string;
  mutation_status: 'diproses' | 'selesai';
  reason: string;
  // Kelulusan & Alumni
  graduation_year: string;
  next_institution: string;
  study_program: string;
  alumni_status: string;
  alumni_phone: string;
  // Beasiswa
  program_name: string;
  provider: string;
  academic_year_label: string;
  amount: string;
  scholarship_status: 'aktif' | 'selesai';
  notes: string;
  // Organisasi
  organization_name: string;
  position: string;
  period_label: string;
  organization_status: 'aktif' | 'purna';
}

export function createEmptyKesiswaanForm(): KesiswaanFormState {
  const today = new Date().toISOString().slice(0, 10);
  const year = String(new Date().getFullYear());
  return {
    student_id: '',
    address: '',
    rt_rw: '',
    village: '',
    district: '',
    city: '',
    phone: '',
    whatsapp_number: '',
    living_with: 'Orang Tua',
    distance_km: '',
    transportation_mode: '',
    origin_school_name: '',
    origin_school_npsn: '',
    ijazah_number: '',
    skhun_number: '',
    sd_study_duration_years: '6',
    guardian_name: '',
    relationship: 'ayah',
    guardian_phone: '',
    occupation: '',
    is_primary: true,
    child_order: '',
    siblings_count: '',
    target_class_id: '',
    joined_at: today,
    mutation_type: 'keluar',
    mutation_date: today,
    origin_or_target_school: '',
    sk_number: '',
    mutation_status: 'selesai',
    reason: '',
    graduation_year: year,
    next_institution: '',
    study_program: '',
    alumni_status: 'lanjut_studi',
    alumni_phone: '',
    program_name: '',
    provider: '',
    academic_year_label: '2026/2027',
    amount: '0',
    scholarship_status: 'aktif',
    notes: '',
    organization_name: 'OSIS',
    position: '',
    period_label: '2026/2027',
    organization_status: 'aktif',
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
