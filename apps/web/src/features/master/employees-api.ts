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
