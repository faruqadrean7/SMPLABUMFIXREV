import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const absensiApi = {
  async getRecap(): Promise<Record<string, number>> {
    const res = await apiClient.get<ApiResponse<Record<string, number>>>('/absensi/recap');
    return res.data.data ?? {};
  },

  async listQrSessions(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/absensi/qr-sessions');
    return res.data.data ?? [];
  },

  async createQrSession(payload: { title: string; target_role?: string; valid_date?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/absensi/qr-sessions', payload);
    return res.data.data;
  },

  async listScanLogs(params?: { source?: string; late_only?: boolean }): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/absensi/scan-logs', { params });
    return res.data.data ?? [];
  },

  async recordScan(payload: {
    source: 'qr_code' | 'fingerprint';
    person_name: string;
    person_identifier?: string;
    role_label?: string;
    late_minutes?: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/absensi/scan-logs', payload);
    return res.data.data;
  },

  async listEventLogs(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/absensi/event-logs');
    return res.data.data ?? [];
  },

  async createEventLog(payload: {
    event_name: string;
    event_date: string;
    total_participants: number;
    present_count: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/absensi/event-logs', payload);
    return res.data.data;
  },

  async listParentNotifications(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/absensi/parent-notifications');
    return res.data.data ?? [];
  },

  async sendParentNotification(payload: {
    student_name: string;
    guardian_phone?: string;
    attendance_status: 'alpha' | 'terlambat' | 'izin' | 'sakit';
    channel?: 'whatsapp' | 'push';
    message: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/absensi/parent-notifications', payload);
    return res.data.data;
  },
};
