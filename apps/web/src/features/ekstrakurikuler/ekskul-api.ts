import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface EkskulLookupData {
  extracurriculars: Array<{
    id: string;
    name: string;
    category: string;
    schedule_day?: string | null;
    schedule_time?: string | null;
    quota?: number | null;
    coach?: { id: string; full_name: string } | null;
  }>;
  students: Array<{
    id: string;
    nis: string;
    full_name: string;
  }>;
}

export interface EkskulMemberItem {
  id: string;
  extracurricular_id: string;
  student_id: string;
  role: string;
  status: string;
  final_grade?: string | null;
  joined_at?: string | null;
  extracurricular?: { id: string; name: string; category: string } | null;
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface EkskulJournalItem {
  id: string;
  extracurricular_id: string;
  session_date: string;
  start_time: string;
  end_time: string;
  activity: string;
  attendance?: { present_count?: number } | null;
  notes?: string | null;
  extracurricular?: { id: string; name: string } | null;
}

export interface EkskulAchievementItem {
  id: string;
  extracurricular_id: string;
  student_id: string;
  title: string;
  level: 'sekolah' | 'kota' | 'provinsi' | 'nasional';
  grade?: string | null;
  certificate_number?: string | null;
  issued_date: string;
  notes?: string | null;
  extracurricular?: { id: string; name: string } | null;
  student?: { id: string; nis: string; full_name: string } | null;
}

export const ekskulApi = {
  async getLookups(): Promise<EkskulLookupData> {
    const res = await apiClient.get<ApiResponse<EkskulLookupData>>('/ekskul/lookups');
    return res.data.data ?? { extracurriculars: [], students: [] };
  },

  async listMembers(): Promise<EkskulMemberItem[]> {
    const res = await apiClient.get<{ data: EkskulMemberItem[] }>('/ekskul/members');
    return res.data.data ?? [];
  },

  async createMember(payload: {
    extracurricular_id: string;
    student_id: string;
    role?: string;
    joined_at?: string;
  }): Promise<EkskulMemberItem> {
    const res = await apiClient.post<ApiResponse<EkskulMemberItem>>('/ekskul/members', payload);
    return res.data.data;
  },

  async listJournals(): Promise<EkskulJournalItem[]> {
    const res = await apiClient.get<{ data: EkskulJournalItem[] }>('/ekskul/journals');
    return res.data.data ?? [];
  },

  async createJournal(payload: {
    extracurricular_id: string;
    session_date: string;
    start_time?: string;
    end_time?: string;
    activity: string;
    present_count?: number;
    notes?: string;
  }): Promise<EkskulJournalItem> {
    const res = await apiClient.post<ApiResponse<EkskulJournalItem>>('/ekskul/journals', payload);
    return res.data.data;
  },

  async listAchievements(): Promise<EkskulAchievementItem[]> {
    const res = await apiClient.get<{ data: EkskulAchievementItem[] }>('/ekskul/achievements');
    return res.data.data ?? [];
  },

  async createAchievement(payload: {
    extracurricular_id: string;
    student_id: string;
    title: string;
    level?: 'sekolah' | 'kota' | 'provinsi' | 'nasional';
    grade?: string;
    certificate_number?: string;
    issued_date: string;
    notes?: string;
  }): Promise<EkskulAchievementItem> {
    const res = await apiClient.post<ApiResponse<EkskulAchievementItem>>('/ekskul/achievements', payload);
    return res.data.data;
  },
};
