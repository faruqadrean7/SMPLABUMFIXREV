import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface AbsensiRecapMonthlyUnit {
  period: string;
  unit_name: string;
  unit_type: 'kelas' | 'pegawai';
  hadir_count: number;
  terlambat_count: number;
  sakit_count: number;
  izin_count: number;
  alpha_count: number;
  total_records: number;
  hadir_percentage: number;
}

export interface AbsensiRecapSummary {
  month?: string;
  kbm_attendance_records: number;
  staff_attendance_records: number;
  qr_active_sessions_count?: number;
  scan_logs_total: number;
  late_logs_total: number;
  event_logs_total: number;
  parent_notifications_sent: number;
  monthly_classes?: AbsensiRecapMonthlyUnit[];
}

export interface AbsensiStudentLookup {
  id: string;
  full_name: string;
  nis?: string | null;
  class_name?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  has_guardian_account?: boolean;
}

export interface AttendanceQrSession {
  id: string;
  school_id?: string | null;
  session_code: string;
  title: string;
  target_role: 'siswa' | 'guru_staf' | 'semua';
  valid_date: string;
  expires_at?: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface AttendanceScanLog {
  id: string;
  qr_session_id?: string | null;
  source: 'qr_code' | 'fingerprint';
  person_name: string;
  person_identifier?: string | null;
  role_label?: string | null;
  scanned_at: string;
  late_minutes: number;
  status: 'hadir' | 'terlambat';
}

export interface AttendanceEventLog {
  id: string;
  event_name: string;
  event_date: string;
  total_participants: number;
  present_count: number;
  absent_count: number;
  notes?: string | null;
}

export interface AttendanceParentNotification {
  id: string;
  student_id?: string | null;
  student_name: string;
  guardian_phone?: string | null;
  attendance_status: 'alpha' | 'terlambat' | 'izin' | 'sakit';
  channel: 'whatsapp' | 'push';
  message: string;
  sent_at: string;
  status: 'terkirim' | 'gagal';
  whatsapp_url?: string | null;
  wa_status?: string | null;
}

export const absensiApi = {
  async getRecap(month?: string): Promise<AbsensiRecapSummary> {
    const res = await apiClient.get<ApiResponse<AbsensiRecapSummary>>('/absensi/recap', {
      params: month ? { month } : undefined,
    });
    return (
      res.data.data ?? {
        kbm_attendance_records: 0,
        staff_attendance_records: 0,
        scan_logs_total: 0,
        late_logs_total: 0,
        event_logs_total: 0,
        parent_notifications_sent: 0,
        monthly_classes: [],
      }
    );
  },

  async listStudents(search?: string): Promise<AbsensiStudentLookup[]> {
    const res = await apiClient.get<ApiResponse<AbsensiStudentLookup[]>>('/absensi/students', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listQrSessions(params?: {
    search?: string;
    valid_date?: string;
    active_only?: boolean;
  }): Promise<AttendanceQrSession[]> {
    const res = await apiClient.get<ApiResponse<AttendanceQrSession[]>>('/absensi/qr-sessions', { params });
    return res.data.data ?? [];
  },

  async createQrSession(payload: {
    title: string;
    target_role?: 'siswa' | 'guru_staf' | 'semua';
    valid_date?: string;
    expires_at?: string;
  }): Promise<AttendanceQrSession> {
    const res = await apiClient.post<ApiResponse<AttendanceQrSession>>('/absensi/qr-sessions', payload);
    return res.data.data;
  },

  async updateQrSession(
    id: string,
    payload: {
      title?: string;
      target_role?: 'siswa' | 'guru_staf' | 'semua';
      valid_date?: string;
      is_active?: boolean;
    }
  ): Promise<AttendanceQrSession> {
    const res = await apiClient.patch<ApiResponse<AttendanceQrSession>>(`/absensi/qr-sessions/${id}`, payload);
    return res.data.data;
  },

  async deleteQrSession(id: string): Promise<void> {
    await apiClient.delete(`/absensi/qr-sessions/${id}`);
  },

  async checkInQr(payload: {
    qr_session_id?: string;
    session_code?: string;
    student_id?: string;
    person_name?: string;
    person_identifier?: string;
    role_label?: string;
    late_minutes?: number;
  }): Promise<AttendanceScanLog> {
    const res = await apiClient.post<ApiResponse<AttendanceScanLog>>('/absensi/qr-check-in', payload);
    return res.data.data;
  },

  async listScanLogs(params?: {
    source?: string;
    late_only?: boolean;
    search?: string;
    date?: string;
  }): Promise<AttendanceScanLog[]> {
    const res = await apiClient.get<{ data: AttendanceScanLog[] }>('/absensi/scan-logs', { params });
    return res.data.data ?? [];
  },

  async recordScan(payload: {
    qr_session_id?: string;
    student_id?: string;
    source: 'qr_code' | 'fingerprint';
    person_name?: string;
    person_identifier?: string;
    role_label?: string;
    scanned_at?: string;
    late_minutes?: number;
  }): Promise<AttendanceScanLog> {
    const res = await apiClient.post<ApiResponse<AttendanceScanLog>>('/absensi/scan-logs', payload);
    return res.data.data;
  },

  async updateScanLog(
    id: string,
    payload: {
      person_name?: string;
      person_identifier?: string | null;
      role_label?: string;
      scanned_at?: string;
      late_minutes?: number;
    }
  ): Promise<AttendanceScanLog> {
    const res = await apiClient.patch<ApiResponse<AttendanceScanLog>>(`/absensi/scan-logs/${id}`, payload);
    return res.data.data;
  },

  async deleteScanLog(id: string): Promise<void> {
    await apiClient.delete(`/absensi/scan-logs/${id}`);
  },

  async listEventLogs(params?: { search?: string; date?: string }): Promise<AttendanceEventLog[]> {
    const res = await apiClient.get<{ data: AttendanceEventLog[] }>('/absensi/event-logs', { params });
    return res.data.data ?? [];
  },

  async createEventLog(payload: {
    event_name: string;
    event_date: string;
    total_participants: number;
    present_count: number;
    notes?: string;
  }): Promise<AttendanceEventLog> {
    const res = await apiClient.post<ApiResponse<AttendanceEventLog>>('/absensi/event-logs', payload);
    return res.data.data;
  },

  async updateEventLog(
    id: string,
    payload: {
      event_name?: string;
      event_date?: string;
      total_participants?: number;
      present_count?: number;
      notes?: string | null;
    }
  ): Promise<AttendanceEventLog> {
    const res = await apiClient.patch<ApiResponse<AttendanceEventLog>>(`/absensi/event-logs/${id}`, payload);
    return res.data.data;
  },

  async deleteEventLog(id: string): Promise<void> {
    await apiClient.delete(`/absensi/event-logs/${id}`);
  },

  async listParentNotifications(params?: {
    search?: string;
    attendance_status?: string;
  }): Promise<AttendanceParentNotification[]> {
    const res = await apiClient.get<{ data: AttendanceParentNotification[] }>('/absensi/parent-notifications', {
      params,
    });
    return res.data.data ?? [];
  },

  async sendParentNotification(payload: {
    student_id?: string;
    student_name: string;
    guardian_phone?: string;
    attendance_status: 'alpha' | 'terlambat' | 'izin' | 'sakit';
    channel?: 'whatsapp' | 'push';
    message: string;
  }): Promise<AttendanceParentNotification> {
    const res = await apiClient.post<ApiResponse<AttendanceParentNotification>>('/absensi/parent-notifications', payload);
    return res.data.data;
  },

  async deleteParentNotification(id: string): Promise<void> {
    await apiClient.delete(`/absensi/parent-notifications/${id}`);
  },
};
