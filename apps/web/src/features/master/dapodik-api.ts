import { apiClient } from '@/lib/api/api-client';
import { ApiResponse, PaginatedResponse } from '@/types/api';
import {
  DapodikCompareResponse,
  DapodikImportBatch,
  DapodikReconciliationRecord,
  StudentItem,
} from '@/types/master';

export const dapodikApi = {
  async listImports(page = 1): Promise<PaginatedResponse<DapodikImportBatch>> {
    const res = await apiClient.get<PaginatedResponse<DapodikImportBatch>>('/dapodik/imports', {
      params: { page, limit: 15 },
    });
    return res.data;
  },

  async importFile(file: File, academicYearId?: string): Promise<DapodikImportBatch> {
    const formData = new FormData();
    formData.append('file', file);
    if (academicYearId) {
      formData.append('academic_year_id', academicYearId);
    }
    const res = await apiClient.post<ApiResponse<DapodikImportBatch>>('/dapodik/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async getReconciliation(
    importId: string,
    params?: { status?: 'matched' | 'diff' | 'unmatched' | ''; q?: string; page?: number; limit?: number }
  ): Promise<{
    import: DapodikImportBatch;
    records: DapodikReconciliationRecord[];
    pagination: { current_page: number; per_page: number; total: number; last_page: number };
    portal_only_students: Array<{
      id: string;
      nis: string;
      nisn: string;
      full_name: string;
      class_name?: string | null;
    }>;
  }> {
    const res = await apiClient.get(`/dapodik/imports/${importId}/reconciliation`, { params });
    return res.data.data;
  },

  async compareStudent(studentId: string, importId?: string): Promise<DapodikCompareResponse> {
    const res = await apiClient.get<ApiResponse<DapodikCompareResponse>>(`/dapodik/compare/${studentId}`, {
      params: importId ? { import_id: importId } : undefined,
    });
    return res.data.data;
  },

  async syncStudent(
    studentId: string,
    payload: { fields: string[]; reason: string; import_id?: string }
  ): Promise<StudentItem> {
    const res = await apiClient.post<ApiResponse<StudentItem>>(`/dapodik/sync/${studentId}`, payload);
    return res.data.data;
  },

  async syncBulk(payload: { import_id: string; fields: string[]; reason: string }): Promise<{
    import_id: string;
    updated_students: number;
    fields: string[];
  }> {
    const res = await apiClient.post('/dapodik/sync-bulk', payload);
    return res.data.data;
  },
};
