import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const sarprasApi = {
  async getConditionReport(): Promise<Record<string, number>> {
    const res = await apiClient.get<ApiResponse<Record<string, number>>>('/sarpras/condition-report');
    return res.data.data ?? {};
  },

  async listAssets(category?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/sarpras/assets', {
      params: category ? { category } : undefined,
    });
    return res.data.data ?? [];
  },

  async listRooms(roomType?: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/sarpras/rooms', {
      params: roomType ? { room_type: roomType } : undefined,
    });
    return res.data.data ?? [];
  },

  async createRoom(payload: { code: string; name: string; room_type: string; building_name?: string; capacity?: number }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sarpras/rooms', payload);
    return res.data.data;
  },

  async listLoans(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/sarpras/loans');
    return res.data.data ?? [];
  },

  async createLoan(payload: { asset_name: string; borrower_name: string; quantity?: number; loan_date: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sarpras/loans', payload);
    return res.data.data;
  },

  async returnLoan(id: string): Promise<any> {
    const res = await apiClient.patch<ApiResponse<any>>(`/sarpras/loans/${id}/return`);
    return res.data.data;
  },

  async listMovements(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/sarpras/movements');
    return res.data.data ?? [];
  },

  async createMovement(payload: { asset_name: string; from_location: string; to_location: string; moved_date: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sarpras/movements', payload);
    return res.data.data;
  },

  async listProcurements(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/sarpras/procurements');
    return res.data.data ?? [];
  },

  async createProcurement(payload: { item_name: string; category?: string; quantity?: number; estimated_cost?: number }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sarpras/procurements', payload);
    return res.data.data;
  },

  async listDisposals(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/sarpras/disposals');
    return res.data.data ?? [];
  },

  async createDisposal(payload: { asset_name: string; action_type: string; effective_date: string; acquisition_value?: number; book_value?: number }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sarpras/disposals', payload);
    return res.data.data;
  },
};
