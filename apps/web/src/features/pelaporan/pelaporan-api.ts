import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface PelaporanMetric {
  label: string;
  value: number;
}

export interface PelaporanSummary {
  section: string;
  period?: {
    date_from?: string | null;
    date_to?: string | null;
  };
  metrics: PelaporanMetric[];
  columns?: string[];
  rows?: string[][];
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
  pdf_url?: string;
  csv_content: string;
  metrics: PelaporanMetric[];
  columns?: string[];
  rows?: string[][];
}

export type PelaporanReportType =
  | 'kesiswaan-akademik'
  | 'keuangan-kepegawaian'
  | 'sarpras-statistik'
  | 'evaluasi-rekap';

export interface PelaporanDateFilter {
  date_from?: string;
  date_to?: string;
}

export interface PelaporanExportQuery {
  report_type?: string;
  format?: string;
  search?: string;
}

function cleanParams(input?: Record<string, string | undefined>): Record<string, string> | undefined {
  if (!input) return undefined;
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'string' && value.trim() !== '') {
      result[key] = value.trim();
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export const pelaporanApi = {
  async getSummary(section: string, filters?: PelaporanDateFilter): Promise<PelaporanSummary> {
    const res = await apiClient.get<ApiResponse<PelaporanSummary>>('/pelaporan/summary', {
      params: cleanParams({
        section,
        date_from: filters?.date_from,
        date_to: filters?.date_to,
      }),
    });
    return res.data.data ?? { section, metrics: [], columns: [], rows: [] };
  },

  async listExports(query?: PelaporanExportQuery): Promise<ReportExportLogItem[]> {
    const res = await apiClient.get<{ data: ReportExportLogItem[] }>('/pelaporan/exports', {
      params: cleanParams({
        report_type: query?.report_type,
        format: query?.format,
        search: query?.search,
      }),
    });
    return res.data.data ?? [];
  },

  async createExport(payload: {
    report_type: PelaporanReportType;
    format?: 'csv' | 'excel' | 'pdf';
    date_from?: string;
    date_to?: string;
  }): Promise<ReportExportResponse> {
    const res = await apiClient.post<ApiResponse<ReportExportResponse>>('/pelaporan/exports', payload);
    return res.data.data;
  },

  async downloadExportPdf(id: string, filters?: PelaporanDateFilter): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/pelaporan/exports/${id}/pdf`, {
      params: cleanParams({
        date_from: filters?.date_from,
        date_to: filters?.date_to,
      }),
      responseType: 'blob',
    });
    return res.data;
  },

  async deleteExport(id: string): Promise<void> {
    await apiClient.delete(`/pelaporan/exports/${id}`);
  },
};
