import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface HrmEmployeeSummary {
  id: string;
  full_name: string;
  nip?: string | null;
  nuptk?: string | null;
  job_title?: string | null;
  status_upt?: string | null;
  status_dapodik?: string | null;
  employee_category?: string | null;
  marital_status?: string | null;
  children_count?: number;
  phone?: string | null;
  email?: string | null;
  is_certified?: boolean;
  is_active?: boolean;
}

export const hrmApi = {
  async listEmployeesLookup(search?: string): Promise<HrmEmployeeSummary[]> {
    const res = await apiClient.get<ApiResponse<HrmEmployeeSummary[]>>('/hrm/employees-lookup', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listEducations(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/hrm/educations', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listCareers(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/hrm/careers', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listCertifications(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/hrm/certifications', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listContracts(recordType?: string): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/hrm/contracts', {
      params: recordType ? { record_type: recordType } : undefined,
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
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/contracts', payload);
    return res.data.data;
  },

  async deleteContract(id: string): Promise<void> {
    await apiClient.delete(`/hrm/contracts/${id}`);
  },

  async listAssignments(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/hrm/assignments');
    return res.data.data ?? [];
  },

  async createAssignment(payload: {
    employee_profile_id: string;
    academic_year_label?: string;
    role_or_subject: string;
    weekly_hours?: number;
    equivalence_hours?: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/assignments', payload);
    return res.data.data;
  },

  async deleteAssignment(id: string): Promise<void> {
    await apiClient.delete(`/hrm/assignments/${id}`);
  },

  async listPerformanceReviews(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/hrm/performance-reviews');
    return res.data.data ?? [];
  },

  async createPerformanceReview(payload: {
    employee_profile_id: string;
    period_label: string;
    score: number;
    predicate?: string;
    reviewer_name?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/performance-reviews', payload);
    return res.data.data;
  },

  async listPayrolls(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/hrm/payrolls');
    return res.data.data ?? [];
  },

  async createPayroll(payload: {
    employee_profile_id: string;
    period_month: string;
    base_salary: number;
    allowances?: number;
    deductions?: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/payrolls', payload);
    return res.data.data;
  },

  async listOffboardings(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/hrm/offboardings');
    return res.data.data ?? [];
  },

  async createOffboarding(payload: {
    employee_profile_id: string;
    offboarding_type: 'pensiun' | 'mutasi' | 'berhenti';
    effective_date: string;
    sk_number?: string;
    reason?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/offboardings', payload);
    return res.data.data;
  },

  async listFamilies(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/hrm/families', {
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
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/hrm/families', payload);
    return res.data.data;
  },

  async deleteFamilyMember(id: string): Promise<void> {
    await apiClient.delete(`/hrm/families/${id}`);
  },
};
