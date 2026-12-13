export interface AkademikFormState {
  // Relasi lookup
  curriculum_id: string;
  subject_id: string;
  teacher_id: string;
  class_id: string;
  // Kurikulum
  code: string;
  name: string;
  effective_year: string;
  is_active: boolean;
  description: string;
  // CP / TP
  phase: string;
  outcome_status: 'aktif' | 'nonaktif';
  // Kalender Akademik
  title: string;
  category: 'efektif' | 'ujian' | 'libur' | 'rapor' | 'kegiatan';
  start_date: string;
  end_date: string;
  semester_label: string;
  // Modul Ajar
  grade_level: string;
  module_status: 'draft' | 'disetujui';
  notes: string;
  // Asesmen
  assessment_type: 'uts' | 'uas' | 'sumatif' | 'formatif';
  assessment_date: string;
  weight_percent: string;
  assessment_status: 'terjadwal' | 'selesai';
}

export function createEmptyAkademikForm(): AkademikFormState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    curriculum_id: '',
    subject_id: '',
    teacher_id: '',
    class_id: '',
    code: '',
    name: '',
    effective_year: '2026/2027',
    is_active: true,
    description: '',
    phase: 'Fase D',
    outcome_status: 'aktif',
    title: '',
    category: 'efektif',
    start_date: today,
    end_date: '',
    semester_label: 'Ganjil 2026/2027',
    grade_level: 'Kelas 7',
    module_status: 'disetujui',
    notes: '',
    assessment_type: 'uts',
    assessment_date: today,
    weight_percent: '30',
    assessment_status: 'terjadwal',
  };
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
