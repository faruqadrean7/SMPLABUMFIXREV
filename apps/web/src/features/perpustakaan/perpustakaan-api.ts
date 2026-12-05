import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const perpustakaanApi = {
  async getLiteracyReport(): Promise<Record<string, number>> {
    const res = await apiClient.get<ApiResponse<Record<string, number>>>('/perpustakaan/literacy-report');
    return res.data.data ?? {};
  },

  async listLoanHistory(finesOnly = false): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/perpustakaan/loan-history', {
      params: finesOnly ? { fines_only: 1 } : undefined,
    });
    return res.data.data ?? [];
  },

  async listCategories(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/perpustakaan/categories');
    return res.data.data ?? [];
  },

  async createCategory(payload: { ddc_code: string; name: string; description?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/perpustakaan/categories', payload);
    return res.data.data;
  },

  async listMembers(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/perpustakaan/members');
    return res.data.data ?? [];
  },

  async createMember(payload: { full_name: string; member_type?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/perpustakaan/members', payload);
    return res.data.data;
  },

  async listEbooks(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/perpustakaan/ebooks');
    return res.data.data ?? [];
  },

  async createEbook(payload: { title: string; author?: string; category?: string; file_url?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/perpustakaan/ebooks', payload);
    return res.data.data;
  },
};
