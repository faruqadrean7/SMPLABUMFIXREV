import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface BkStudentLookup {
  id: string;
  nis: string;
  full_name: string;
  status: string;
  class_name?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
}

export interface BkSummary {
  cases_total: number;
  cases_active: number;
  cases_by_domain: Record<'Pribadi' | 'Sosial' | 'Belajar' | 'Karir', number>;
  sessions_total: number;
  sessions_individu: number;
  sessions_kelompok: number;
  follow_ups_monitoring: number;
  follow_ups_completed: number;
  parent_contacts_total: number;
  home_visits_total: number;
  open_early_warnings: number;
  pending_counseling_requests: number;
  pending_referrals: number;
}

export interface BkCaseItem {
  id: string;
  student_id: string | null;
  counselor_id: string | null;
  category: 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir' | string;
  status: 'aktif' | 'dipantau' | 'selesai' | string;
  summary_enc?: string | null;
  is_redacted?: boolean;
  created_at?: string;
  student?: {
    id: string;
    nis: string;
    full_name: string;
    active_classes?: Array<{ id: string; name: string }>;
  } | null;
  counselor?: { id: string; username: string } | null;
}

export interface BkSessionItem {
  id: string;
  student_id: string | null;
  session_type: 'individu' | 'kelompok';
  topic: string;
  session_notes_enc?: string | null;
  is_redacted?: boolean;
  session_date: string;
  counselor_name?: string | null;
  status: 'terjadwal' | 'selesai';
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface BkFollowUpItem {
  id: string;
  student_id: string | null;
  evaluation_topic: string;
  progress_summary_enc?: string | null;
  is_redacted?: boolean;
  recommendation?: string | null;
  follow_up_date: string;
  status: 'dipantau' | 'selesai';
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface BkParentContactItem {
  id: string;
  student_id: string | null;
  parent_name: string;
  contact_channel: 'tatap_muka' | 'telepon' | 'whatsapp' | 'home_visit';
  meeting_date: string;
  summary_enc?: string | null;
  is_redacted?: boolean;
  status: 'terjadwal' | 'selesai';
  student?: { id: string; nis: string; full_name: string } | null;
}

export const bkApi = {
  async getSummary(): Promise<BkSummary> {
    const res = await apiClient.get<ApiResponse<BkSummary>>('/bk/summary');
    return (
      res.data.data ?? {
        cases_total: 0,
        cases_active: 0,
        cases_by_domain: { Pribadi: 0, Sosial: 0, Belajar: 0, Karir: 0 },
        sessions_total: 0,
        sessions_individu: 0,
        sessions_kelompok: 0,
        follow_ups_monitoring: 0,
        follow_ups_completed: 0,
        parent_contacts_total: 0,
        home_visits_total: 0,
        open_early_warnings: 0,
        pending_counseling_requests: 0,
        pending_referrals: 0,
      }
    );
  },

  async listStudentsLookup(): Promise<BkStudentLookup[]> {
    const res = await apiClient.get<ApiResponse<BkStudentLookup[]>>('/bk/students-lookup');
    return res.data.data ?? [];
  },

  async listCases(params?: {
    search?: string;
    category?: string;
    status?: string;
  }): Promise<BkCaseItem[]> {
    const res = await apiClient.get<{ data: BkCaseItem[] }>('/bk/cases', { params });
    return res.data.data ?? [];
  },

  async createCase(payload: {
    student_id: string;
    category: 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir';
    status?: 'aktif' | 'dipantau' | 'selesai';
    summary: string;
  }): Promise<BkCaseItem> {
    const res = await apiClient.post<ApiResponse<BkCaseItem>>('/bk/cases', payload);
    return res.data.data;
  },

  async updateCase(
    id: string,
    payload: {
      category?: 'Pribadi' | 'Sosial' | 'Belajar' | 'Karir';
      status?: 'aktif' | 'dipantau' | 'selesai';
      summary?: string;
    }
  ): Promise<BkCaseItem> {
    const res = await apiClient.patch<ApiResponse<BkCaseItem>>(`/bk/cases/${id}`, payload);
    return res.data.data;
  },

  async deleteCase(id: string): Promise<void> {
    await apiClient.delete(`/bk/cases/${id}`);
  },

  async listSessions(params?: {
    search?: string;
    session_type?: string;
    status?: string;
  }): Promise<BkSessionItem[]> {
    const res = await apiClient.get<{ data: BkSessionItem[] }>('/bk/sessions', { params });
    return res.data.data ?? [];
  },

  async createSession(payload: {
    student_id?: string | null;
    session_type: 'individu' | 'kelompok';
    topic: string;
    session_notes?: string;
    session_date: string;
    counselor_name?: string;
    status?: 'terjadwal' | 'selesai';
  }): Promise<BkSessionItem> {
    const res = await apiClient.post<ApiResponse<BkSessionItem>>('/bk/sessions', payload);
    return res.data.data;
  },

  async updateSession(
    id: string,
    payload: {
      session_type?: 'individu' | 'kelompok';
      topic?: string;
      session_notes?: string | null;
      session_date?: string;
      counselor_name?: string | null;
      status?: 'terjadwal' | 'selesai';
    }
  ): Promise<BkSessionItem> {
    const res = await apiClient.patch<ApiResponse<BkSessionItem>>(`/bk/sessions/${id}`, payload);
    return res.data.data;
  },

  async deleteSession(id: string): Promise<void> {
    await apiClient.delete(`/bk/sessions/${id}`);
  },

  async listFollowUps(params?: { search?: string; status?: string }): Promise<BkFollowUpItem[]> {
    const res = await apiClient.get<{ data: BkFollowUpItem[] }>('/bk/follow-ups', { params });
    return res.data.data ?? [];
  },

  async createFollowUp(payload: {
    student_id?: string | null;
    evaluation_topic: string;
    progress_summary?: string;
    recommendation?: string;
    follow_up_date: string;
    status?: 'dipantau' | 'selesai';
  }): Promise<BkFollowUpItem> {
    const res = await apiClient.post<ApiResponse<BkFollowUpItem>>('/bk/follow-ups', payload);
    return res.data.data;
  },

  async updateFollowUp(
    id: string,
    payload: {
      evaluation_topic?: string;
      progress_summary?: string | null;
      recommendation?: string | null;
      follow_up_date?: string;
      status?: 'dipantau' | 'selesai';
    }
  ): Promise<BkFollowUpItem> {
    const res = await apiClient.patch<ApiResponse<BkFollowUpItem>>(`/bk/follow-ups/${id}`, payload);
    return res.data.data;
  },

  async deleteFollowUp(id: string): Promise<void> {
    await apiClient.delete(`/bk/follow-ups/${id}`);
  },

  async listParentContacts(params?: {
    search?: string;
    contact_channel?: string;
    status?: string;
  }): Promise<BkParentContactItem[]> {
    const res = await apiClient.get<{ data: BkParentContactItem[] }>('/bk/parent-contacts', {
      params,
    });
    return res.data.data ?? [];
  },

  async createParentContact(payload: {
    student_id?: string | null;
    parent_name: string;
    contact_channel: 'tatap_muka' | 'telepon' | 'whatsapp' | 'home_visit';
    meeting_date: string;
    summary?: string;
    status?: 'terjadwal' | 'selesai';
  }): Promise<BkParentContactItem> {
    const res = await apiClient.post<ApiResponse<BkParentContactItem>>('/bk/parent-contacts', payload);
    return res.data.data;
  },

  async updateParentContact(
    id: string,
    payload: {
      parent_name?: string;
      contact_channel?: 'tatap_muka' | 'telepon' | 'whatsapp' | 'home_visit';
      meeting_date?: string;
      summary?: string | null;
      status?: 'terjadwal' | 'selesai';
    }
  ): Promise<BkParentContactItem> {
    const res = await apiClient.patch<ApiResponse<BkParentContactItem>>(
      `/bk/parent-contacts/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteParentContact(id: string): Promise<void> {
    await apiClient.delete(`/bk/parent-contacts/${id}`);
  },
};
