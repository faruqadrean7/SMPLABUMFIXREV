import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface BkStudentLookup {
  id: string;
  nis: string;
  full_name: string;
  status: string;
}

export interface BkCaseItem {
  id: string;
  student_id: string | null;
  counselor_id: string | null;
  category: string;
  status: string;
  summary_enc?: string | null;
  created_at?: string;
  student?: { id: string; nis: string; full_name: string } | null;
  counselor?: { id: string; name: string } | null;
}

export interface BkSessionItem {
  id: string;
  student_id: string | null;
  session_type: 'individu' | 'kelompok';
  topic: string;
  session_notes_enc?: string | null;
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
  status: 'terjadwal' | 'selesai';
  student?: { id: string; nis: string; full_name: string } | null;
}

export const bkApi = {
  async listStudentsLookup(): Promise<BkStudentLookup[]> {
    const res = await apiClient.get<ApiResponse<BkStudentLookup[]>>('/bk/students-lookup');
    return res.data.data ?? [];
  },

  async listCases(): Promise<BkCaseItem[]> {
    const res = await apiClient.get<{ data: BkCaseItem[] }>('/bk/cases');
    return res.data.data ?? [];
  },

  async listSessions(): Promise<BkSessionItem[]> {
    const res = await apiClient.get<{ data: BkSessionItem[] }>('/bk/sessions');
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

  async listFollowUps(): Promise<BkFollowUpItem[]> {
    const res = await apiClient.get<{ data: BkFollowUpItem[] }>('/bk/follow-ups');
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

  async listParentContacts(): Promise<BkParentContactItem[]> {
    const res = await apiClient.get<{ data: BkParentContactItem[] }>('/bk/parent-contacts');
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
};
