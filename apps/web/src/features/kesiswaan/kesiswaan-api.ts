import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const kesiswaanApi = {
  async listStudentsLookup(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/kesiswaan/students-lookup', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listClassesLookup(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/kesiswaan/classes-lookup');
    return res.data.data ?? [];
  },

  async listClassHistories(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/kesiswaan/class-histories', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async promoteStudent(payload: { student_id: string; target_class_id: string; joined_at?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/promote', payload);
    return res.data.data;
  },

  async graduateStudent(payload: { student_id: string; graduation_year?: number; next_institution?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/graduate', payload);
    return res.data.data;
  },

  async listAlumni(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/kesiswaan/alumni');
    return res.data.data ?? [];
  },

  async listMutations(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/kesiswaan/mutations');
    return res.data.data ?? [];
  },

  async createMutation(payload: {
    student_id: string;
    mutation_type: 'masuk' | 'keluar';
    mutation_date: string;
    origin_or_target_school: string;
    sk_number?: string;
    reason?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/mutations', payload);
    return res.data.data;
  },

  async listScholarships(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/kesiswaan/scholarships');
    return res.data.data ?? [];
  },

  async createScholarship(payload: {
    student_id: string;
    program_name: string;
    provider?: string;
    amount?: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/scholarships', payload);
    return res.data.data;
  },

  async listOrganizations(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/kesiswaan/organizations');
    return res.data.data ?? [];
  },

  async createOrganization(payload: {
    student_id: string;
    organization_name?: string;
    position: string;
    period_label?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/organizations', payload);
    return res.data.data;
  },

  async listFamilies(search?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/kesiswaan/families', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createFamily(payload: {
    student_id: string;
    guardian_name: string;
    relationship: 'ayah' | 'ibu' | 'wali';
    phone?: string;
    whatsapp_number?: string;
    occupation?: string;
    income_range?: string;
    education?: string;
    is_primary?: boolean;
    child_order?: number;
    siblings_count?: number;
    orphan_status?: string;
    living_with?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/kesiswaan/families', payload);
    return res.data.data;
  },

  async deleteFamilyGuardian(studentId: string, guardianId: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/families/${studentId}/guardians/${guardianId}`);
  },
};
