import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface PelaporanMetric {
  label: string;
  value: number;
}

export interface PelaporanSummary {
  section: string;
  metrics: PelaporanMetric[];
}

export interface ReportExportLogItem {
  id: string;
  report_type: string;
  format: 'csv' | 'excel' | 'pdf';
  row_count: number;
  created_at?: string;
  exporter?: { id: string; username: string } | null;
}

export interface ReportExportResponse {
  export_log: ReportExportLogItem;
  filename: string;
  csv_content: string;
  metrics: PelaporanMetric[];
}

export const pelaporanApi = {
  async getSummary(section: string): Promise<PelaporanSummary> {
    const res = await apiClient.get<ApiResponse<PelaporanSummary>>('/pelaporan/summary', {
      params: { section },
    });
    return res.data.data ?? { section, metrics: [] };
  },

  async listExports(): Promise<ReportExportLogItem[]> {
    const res = await apiClient.get<{ data: ReportExportLogItem[] }>('/pelaporan/exports');
    return res.data.data ?? [];
  },

  async createExport(payload: {
    report_type: 'kesiswaan-akademik' | 'keuangan-kepegawaian' | 'sarpras-statistik' | 'evaluasi-rekap';
    format?: 'csv' | 'excel' | 'pdf';
  }): Promise<ReportExportResponse> {
    const res = await apiClient.post<ApiResponse<ReportExportResponse>>('/pelaporan/exports', payload);
    return res.data.data;
  },
};
