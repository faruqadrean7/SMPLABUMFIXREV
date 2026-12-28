import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface EmployeeListItem {
  id: string;
  teacher_id?: string | null;
  staff_id?: string | null;
  employee_category: string;
  full_name: string;
  gender: 'L' | 'P';
  birth_place?: string | null;
  birth_date?: string | null;
  age?: number | null;
  marital_status?: string | null;
  latest_education?: string | null;
  status_dapodik?: string | null;
  status_upt?: string | null;
  nip?: string | null;
  niy_nigk?: string | null;
  nuptk?: string | null;
  job_title?: string | null;
  tmt_entry?: string | null;
  tenure_years?: number | null;
  is_certified: boolean;
  phone?: string | null;
  email?: string | null;
  domicile_city?: string | null;
  is_active: boolean;
}

export interface EmployeeEducationRow {
  level: string;
  institution_name: string;
  entry_year?: string | null;
  graduation_year?: string | null;
  front_title?: string | null;
  back_title?: string | null;
  document_url?: string | null;
  sort_order?: number;
}

export interface EmployeeCareerHistoryRow {
  tier_order: number;
  tier_name?: string | null;
  sk_number?: string | null;
  sk_date?: string | null;
  issuing_institution?: string | null;
  approving_official?: string | null;
  is_active_tier?: boolean;
  document_url?: string | null;
}

export interface EmployeeCertificationRow {
  certification_type: string;
  study_field?: string | null;
  certificate_number?: string | null;
  nrg?: string | null;
  participant_number?: string | null;
  issuing_institution?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  qualification?: string | null;
  document_url?: string | null;
}

export interface EmployeeFamilyMemberRow {
  child_order?: number | null;
  full_name: string;
  relationship?: string | null;
  education_level?: string | null;
  nik?: string | null;
  nisn?: string | null;
  gender?: 'L' | 'P' | null;
  birth_place?: string | null;
  birth_date?: string | null;
  occupation?: string | null;
  parent_name?: string | null;
  document_url?: string | null;
}

export interface EmployeeFormValues {
  employee_category: 'guru_kepsek' | 'ktu' | 'tendik';
  full_name: string;
  ktp_name?: string | null;
  gender?: 'L' | 'P';
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  mother_name?: string | null;
  nik?: string | null;
  kk_number?: string | null;
  marital_status?: string | null;
  children_count?: number | string | null;
  spouse_name?: string | null;
  spouse_nip?: string | null;
  spouse_occupation?: string | null;
  spouse_nik?: string | null;
  spouse_birth_info?: string | null;
  spouse_phone?: string | null;
  ktp_address?: string | null;
  ktp_rt_rw?: string | null;
  ktp_dusun?: string | null;
  ktp_village?: string | null;
  ktp_district?: string | null;
  ktp_city?: string | null;
  ktp_province?: string | null;
  ktp_postal_code?: string | null;
  domicile_address?: string | null;
  domicile_rt_rw?: string | null;
  domicile_dusun?: string | null;
  domicile_village?: string | null;
  domicile_district?: string | null;
  domicile_city?: string | null;
  domicile_province?: string | null;
  domicile_postal_code?: string | null;
  phone?: string | null;
  home_phone?: string | null;
  email?: string | null;
  bank_name?: string | null;
  bank_account_holder?: string | null;
  bank_account_no?: string | null;
  work_location?: string | null;
  tax_name?: string | null;
  npwp?: string | null;
  bpjs_kesehatan?: string | null;
  bpjs_ketenagakerjaan?: string | null;
  height_cm?: number | string | null;
  weight_kg?: number | string | null;
  nip?: string | null;
  niy_nigk?: string | null;
  nuptk?: string | null;
  nrg?: string | null;
  rank_grade?: string | null;
  rank_sk_number?: string | null;
  rank_sk_date?: string | null;
  rank_issuer?: string | null;
  rank_signer?: string | null;
  status_dapodik?: string | null;
  status_upt?: string | null;
  latest_education?: string | null;
  job_title?: string | null;
  tmt_entry?: string | null;
  is_certified?: boolean;
  has_principal_license?: boolean;
  nukks_number?: string | null;
  lab_skill?: string | null;
  abk_skill?: string | null;
  braille_skill?: string | null;
  sign_language_skill?: string | null;
  additional_duties?: string[];
  document_links?: Record<string, string>;
  is_active?: boolean;
  educations?: EmployeeEducationRow[];
  career_histories?: EmployeeCareerHistoryRow[];
  certifications?: EmployeeCertificationRow[];
  family_members?: EmployeeFamilyMemberRow[];
}

export interface EmployeeDetailPayload extends EmployeeFormValues {
  id: string;
  teacher_id?: string | null;
  staff_id?: string | null;
}

export interface EmployeeListResponse {
  summary: {
    total: number;
    male: number;
    female: number;
    gt_pt_count: number;
    non_tetap_count: number;
    certified_count: number;
    certified_pct: number;
  };
  data: EmployeeListItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const employeesApi = {
  async list(params?: {
    page?: number;
    limit?: number;
    q?: string;
    category?: string;
    status_upt?: string;
    status_dapodik?: string;
    is_certified?: string;
    latest_education?: string;
  }): Promise<EmployeeListResponse> {
    const res = await apiClient.get<ApiResponse<EmployeeListResponse>>('/employees', { params });
    return res.data.data;
  },

  async get(id: string): Promise<EmployeeDetailPayload> {
    const res = await apiClient.get<ApiResponse<EmployeeDetailPayload>>(`/employees/${id}`);
    return res.data.data;
  },

  async create(values: EmployeeFormValues): Promise<EmployeeDetailPayload> {
    const res = await apiClient.post<ApiResponse<EmployeeDetailPayload>>('/employees', values);
    return res.data.data;
  },

  async update(id: string, values: Partial<EmployeeFormValues>): Promise<EmployeeDetailPayload> {
    const res = await apiClient.put<ApiResponse<EmployeeDetailPayload>>(`/employees/${id}`, values);
    return res.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/employees/${id}`);
  },

  async getStatistics() {
    const res = await apiClient.get('/employees/statistics');
    return res.data.data;
  },

  async getRekapSk() {
    const res = await apiClient.get('/employees/rekap-sk');
    return res.data.data;
  },

  async getBukuInduk(id: string) {
    const res = await apiClient.get(`/employees/${id}/buku-induk`);
    return res.data.data;
  },

  async openBukuIndukPdf(id: string): Promise<void> {
    const res = await apiClient.get<Blob>(`/employees/${id}/buku-induk/pdf`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => window.URL.revokeObjectURL(url), 15_000);
  },
};
