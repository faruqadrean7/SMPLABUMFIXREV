import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';
import {
  ExecutiveDashboardData,
  ReportType,
  ReportFilterParams,
  ReportResponse,
  ExecutiveFilterOptions,
  ExecutiveTrends,
  ApprovalQueue,
  AlertCenterData,
  ActivityFeedData,
  DashboardFilterParams,
  DrilldownMetric,
  DrilldownResponse,
} from './types';

export const reportsApi = {
  // =========================================================================
  // 1. DASHBOARD EKSEKUTIF & ROLE (BE-RPT-02 / ADM-DASH-01 / ADM-DASH-02)
  // =========================================================================

  getExecutiveDashboard: async (): Promise<ApiResponse<ExecutiveDashboardData>> => {
    const res = await apiClient.get<ApiResponse<ExecutiveDashboardData>>('/dashboard/executive');
    return res.data;
  },

  getExecutiveOverview: async (params?: { school_id?: string; academic_year_id?: string; semester_id?: string }): Promise<ApiResponse<Pick<ExecutiveDashboardData, 'cbt_live' | 'master_summary' | 'cached_at'>>> => {
    const res = await apiClient.get<ApiResponse<Pick<ExecutiveDashboardData, 'cbt_live' | 'master_summary' | 'cached_at'>>>('/dashboard/executive/overview', { params });
    return res.data;
  },

  getExecutiveAttendance: async (params?: { school_id?: string; academic_year_id?: string; semester_id?: string }): Promise<ApiResponse<ExecutiveDashboardData['attendance_today']>> => {
    const res = await apiClient.get<ApiResponse<ExecutiveDashboardData['attendance_today']>>('/dashboard/executive/attendance', { params });
    return res.data;
  },

  getExecutiveAcademic: async (params?: { school_id?: string; academic_year_id?: string; semester_id?: string }): Promise<ApiResponse<Pick<ExecutiveDashboardData, 'syllabus_completion' | 'teacher_grading_completion' | 'grades_by_grade_level'>>> => {
    const res = await apiClient.get<ApiResponse<Pick<ExecutiveDashboardData, 'syllabus_completion' | 'teacher_grading_completion' | 'grades_by_grade_level'>>>('/dashboard/executive/academic', { params });
    return res.data;
  },

  getExecutiveApprovals: async (params?: DashboardFilterParams & { per_page?: number }): Promise<ApiResponse<ApprovalQueue>> => {
    const res = await apiClient.get<ApiResponse<ApprovalQueue>>('/dashboard/executive/approvals', { params });
    return res.data;
  },

  getExecutiveFilters: async (): Promise<ApiResponse<ExecutiveFilterOptions>> => {
    const res = await apiClient.get<ApiResponse<ExecutiveFilterOptions>>('/dashboard/executive/filters');
    return res.data;
  },

  getExecutiveTrends: async (params?: DashboardFilterParams & { days?: number }): Promise<ApiResponse<ExecutiveTrends>> => {
    const res = await apiClient.get<ApiResponse<ExecutiveTrends>>('/dashboard/executive/trends', { params });
    return res.data;
  },

  reviewApproval: async (id: string, payload: { action: 'approve' | 'reject'; notes?: string }) => {
    const res = await apiClient.post(`/approvals/${id}/review`, payload);
    return res.data;
  },

  getExecutiveAlerts: async (params?: DashboardFilterParams): Promise<ApiResponse<AlertCenterData>> => {
    const res = await apiClient.get<ApiResponse<AlertCenterData>>('/dashboard/executive/alerts', { params });
    return res.data;
  },

  getExecutiveActivity: async (params?: DashboardFilterParams & { page?: number; per_page?: number; action?: string; entity?: string }): Promise<ApiResponse<ActivityFeedData>> => {
    const res = await apiClient.get<ApiResponse<ActivityFeedData>>('/dashboard/executive/activity', { params });
    return res.data;
  },

  getExecutiveDrilldown: async (
    metric: DrilldownMetric,
    params?: DashboardFilterParams & { page?: number; per_page?: number }
  ): Promise<ApiResponse<DrilldownResponse>> => {
    const res = await apiClient.get<ApiResponse<DrilldownResponse>>('/dashboard/executive/drilldown', {
      params: { ...params, metric },
    });
    return res.data;
  },

  getTeacherDashboard: async (): Promise<ApiResponse<Record<string, unknown>>> => {
    const res = await apiClient.get<ApiResponse<Record<string, unknown>>>('/dashboard/teacher');
    return res.data;
  },

  getStudentDashboard: async (): Promise<ApiResponse<Record<string, unknown>>> => {
    const res = await apiClient.get<ApiResponse<Record<string, unknown>>>('/dashboard/student');
    return res.data;
  },

  getGuardianDashboard: async (studentId?: string): Promise<ApiResponse<Record<string, unknown>>> => {
    const url = studentId ? `/dashboard/guardian/${studentId}` : '/dashboard/guardian';
    const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(url);
    return res.data;
  },

  // =========================================================================
  // 2. PUSAT LAPORAN REKAPITULASI (BE-RPT-01 / ADM-RPT-01)
  // =========================================================================

  getReportData: async <T = Record<string, unknown>>(
    type: ReportType,
    params?: ReportFilterParams
  ): Promise<ApiResponse<ReportResponse<T>>> => {
    const res = await apiClient.get<ApiResponse<ReportResponse<T>>>(`/reports/${type}`, {
      params,
    });
    return res.data;
  },

  exportReportCsv: async (
    type: ReportType,
    params?: ReportFilterParams
  ): Promise<Blob> => {
    const res = await apiClient.get(`/reports/${type}/export`, {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    });
    return res.data as Blob;
  },

  /**
   * Helper untuk mengunduh berkas Blob CSV langsung di browser.
   */
  triggerBlobDownload: (blob: Blob, filename: string): void => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.parentNode?.removeChild(link);
    window.URL.revokeObjectURL(url);
  },

  // =========================================================================
  // 3. DEMOGRAFI EKSEKUTIF, LEGER WALI KELAS, ABSEN CETAK & REKAP BULANAN
  // =========================================================================

  getExecutiveDemographics: async (params?: DashboardFilterParams) => {
    const res = await apiClient.get('/dashboard/executive/demographics', { params });
    return res.data.data;
  },

  getHomeroomRoster: async (classId?: string) => {
    const res = await apiClient.get('/dashboard/homeroom-roster', {
      params: classId ? { class_id: classId } : undefined,
    });
    return res.data.data;
  },

  getPrintableAttendance: async (params: { class_id: string; slots?: number }) => {
    const res = await apiClient.get('/reports/attendance/printable', { params });
    return res.data.data;
  },

  openPrintableAttendancePdf: async (params: { class_id: string; slots?: number }): Promise<void> => {
    const res = await apiClient.get<Blob>('/reports/attendance/printable/pdf', {
      params,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => window.URL.revokeObjectURL(url), 15_000);
  },

  getMonthlyAttendanceMatrix: async (params: { class_id: string; month: number; year: number }) => {
    const res = await apiClient.get('/reports/attendance/monthly-matrix', { params });
    return res.data.data;
  },

  exportMonthlyAttendanceMatrix: async (params: {
    class_id: string;
    month: number;
    year: number;
    format: 'csv' | 'pdf';
  }): Promise<Blob> => {
    const res = await apiClient.get<Blob>('/reports/attendance/monthly-matrix/export', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
