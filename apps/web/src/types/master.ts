/**
 * Definisi tipe data modul Master Data SISTLABUM
 * (ADM-MST-01 s/d ADM-MST-06)
 */

// ============================================================================
// ADM-MST-01: Tahun Ajaran & Semester
// ============================================================================

export interface AcademicYearItem {
  id: string;
  school_id?: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  semesters_count?: number;
  classes_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface SemesterItem {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ActivePeriodData {
  academicYear: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
  } | null;
  semester: {
    id: string;
    academicYearId: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
  } | null;
}

export interface AcademicYearFormValues {
  name: string;
  start_date: string;
  end_date: string;
  is_active?: boolean;
}

export interface SemesterFormValues {
  name: string;
  start_date: string;
  end_date: string;
  is_active?: boolean;
}

// ============================================================================
// ADM-MST-02: Siswa
// ============================================================================

export type StudentStatus = 'aktif' | 'lulus' | 'pindah' | 'keluar' | 'mutasi_keluar';

export type ProgramType = 'reguler' | 'tahfidz' | 'icp' | 'inklusi';
export type Gender = 'L' | 'P';

export interface StudentItem {
  id: string;
  school_id?: string;
  user_id?: string | null;
  user?: {
    id: string;
    username: string;
    email: string;
  } | null;
  nis: string;
  nisn: string;
  nik?: string;
  kk_number?: string | null;
  akta_reg_no?: string | null;
  full_name: string;
  nickname?: string | null;
  gender: Gender;
  birth_place: string;
  birth_date: string;
  religion?: string | null;
  special_needs?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  email?: string | null;
  nationality?: string | null;
  child_order?: number | null;
  siblings_count?: number | null;
  siblings_step_count?: number | null;
  siblings_foster_count?: number | null;
  blood_type?: string | null;
  orphan_status?: string | null;
  home_language?: string | null;
  living_with?: string | null;
  distance_km?: number | string | null;
  travel_time_minutes?: number | null;
  transportation_mode?: string | null;
  medical_history?: string | null;
  physical_disability?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  head_circumference_cm?: number | null;
  hobby?: string | null;
  aspiration?: string | null;
  arts_interest?: string | null;
  sports_interest?: string | null;
  organization_interest?: string | null;
  rt_rw?: string | null;
  dusun?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  domicile_same_as_ktp?: boolean;
  ktp_address?: string | null;
  ktp_rt_rw?: string | null;
  ktp_dusun?: string | null;
  ktp_village?: string | null;
  ktp_district?: string | null;
  ktp_city?: string | null;
  ktp_province?: string | null;
  ktp_postal_code?: string | null;
  ktp_latitude?: string | null;
  ktp_longitude?: string | null;
  paud_formal?: boolean;
  paud_nonformal?: boolean;
  origin_school_name?: string | null;
  origin_school_npsn?: string | null;
  origin_school_address?: string | null;
  sd_district?: string | null;
  sd_city?: string | null;
  sd_province?: string | null;
  graduation_year?: number | null;
  ijazah_number?: string | null;
  ijazah_date?: string | null;
  skhun_number?: string | null;
  sd_study_duration_years?: number | null;
  admission_type?: string | null;
  transfer_from_school?: string | null;
  transfer_from_npsn?: string | null;
  transfer_from_district?: string | null;
  transfer_from_city?: string | null;
  transfer_from_province?: string | null;
  transfer_reason?: string | null;
  previous_academic_scores?: Record<string, string | number | null> | null;
  ppdb_registration_no?: string | null;
  documents?: Array<{
    id: string;
    document_type: string;
    file?: {
      id: string;
      original_name?: string;
      object_key?: string;
      mime_type?: string;
      size_bytes?: number;
    } | null;
  }>;
  photo_file_id?: string | null;
  photo_file?: {
    id: string;
    url?: string | null;
    object_key?: string;
  } | null;
  photo_url?: string | null;
  status: StudentStatus;
  program_type?: ProgramType;
  entry_date: string;
  graduated_at?: string | null;
  classes?: Array<{
    id: string;
    name: string;
    grade_level_id?: string;
    academic_year_id?: string;
    pivot?: {
      joined_at?: string;
      left_at?: string | null;
    };
  }>;
  guardians?: Array<GuardianItem & {
    pivot?: {
      relationship: string;
      is_primary: boolean;
    };
  }>;
  statusHistory?: StatusHistoryItem[];
  status_history?: StatusHistoryItem[];
  created_at?: string;
  updated_at?: string;
}

export interface StatusHistoryItem {
  id: string;
  student_id: string;
  previous_status?: string | null;
  new_status?: string;
  status?: string;
  reason?: string | null;
  effective_date: string;
  created_at: string;
}

export interface StudentFormValues {
  nis: string;
  nisn: string;
  nik: string;
  kk_number?: string | null;
  akta_reg_no?: string | null;
  full_name: string;
  nickname?: string | null;
  gender: Gender;
  birth_place: string;
  birth_date: string;
  religion?: string;
  nationality?: string | null;
  special_needs?: string | null;
  whatsapp_number?: string | null;
  phone?: string | null;
  email?: string | null;
  child_order?: number | string | null;
  siblings_count?: number | string | null;
  siblings_step_count?: number | string | null;
  siblings_foster_count?: number | string | null;
  blood_type?: string | null;
  orphan_status?: string | null;
  home_language?: string | null;
  living_with?: string | null;
  address?: string;
  rt_rw?: string | null;
  dusun?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  domicile_same_as_ktp?: boolean;
  ktp_address?: string | null;
  ktp_rt_rw?: string | null;
  ktp_dusun?: string | null;
  ktp_village?: string | null;
  ktp_district?: string | null;
  ktp_city?: string | null;
  ktp_province?: string | null;
  ktp_postal_code?: string | null;
  distance_km?: number | string | null;
  travel_time_minutes?: number | string | null;
  transportation_mode?: string | null;
  medical_history?: string | null;
  physical_disability?: string | null;
  height_cm?: number | string | null;
  weight_kg?: number | string | null;
  head_circumference_cm?: number | string | null;
  hobby?: string | null;
  aspiration?: string | null;
  arts_interest?: string | null;
  sports_interest?: string | null;
  organization_interest?: string | null;
  paud_formal?: boolean;
  paud_nonformal?: boolean;
  origin_school_name?: string | null;
  origin_school_npsn?: string | null;
  origin_school_address?: string | null;
  sd_district?: string | null;
  sd_city?: string | null;
  sd_province?: string | null;
  graduation_year?: number | string | null;
  ijazah_number?: string | null;
  ijazah_date?: string | null;
  skhun_number?: string | null;
  sd_study_duration_years?: number | string | null;
  admission_type?: string | null;
  transfer_from_school?: string | null;
  transfer_from_npsn?: string | null;
  transfer_from_district?: string | null;
  transfer_from_city?: string | null;
  transfer_from_province?: string | null;
  transfer_reason?: string | null;
  entry_date: string;
  status?: StudentStatus;
  program_type?: ProgramType;
  photo_file_id?: string | null;
}

export interface ChangeStudentStatusFormValues {
  status: StudentStatus;
  reason?: string;
  destination_school?: string;
  letter_number?: string;
  ijazah_number?: string;
  ijazah_date?: string;
  effective_date: string;
}

// ============================================================================
// ADM-MST-03: Guru & Tenaga Kependidikan
// ============================================================================

export type TeacherEmploymentStatus = 'tetap' | 'honorer' | 'kontrak';

export interface TeacherSalarySlipItem {
  id: string;
  teacher_id: string;
  slip_number?: string | null;
  period_month: number;
  period_year: number;
  period_formatted?: string;
  payment_date?: string | null;
  basic_salary: number | string;
  allowances: number | string;
  deductions: number | string;
  net_salary: number | string;
  status: string;
  notes?: string | null;
  file_id?: string | null;
  file?: {
    id: string;
    mime_type: string;
    size_bytes: number;
  } | null;
  creator?: {
    id: string;
    username: string;
  } | null;
  created_at?: string;
}

export interface TeachingHoursRecap {
  teacher: {
    id: string;
    full_name: string;
    nip?: string | null;
    status: string;
  };
  total_hours: number;
  target_hours: number;
  is_target_met: boolean;
  difference: number;
  assignments_count: number;
  homeroom_count: number;
  assignments: Array<{
    id: string;
    subject_id: string;
    subject_name: string;
    subject_code: string;
    class_id: string;
    class_name: string;
    semester_name: string;
    hours_per_week: number;
  }>;
}

export interface TeacherItem {
  id: string;
  school_id?: string;
  user_id?: string | null;
  nip?: string | null;
  nuptk?: string | null;
  full_name: string;
  position?: string | null;
  status: TeacherEmploymentStatus;
  photo_file_id?: string | null;
  photo_file?: {
    id: string;
    url?: string | null;
    object_key?: string;
  } | null;
  photo_url?: string | null;
  total_teaching_hours?: number;
  totalTeachingHours?: number;
  salarySlips?: TeacherSalarySlipItem[];
  salary_slips?: TeacherSalarySlipItem[];
  user?: {
    id: string;
    username: string;
    email: string;
  } | null;
  homeroomClasses?: Array<{
    id: string;
    name: string;
    academic_year_id: string;
  }>;
  teachingAssignments?: Array<{
    id: string;
    subject?: {
      id: string;
      name: string;
      code: string;
    };
    class?: {
      id: string;
      name: string;
    };
    hours_per_week?: number;
  }>;
  created_at?: string;
  updated_at?: string;
}

export interface TeacherFormValues {
  full_name: string;
  nip?: string;
  nuptk?: string;
  position?: string;
  status: TeacherEmploymentStatus;
  user_id?: string;
  photo_file_id?: string | null;
  create_user_account?: boolean;
  username?: string;
  email?: string;
  password?: string;
}

export interface TeacherSalarySlipFormValues {
  period_month: number;
  period_year: number;
  payment_date?: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary?: number;
  slip_number?: string;
  status?: string;
  notes?: string;
  file?: File | null;
}

// ============================================================================
// ADM-MST-05: Rombongan Belajar (Kelas & Roster)
// ============================================================================

export interface GradeLevelItem {
  id: string;
  level: number;
  name: string;
}

export interface MajorItem {
  id: string;
  code: string;
  name: string;
}

export interface SchoolClassItem {
  id: string;
  school_id?: string;
  academic_year_id: string;
  grade_level_id: string;
  major_id?: string | null;
  homeroom_teacher_id?: string | null;
  name: string;
  capacity: number;
  program_type?: ProgramType;
  active_students_count?: number;
  // API mengirim snake_case; camelCase dipertahankan untuk kompatibilitas.
  academic_year?: {
    id: string;
    name: string;
    is_active?: boolean;
  };
  grade_level?: GradeLevelItem;
  homeroom_teacher?: {
    id: string;
    full_name: string;
    nip?: string | null;
  } | null;
  academicYear?: {
    id: string;
    name: string;
    is_active?: boolean;
  };
  gradeLevel?: GradeLevelItem;
  major?: MajorItem | null;
  homeroomTeacher?: {
    id: string;
    full_name: string;
    nip?: string | null;
  } | null;
  created_at?: string;
  updated_at?: string;
}

export interface ClassFormValues {
  academic_year_id: string;
  grade_level_id: string;
  major_id?: string;
  homeroom_teacher_id?: string;
  name: string;
  capacity: number;
  program_type?: ProgramType;
}

export interface ClassStudentItem {
  id: string;
  nis: string;
  nisn: string;
  full_name: string;
  gender: Gender;
  status: StudentStatus;
  pivot?: {
    id: string;
    joined_at: string;
    left_at: string | null;
  };
}

export interface TransferStudentFormValues {
  student_id: string;
  target_class_id: string;
  effective_date: string;
  reason?: string;
}

// ============================================================================
// ADM-MST-06: Mata Pelajaran & Penugasan Mengajar
// ============================================================================

export interface SubjectItem {
  id: string;
  school_id?: string;
  code: string;
  name: string;
  subject_group: string;
  created_at?: string;
  updated_at?: string;
}

export interface SubjectFormValues {
  code: string;
  name: string;
  subject_group: string;
}

export interface TeachingAssignmentItem {
  id: string;
  semester_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  hours_per_week?: number;
  semester?: {
    id: string;
    name: string;
  };
  class?: {
    id: string;
    name: string;
  };
  subject?: {
    id: string;
    name: string;
    code: string;
  };
  teacher?: {
    id: string;
    full_name: string;
    nip?: string | null;
  };
  created_at?: string;
  updated_at?: string;
}

export interface TeachingAssignmentFormValues {
  semester_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  hours_per_week?: number;
}

// ============================================================================
// ADM-MST-04: Orang Tua / Wali & Relasi Siswa
// ============================================================================

export interface GuardianItem {
  id: string;
  school_id?: string;
  user_id?: string | null;
  full_name: string;
  gender?: 'L' | 'P' | null;
  birth_place?: string | null;
  birth_date?: string | null;
  education?: string | null;
  phone: string;
  whatsapp_number?: string | null;
  email?: string | null;
  occupation?: string | null;
  income_range?: string | null;
  address?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  domicile_same_as_ktp?: boolean;
  ktp_address?: string | null;
  ktp_latitude?: string | null;
  ktp_longitude?: string | null;
  work_address?: string | null;
  is_alive?: boolean;
  user?: {
    id: string;
    username: string;
    email: string;
  } | null;
  students?: Array<{
    id: string;
    nis: string;
    nisn: string;
    full_name: string;
    documents?: Array<{
      id: string;
      document_type: string;
      file?: {
        id: string;
        original_name?: string;
        object_key?: string;
        mime_type?: string;
        size_bytes?: number;
      } | null;
    }>;
    pivot?: {
      relationship: string;
      is_primary: boolean;
    };
  }>;
  created_at?: string;
  updated_at?: string;
}

export interface GuardianFormValues {
  full_name: string;
  phone: string;
  occupation?: string;
  address?: string;
  user_id?: string;
  create_user_account?: boolean;
  username?: string;
  email?: string;
  password?: string;
}

export interface AttachStudentGuardianFormValues {
  guardian_id: string;
  relationship: string;
  is_primary?: boolean;
}

// ============================================================================
// ADM-MST-02 / ADM-MST-09: Buku Induk & Rekonsiliasi Dapodik
// ============================================================================

export interface BukuIndukGuardianSection {
  id: string;
  relationship?: string | null;
  full_name: string;
  nik?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  nationality?: string | null;
  education?: string | null;
  occupation?: string | null;
  income_range?: string | null;
  special_needs?: string | null;
  address?: string | null;
  rt_rw?: string | null;
  dusun?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  phone?: string | null;
  email?: string | null;
  is_alive?: boolean;
}

export interface BukuIndukData {
  student_id: string;
  nis: string;
  nisn: string;
  status: string;
  class_name?: string | null;
  grade_level?: string | null;
  academic_year?: string | null;
  homeroom_teacher?: string | null;
  program_type?: string | null;
  photo_url?: string | null;
  section_a: Record<string, string | number | null | undefined>;
  section_b: {
    ktp_address: Record<string, string | null | undefined>;
    domicile_address: Record<string, string | null | undefined>;
    phone?: string | null;
    email?: string | null;
    living_with?: string | null;
    distance_km?: string | number | null;
    travel_time_minutes?: number | null;
    transportation_mode?: string | null;
  };
  section_c: Record<string, string | number | null | undefined>;
  section_d: Record<string, string | number | boolean | null | undefined>;
  section_e_father: BukuIndukGuardianSection | null;
  section_f_mother: BukuIndukGuardianSection | null;
  section_g_guardian: BukuIndukGuardianSection | null;
  section_h: Record<string, string | null | undefined>;
  section_i: {
    status: string;
    mutation_destination?: string | null;
    mutation_letter_no?: string | null;
    mutation_reason?: string | null;
    graduated_at?: string | null;
    ijazah_date?: string | null;
    ijazah_number?: string | null;
    graduation_destination?: string | null;
    history: Array<{
      status: string;
      reason?: string | null;
      destination_school?: string | null;
      letter_number?: string | null;
      effective_date?: string | null;
    }>;
  };
  section_j: {
    important_notes?: string | null;
  };
  documents: Array<{
    id: string;
    document_type: string;
    original_name: string;
    download_url: string;
  }>;
}

export interface DapodikImportBatch {
  id: string;
  source_filename: string;
  downloaded_at?: string | null;
  total_rows: number;
  matched_rows: number;
  discrepancy_rows: number;
  unmatched_rows: number;
  summary?: {
    field_diff_counts?: Record<string, number>;
    portal_active_missing_in_dapodik?: number;
  } | null;
  created_at: string;
}

export interface DapodikReconciliationRecord {
  id: string;
  row_number: number;
  nipd?: string | null;
  nisn?: string | null;
  full_name: string;
  gender?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  rombel_name?: string | null;
  reconcile_status: 'matched' | 'diff' | 'unmatched';
  diff_fields: Array<{
    field: string;
    label: string;
    portal_value: string;
    dapodik_value: string;
  }>;
  resolved_at?: string | null;
  matched_student?: {
    id: string;
    nis: string;
    full_name: string;
    class_name?: string | null;
    status: string;
  } | null;
}

export interface DapodikCompareResponse {
  student: {
    id: string;
    nis: string;
    nisn: string;
    full_name: string;
    class_name?: string | null;
  };
  import_id?: string | null;
  dapodik_record_id?: string | null;
  dapodik_found: boolean;
  summary: {
    sesuai: number;
    berbeda: number;
    tidak_ditemukan: number;
  };
  rows: Array<{
    key: string;
    label: string;
    portal_value: string;
    dapodik_value: string;
    status: 'SESUAI' | 'BERBEDA' | 'TIDAK DITEMUKAN';
  }>;
}
