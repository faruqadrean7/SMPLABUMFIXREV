import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface HrmEmployeeSummary {
  id: string;
  school_id?: string | null;
  full_name: string;
  nip?: string | null;
  nuptk?: string | null;
  job_title?: string | null;
  status_upt?: string | null;
  status_dapodik?: string | null;
  employee_category?: string | null;
  rank_grade?: string | null;
  tmt_entry?: string | null;
  marital_status?: string | null;
  children_count?: number;
  phone?: string | null;
  email?: string | null;
  is_certified?: boolean;
  is_active?: boolean;
}

export interface HrmEducationRecord {
  id: string;
  employee_profile_id: string;
  level: string;
  institution_name: string;
  entry_year?: number | null;
  graduation_year?: number | null;
  front_title?: string | null;
  back_title?: string | null;
  document_url?: string | null;
  employee_profile?: HrmEmployeeSummary | null;
}

export interface HrmCareerRecord {
  id: string;
  employee_profile_id: string;
  tier_order: number;
  tier_name: string;
  sk_number?: string | null;
  sk_date?: string | null;
  issuing_institution?: string | null;
  approving_official?: string | null;
  is_active_tier?: boolean;
  document_url?: string | null;
  employee_profile?: HrmEmployeeSummary | null;
}

export interface HrmCertificationRecord {
  id: string;
  employee_profile_id: string;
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
  employee_profile?: HrmEmployeeSummary | null;
}

export interface HrmContractRecord {
  id: string;
  employee_profile_id: string;
  record_type: 'kontrak' | 'sk_pengangkatan';
  number: string;
  title: string;
  start_date: string;
  end_date?: string | null;
  issuer?: string | null;
  status: 'aktif' | 'diperpanjang' | 'berakhir' | 'nonaktif';
  notes?: string | null;
  employee?: HrmEmployeeSummary | null;
}

export interface HrmAssignmentRecord {
  id: string;
  employee_profile_id: string;
  academic_year_label?: string | null;
  role_or_subject: string;
  weekly_hours: number;
  equivalence_hours: number;
  employee_total_jp?: number;
  jtm_status?: 'memenuhi' | 'kurang_jp' | 'kelebihan_jp';
  status: 'aktif' | 'selesai';
  notes?: string | null;
  employee?: HrmEmployeeSummary | null;
}

export interface HrmPerformanceReviewRecord {
  id: string;
  employee_profile_id: string;
  period_label: string;
  score: number | string;
  predicate: string;
  reviewer_name?: string | null;
  reviewed_at?: string | null;
  notes?: string | null;
  employee?: HrmEmployeeSummary | null;
}

export interface HrmPayrollRecord {
  id: string;
  employee_profile_id: string;
  period_month: string;
  base_salary: number | string;
  allowances: number | string;
  deductions: number | string;
  net_salary: number | string;
  status: 'draft' | 'disetujui' | 'dibayar';
  notes?: string | null;
  employee?: HrmEmployeeSummary | null;
}

export interface HrmOffboardingRecord {
  id: string;
  employee_profile_id: string;
  offboarding_type: 'pensiun' | 'mutasi' | 'berhenti';
  effective_date: string;
  sk_number?: string | null;
  reason?: string | null;
  status: 'diproses' | 'selesai';
  employee?: HrmEmployeeSummary | null;
}

export interface HrmFamilyMember {
  id: string;
  employee_profile_id: string;
  full_name: string;
  relationship: 'pasangan' | 'anak' | 'orang_tua' | 'wali';
  child_order?: number | null;
  gender?: 'L' | 'P' | null;
  birth_place?: string | null;
  birth_date?: string | null;
  education_level?: string | null;
  occupation?: string | null;
}

export interface HrmFamilyProfile {
  id: string;
  full_name: string;
  nip?: string | null;
  job_title?: string | null;
  marital_status?: string | null;
  children_count?: number;
  spouse_name?: string | null;
  spouse_occupation?: string | null;
  spouse_phone?: string | null;
  family_members?: HrmFamilyMember[];
}

export interface HrmEquivalencePreset {
  code: string;
  label: string;
  hours: number;
}

export interface HrmSummaryStats {
  total_employees: number;
  active_employees: number;
  inactive_employees: number;
  certified_employees: number;
  expiring_contracts_count: number;
  jtm_compliant_teachers: number;
  jtm_non_compliant_teachers: number;
  min_jtm_hours: number;
  max_jtm_hours: number;
  latest_payroll_period?: string | null;
  total_monthly_payroll: number;
  pending_offboardings: number;
  equivalence_presets: HrmEquivalencePreset[];
}

export interface HrmWorkloadRecapItem {
  employee_profile_id: string;
  employee?: HrmEmployeeSummary | null;
  assignments_count: number;
  total_weekly_hours: number;
  total_equivalence_hours: number;
  total_jp: number;
  is_jtm_compliant: boolean;
  jtm_status: 'memenuhi' | 'kurang_jp' | 'kelebihan_jp';
}

export interface HrmWorkloadRecapResponse {
  min_jtm_hours: number;
  max_jtm_hours: number;
  equivalence_presets: HrmEquivalencePreset[];
  items: HrmWorkloadRecapItem[];
}

export type HrmRowUnion =
  | HrmEmployeeSummary
  | HrmFamilyProfile
  | HrmEducationRecord
  | HrmCareerRecord
  | HrmCertificationRecord
  | HrmContractRecord
  | HrmAssignmentRecord
  | HrmPerformanceReviewRecord
  | HrmPayrollRecord
  | HrmOffboardingRecord;

export const hrmApi = {
  async getSummary(): Promise<HrmSummaryStats> {
    const res = await apiClient.get<ApiResponse<HrmSummaryStats>>('/hrm/summary');
    return res.data.data;
  },

  async getWorkloadRecap(academicYear?: string): Promise<HrmWorkloadRecapResponse> {
    const res = await apiClient.get<ApiResponse<HrmWorkloadRecapResponse>>('/hrm/workload-recap', {
      params: academicYear ? { academic_year_label: academicYear } : undefined,
    });
    return res.data.data;
  },

  async listEmployeesLookup(search?: string): Promise<HrmEmployeeSummary[]> {
    const res = await apiClient.get<ApiResponse<HrmEmployeeSummary[]>>('/hrm/employees-lookup', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async updateEmployeeStatus(
    id: string,
    payload: {
      job_title?: string;
      employee_category?: 'guru_kepsek' | 'ktu' | 'tendik' | 'guru';
      status_upt?: string;
      status_dapodik?: string;
      rank_grade?: string;
      tmt_entry?: string;
      is_certified?: boolean;
      is_active?: boolean;
    }
  ): Promise<HrmEmployeeSummary> {
    const res = await apiClient.patch<ApiResponse<HrmEmployeeSummary>>(`/hrm/employees/${id}/status`, payload);
    return res.data.data;
  },

  async listEducations(search?: string): Promise<HrmEducationRecord[]> {
    const res = await apiClient.get<ApiResponse<HrmEducationRecord[]>>('/hrm/educations', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createEducation(payload: {
    employee_profile_id: string;
    level: string;
    institution_name: string;
    entry_year?: number;
    graduation_year?: number;
    front_title?: string;
    back_title?: string;
  }): Promise<HrmEducationRecord> {
    const res = await apiClient.post<ApiResponse<HrmEducationRecord>>('/hrm/educations', payload);
    return res.data.data;
  },

  async updateEducation(
    id: string,
    payload: Partial<Omit<HrmEducationRecord, 'id' | 'employee_profile_id' | 'employee_profile'>>
  ): Promise<HrmEducationRecord> {
    const res = await apiClient.patch<ApiResponse<HrmEducationRecord>>(`/hrm/educations/${id}`, payload);
    return res.data.data;
  },

  async deleteEducation(id: string): Promise<void> {
    await apiClient.delete(`/hrm/educations/${id}`);
  },

  async listCareers(search?: string): Promise<HrmCareerRecord[]> {
    const res = await apiClient.get<ApiResponse<HrmCareerRecord[]>>('/hrm/careers', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createCareer(payload: {
    employee_profile_id: string;
    tier_order?: number;
    tier_name: string;
    sk_number?: string;
    sk_date?: string;
    issuing_institution?: string;
    approving_official?: string;
    is_active_tier?: boolean;
  }): Promise<HrmCareerRecord> {
    const res = await apiClient.post<ApiResponse<HrmCareerRecord>>('/hrm/careers', payload);
    return res.data.data;
  },

  async updateCareer(
    id: string,
    payload: Partial<Omit<HrmCareerRecord, 'id' | 'employee_profile_id' | 'employee_profile'>>
  ): Promise<HrmCareerRecord> {
    const res = await apiClient.patch<ApiResponse<HrmCareerRecord>>(`/hrm/careers/${id}`, payload);
    return res.data.data;
  },

  async deleteCareer(id: string): Promise<void> {
    await apiClient.delete(`/hrm/careers/${id}`);
  },

  async listCertifications(search?: string): Promise<HrmCertificationRecord[]> {
    const res = await apiClient.get<ApiResponse<HrmCertificationRecord[]>>('/hrm/certifications', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createCertification(payload: {
    employee_profile_id: string;
    certification_type: string;
    study_field?: string;
    certificate_number?: string;
    nrg?: string;
    participant_number?: string;
    issuing_institution?: string;
    valid_from?: string;
    valid_until?: string;
    qualification?: string;
  }): Promise<HrmCertificationRecord> {
    const res = await apiClient.post<ApiResponse<HrmCertificationRecord>>('/hrm/certifications', payload);
    return res.data.data;
  },

  async updateCertification(
    id: string,
    payload: Partial<Omit<HrmCertificationRecord, 'id' | 'employee_profile_id' | 'employee_profile'>>
  ): Promise<HrmCertificationRecord> {
    const res = await apiClient.patch<ApiResponse<HrmCertificationRecord>>(`/hrm/certifications/${id}`, payload);
    return res.data.data;
  },

  async deleteCertification(id: string): Promise<void> {
    await apiClient.delete(`/hrm/certifications/${id}`);
  },

  async listContracts(recordType?: string, search?: string): Promise<HrmContractRecord[]> {
    const params: Record<string, string> = {};
    if (recordType) params.record_type = recordType;
    if (search) params.search = search;
    const res = await apiClient.get<{ data: HrmContractRecord[] }>('/hrm/contracts', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createContract(payload: {
    employee_profile_id: string;
    record_type: 'kontrak' | 'sk_pengangkatan';
    number: string;
    title: string;
    start_date: string;
    end_date?: string;
    issuer?: string;
    status?: 'aktif' | 'diperpanjang' | 'berakhir' | 'nonaktif';
    notes?: string;
  }): Promise<HrmContractRecord> {
    const res = await apiClient.post<ApiResponse<HrmContractRecord>>('/hrm/contracts', payload);
    return res.data.data;
  },

  async updateContract(
    id: string,
    payload: Partial<Omit<HrmContractRecord, 'id' | 'employee_profile_id' | 'employee'>>
  ): Promise<HrmContractRecord> {
    const res = await apiClient.patch<ApiResponse<HrmContractRecord>>(`/hrm/contracts/${id}`, payload);
    return res.data.data;
  },

  async deleteContract(id: string): Promise<void> {
    await apiClient.delete(`/hrm/contracts/${id}`);
  },

  async listAssignments(search?: string): Promise<HrmAssignmentRecord[]> {
    const res = await apiClient.get<{ data: HrmAssignmentRecord[] }>('/hrm/assignments', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createAssignment(payload: {
    employee_profile_id: string;
    academic_year_label?: string;
    role_or_subject: string;
    weekly_hours?: number;
    equivalence_hours?: number;
    status?: 'aktif' | 'selesai';
    notes?: string;
  }): Promise<HrmAssignmentRecord> {
    const res = await apiClient.post<ApiResponse<HrmAssignmentRecord>>('/hrm/assignments', payload);
    return res.data.data;
  },

  async updateAssignment(
    id: string,
    payload: Partial<Omit<HrmAssignmentRecord, 'id' | 'employee_profile_id' | 'employee'>>
  ): Promise<HrmAssignmentRecord> {
    const res = await apiClient.patch<ApiResponse<HrmAssignmentRecord>>(`/hrm/assignments/${id}`, payload);
    return res.data.data;
  },

  async deleteAssignment(id: string): Promise<void> {
    await apiClient.delete(`/hrm/assignments/${id}`);
  },

  async listPerformanceReviews(search?: string): Promise<HrmPerformanceReviewRecord[]> {
    const res = await apiClient.get<{ data: HrmPerformanceReviewRecord[] }>('/hrm/performance-reviews', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createPerformanceReview(payload: {
    employee_profile_id: string;
    period_label: string;
    score: number;
    predicate?: string;
    reviewer_name?: string;
    reviewed_at?: string;
    notes?: string;
  }): Promise<HrmPerformanceReviewRecord> {
    const res = await apiClient.post<ApiResponse<HrmPerformanceReviewRecord>>('/hrm/performance-reviews', payload);
    return res.data.data;
  },

  async updatePerformanceReview(
    id: string,
    payload: Partial<Omit<HrmPerformanceReviewRecord, 'id' | 'employee_profile_id' | 'employee'>>
  ): Promise<HrmPerformanceReviewRecord> {
    const res = await apiClient.patch<ApiResponse<HrmPerformanceReviewRecord>>(`/hrm/performance-reviews/${id}`, payload);
    return res.data.data;
  },

  async deletePerformanceReview(id: string): Promise<void> {
    await apiClient.delete(`/hrm/performance-reviews/${id}`);
  },

  async listPayrolls(search?: string, periodMonth?: string): Promise<HrmPayrollRecord[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (periodMonth) params.period_month = periodMonth;
    const res = await apiClient.get<{ data: HrmPayrollRecord[] }>('/hrm/payrolls', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createPayroll(payload: {
    employee_profile_id: string;
    period_month: string;
    base_salary: number;
    allowances?: number;
    deductions?: number;
    status?: 'draft' | 'disetujui' | 'dibayar';
    notes?: string;
  }): Promise<HrmPayrollRecord> {
    const res = await apiClient.post<ApiResponse<HrmPayrollRecord>>('/hrm/payrolls', payload);
    return res.data.data;
  },

  async updatePayroll(
    id: string,
    payload: Partial<Omit<HrmPayrollRecord, 'id' | 'employee_profile_id' | 'employee' | 'net_salary'>>
  ): Promise<HrmPayrollRecord> {
    const res = await apiClient.patch<ApiResponse<HrmPayrollRecord>>(`/hrm/payrolls/${id}`, payload);
    return res.data.data;
  },

  async deletePayroll(id: string): Promise<void> {
    await apiClient.delete(`/hrm/payrolls/${id}`);
  },

  async downloadPayrollPdf(id: string): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/hrm/payrolls/${id}/pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async listOffboardings(search?: string): Promise<HrmOffboardingRecord[]> {
    const res = await apiClient.get<{ data: HrmOffboardingRecord[] }>('/hrm/offboardings', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createOffboarding(payload: {
    employee_profile_id: string;
    offboarding_type: 'pensiun' | 'mutasi' | 'berhenti';
    effective_date: string;
    sk_number?: string;
    reason?: string;
    status?: 'diproses' | 'selesai';
  }): Promise<HrmOffboardingRecord> {
    const res = await apiClient.post<ApiResponse<HrmOffboardingRecord>>('/hrm/offboardings', payload);
    return res.data.data;
  },

  async updateOffboarding(
    id: string,
    payload: Partial<Omit<HrmOffboardingRecord, 'id' | 'employee_profile_id' | 'employee'>>
  ): Promise<HrmOffboardingRecord> {
    const res = await apiClient.patch<ApiResponse<HrmOffboardingRecord>>(`/hrm/offboardings/${id}`, payload);
    return res.data.data;
  },

  async deleteOffboarding(id: string): Promise<void> {
    await apiClient.delete(`/hrm/offboardings/${id}`);
  },

  async listFamilies(search?: string): Promise<HrmFamilyProfile[]> {
    const res = await apiClient.get<ApiResponse<HrmFamilyProfile[]>>('/hrm/families', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createFamilyMember(payload: {
    employee_profile_id: string;
    full_name: string;
    relationship: 'pasangan' | 'anak' | 'orang_tua' | 'wali';
    child_order?: number;
    gender?: 'L' | 'P';
    birth_place?: string;
    birth_date?: string;
    education_level?: string;
    occupation?: string;
    marital_status?: string;
  }): Promise<HrmFamilyMember> {
    const res = await apiClient.post<ApiResponse<HrmFamilyMember>>('/hrm/families', payload);
    return res.data.data;
  },

  async updateFamilyMember(
    id: string,
    payload: Partial<Omit<HrmFamilyMember, 'id' | 'employee_profile_id'>> & { marital_status?: string }
  ): Promise<HrmFamilyMember> {
    const res = await apiClient.patch<ApiResponse<HrmFamilyMember>>(`/hrm/families/${id}`, payload);
    return res.data.data;
  },

  async deleteFamilyMember(id: string): Promise<void> {
    await apiClient.delete(`/hrm/families/${id}`);
  },
};
