import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export type SarprasCondition = 'baik' | 'rusak_ringan' | 'rusak_berat';
export type SarprasRoomType = 'gedung' | 'ruangan' | 'kelas' | 'laboratorium';
export type SarprasProcurementStatus = 'diajukan' | 'disetujui' | 'dibeli' | 'selesai';

export interface SarprasConditionByCategory {
  category: string;
  total_units: number;
  baik_count: number;
  rusak_ringan_count: number;
  rusak_berat_count: number;
}

export interface SarprasConditionReport {
  assets_total: number;
  assets_good: number;
  assets_minor_damaged?: number;
  assets_heavy_damaged?: number;
  assets_damaged: number;
  rooms_total: number;
  active_loans: number;
  procurements_pending: number;
  by_category?: SarprasConditionByCategory[];
}

export interface SarprasMasterRoom {
  id: string;
  code: string;
  name: string;
  room_type: string;
  capacity?: number;
}

export interface SarprasAssetItem {
  id: string;
  room_id?: string | null;
  room?: { id: string; code: string; name: string } | null;
  asset_code: string;
  name: string;
  category: string;
  brand?: string | null;
  model?: string | null;
  serial_number?: string | null;
  asset_condition: SarprasCondition;
  acquired_at?: string | null;
  notes?: string | null;
}

export interface SarprasRoomItem {
  id: string;
  code: string;
  name: string;
  room_type: SarprasRoomType;
  building_name?: string | null;
  capacity: number;
  condition: SarprasCondition;
  pic_name?: string | null;
}

export interface SarprasAssetLoan {
  id: string;
  loan_no: string;
  asset_name: string;
  borrower_name: string;
  quantity: number;
  loan_date: string;
  return_date?: string | null;
  status: 'dipinjam' | 'dikembalikan';
}

export interface SarprasAssetMovement {
  id: string;
  asset_code?: string | null;
  asset_name: string;
  from_location: string;
  to_location: string;
  moved_date: string;
  pic_name?: string | null;
}

export interface SarprasProcurement {
  id: string;
  request_no: string;
  item_name: string;
  category: string;
  quantity: number;
  estimated_cost: number | string;
  status: SarprasProcurementStatus;
}

export interface SarprasDisposal {
  id: string;
  asset_code?: string | null;
  asset_name: string;
  action_type: 'penyusutan' | 'penghapusan';
  acquisition_value: number | string;
  book_value: number | string;
  effective_date: string;
  reason?: string | null;
  status: string;
}

export const sarprasApi = {
  async getConditionReport(): Promise<SarprasConditionReport> {
    const res = await apiClient.get<ApiResponse<SarprasConditionReport>>('/sarpras/condition-report');
    return (
      res.data.data ?? {
        assets_total: 0,
        assets_good: 0,
        assets_damaged: 0,
        rooms_total: 0,
        active_loans: 0,
        procurements_pending: 0,
        by_category: [],
      }
    );
  },

  async listMasterRooms(): Promise<SarprasMasterRoom[]> {
    const res = await apiClient.get<ApiResponse<SarprasMasterRoom[]>>('/sarpras/master-rooms');
    return res.data.data ?? [];
  },

  async listAssets(
    categoryOrParams?:
      | string
      | { category?: string; search?: string; condition?: string }
  ): Promise<SarprasAssetItem[]> {
    const params =
      typeof categoryOrParams === 'string'
        ? { category: categoryOrParams }
        : categoryOrParams;
    const res = await apiClient.get<ApiResponse<SarprasAssetItem[]>>('/sarpras/assets', { params });
    return res.data.data ?? [];
  },

  async createAsset(payload: {
    room_id?: string | null;
    asset_code?: string;
    name: string;
    category: string;
    brand?: string;
    model?: string;
    serial_number?: string;
    asset_condition?: SarprasCondition;
    acquired_at?: string;
    notes?: string;
  }): Promise<SarprasAssetItem> {
    const res = await apiClient.post<ApiResponse<SarprasAssetItem>>('/sarpras/assets', payload);
    return res.data.data;
  },

  async updateAsset(
    id: string,
    payload: {
      room_id?: string | null;
      asset_code?: string;
      name?: string;
      category?: string;
      brand?: string | null;
      model?: string | null;
      asset_condition?: SarprasCondition;
      notes?: string | null;
    }
  ): Promise<SarprasAssetItem> {
    const res = await apiClient.patch<ApiResponse<SarprasAssetItem>>(`/sarpras/assets/${id}`, payload);
    return res.data.data;
  },

  async deleteAsset(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/assets/${id}`);
  },

  async listRooms(
    roomTypeOrParams?:
      | string
      | { room_type?: string; search?: string; condition?: string }
  ): Promise<SarprasRoomItem[]> {
    const params =
      typeof roomTypeOrParams === 'string'
        ? { room_type: roomTypeOrParams }
        : roomTypeOrParams;
    const res = await apiClient.get<ApiResponse<SarprasRoomItem[]>>('/sarpras/rooms', { params });
    return res.data.data ?? [];
  },

  async createRoom(payload: {
    code: string;
    name: string;
    room_type: string;
    building_name?: string;
    capacity?: number;
    condition?: SarprasCondition;
    pic_name?: string;
  }): Promise<SarprasRoomItem> {
    const res = await apiClient.post<ApiResponse<SarprasRoomItem>>('/sarpras/rooms', payload);
    return res.data.data;
  },

  async updateRoom(
    id: string,
    payload: {
      code?: string;
      name?: string;
      room_type?: SarprasRoomType;
      building_name?: string | null;
      capacity?: number;
      condition?: SarprasCondition;
      pic_name?: string | null;
    }
  ): Promise<SarprasRoomItem> {
    const res = await apiClient.patch<ApiResponse<SarprasRoomItem>>(`/sarpras/rooms/${id}`, payload);
    return res.data.data;
  },

  async deleteRoom(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/rooms/${id}`);
  },

  async listLoans(params?: { search?: string; status?: string }): Promise<SarprasAssetLoan[]> {
    const res = await apiClient.get<{ data: SarprasAssetLoan[] }>('/sarpras/loans', { params });
    return res.data.data ?? [];
  },

  async createLoan(payload: {
    asset_name: string;
    borrower_name: string;
    quantity?: number;
    loan_date: string;
  }): Promise<SarprasAssetLoan> {
    const res = await apiClient.post<ApiResponse<SarprasAssetLoan>>('/sarpras/loans', payload);
    return res.data.data;
  },

  async returnLoan(id: string): Promise<SarprasAssetLoan> {
    const res = await apiClient.patch<ApiResponse<SarprasAssetLoan>>(`/sarpras/loans/${id}/return`);
    return res.data.data;
  },

  async deleteLoan(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/loans/${id}`);
  },

  async listMovements(params?: { search?: string }): Promise<SarprasAssetMovement[]> {
    const res = await apiClient.get<{ data: SarprasAssetMovement[] }>('/sarpras/movements', { params });
    return res.data.data ?? [];
  },

  async createMovement(payload: {
    asset_code?: string;
    asset_name: string;
    from_location: string;
    to_location: string;
    to_room_id?: string;
    moved_date: string;
    pic_name?: string;
  }): Promise<SarprasAssetMovement> {
    const res = await apiClient.post<ApiResponse<SarprasAssetMovement>>('/sarpras/movements', payload);
    return res.data.data;
  },

  async deleteMovement(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/movements/${id}`);
  },

  async listProcurements(params?: {
    search?: string;
    status?: string;
  }): Promise<SarprasProcurement[]> {
    const res = await apiClient.get<{ data: SarprasProcurement[] }>('/sarpras/procurements', { params });
    return res.data.data ?? [];
  },

  async createProcurement(payload: {
    item_name: string;
    category?: string;
    quantity?: number;
    estimated_cost?: number;
  }): Promise<SarprasProcurement> {
    const res = await apiClient.post<ApiResponse<SarprasProcurement>>('/sarpras/procurements', payload);
    return res.data.data;
  },

  async updateProcurement(
    id: string,
    payload: {
      item_name?: string;
      category?: string;
      quantity?: number;
      estimated_cost?: number;
      status?: SarprasProcurementStatus;
    }
  ): Promise<SarprasProcurement> {
    const res = await apiClient.patch<ApiResponse<SarprasProcurement>>(`/sarpras/procurements/${id}`, payload);
    return res.data.data;
  },

  async deleteProcurement(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/procurements/${id}`);
  },

  async listDisposals(params?: {
    search?: string;
    action_type?: string;
  }): Promise<SarprasDisposal[]> {
    const res = await apiClient.get<{ data: SarprasDisposal[] }>('/sarpras/disposals', { params });
    return res.data.data ?? [];
  },

  async createDisposal(payload: {
    asset_code?: string;
    asset_name: string;
    action_type: 'penyusutan' | 'penghapusan';
    effective_date: string;
    acquisition_value?: number;
    book_value?: number;
    reason?: string;
  }): Promise<SarprasDisposal> {
    const res = await apiClient.post<ApiResponse<SarprasDisposal>>('/sarpras/disposals', payload);
    return res.data.data;
  },

  async deleteDisposal(id: string): Promise<void> {
    await apiClient.delete(`/sarpras/disposals/${id}`);
  },
};
