import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface EkskulSummary {
  extracurriculars_total: number;
  extracurriculars_active: number;
  coaches_assigned_total: number;
  members_active_total: number;
  ungraded_members_total: number;
  journals_total: number;
  achievements_total: number;
}

export interface EkskulCoachLookup {
  id: string;
  nip?: string | null;
  full_name: string;
  position?: string | null;
}

export interface EkskulBranchLookup {
  id: string;
  name: string;
  category: string;
  coach_id?: string | null;
  schedule_day?: string | null;
  schedule_time?: string | null;
  quota?: number | null;
  is_active?: boolean;
  active_members_count?: number;
  available_quota?: number;
  coach?: { id: string; full_name: string; nip?: string | null } | null;
}

export interface EkskulStudentLookup {
  id: string;
  nis: string;
  full_name: string;
  status?: string;
  class_name?: string | null;
}

export interface EkskulLookupData {
  extracurriculars: EkskulBranchLookup[];
  coaches?: EkskulCoachLookup[];
  students: EkskulStudentLookup[];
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

export interface EkskulAttendanceRecord {
  student_id: string;
  status: 'hadir' | 'izin' | 'sakit' | 'alpha';
}

export interface EkskulJournalItem {
  id: string;
  extracurricular_id: string;
  session_date: string;
  start_time: string | null;
  end_time: string | null;
  activity: string;
  attendance?: { present_count?: number; records?: EkskulAttendanceRecord[] } | null;
  notes?: string | null;
  extracurricular?: { id: string; name: string; schedule_day?: string | null; schedule_time?: string | null } | null;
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

export interface EkskulQueryParams {
  extracurricular_id?: string;
  status?: string;
  level?: string;
  search?: string;
}

function buildParams(params?: EkskulQueryParams): Record<string, string> | undefined {
  if (!params) return undefined;
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value.trim() !== '') {
      cleaned[key] = value.trim();
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export const ekskulApi = {
  async getSummary(): Promise<EkskulSummary> {
    const res = await apiClient.get<ApiResponse<EkskulSummary>>('/ekskul/summary');
    return res.data.data;
  },

  async getLookups(): Promise<EkskulLookupData> {
    const res = await apiClient.get<ApiResponse<EkskulLookupData>>('/ekskul/lookups');
    return res.data.data ?? { extracurriculars: [], coaches: [], students: [] };
  },

  async updateBranchCoach(
    id: string,
    payload: {
      coach_id?: string | null;
      schedule_day?: string | null;
      schedule_time?: string | null;
      quota?: number;
      is_active?: boolean;
    },
  ): Promise<EkskulBranchLookup> {
    const res = await apiClient.patch<ApiResponse<EkskulBranchLookup>>(`/ekskul/branches/${id}/coach`, payload);
    return res.data.data;
  },

  async listMembers(params?: EkskulQueryParams): Promise<EkskulMemberItem[]> {
    const res = await apiClient.get<{ data: EkskulMemberItem[] }>('/ekskul/members', {
      params: buildParams(params),
    });
    return res.data.data ?? [];
  },

  async createMember(payload: {
    extracurricular_id: string;
    student_id: string;
    role?: string;
    status?: 'aktif' | 'nonaktif' | 'lulus';
    final_grade?: string;
    joined_at?: string;
  }): Promise<EkskulMemberItem> {
    const res = await apiClient.post<ApiResponse<EkskulMemberItem>>('/ekskul/members', payload);
    return res.data.data;
  },

  async updateMember(
    id: string,
    payload: {
      role?: string;
      status?: 'aktif' | 'nonaktif' | 'lulus';
      final_grade?: string | null;
      joined_at?: string | null;
    },
  ): Promise<EkskulMemberItem> {
    const res = await apiClient.patch<ApiResponse<EkskulMemberItem>>(`/ekskul/members/${id}`, payload);
    return res.data.data;
  },

  async deleteMember(id: string): Promise<void> {
    await apiClient.delete(`/ekskul/members/${id}`);
  },

  async listJournals(params?: EkskulQueryParams): Promise<EkskulJournalItem[]> {
    const res = await apiClient.get<{ data: EkskulJournalItem[] }>('/ekskul/journals', {
      params: buildParams(params),
    });
    return res.data.data ?? [];
  },

  async createJournal(payload: {
    extracurricular_id: string;
    session_date: string;
    start_time?: string;
    end_time?: string;
    activity: string;
    present_count?: number;
    records?: EkskulAttendanceRecord[];
    notes?: string;
  }): Promise<EkskulJournalItem> {
    const res = await apiClient.post<ApiResponse<EkskulJournalItem>>('/ekskul/journals', payload);
    return res.data.data;
  },

  async updateJournal(
    id: string,
    payload: {
      session_date?: string;
      start_time?: string | null;
      end_time?: string | null;
      activity?: string;
      present_count?: number;
      records?: EkskulAttendanceRecord[];
      notes?: string | null;
    },
  ): Promise<EkskulJournalItem> {
    const res = await apiClient.patch<ApiResponse<EkskulJournalItem>>(`/ekskul/journals/${id}`, payload);
    return res.data.data;
  },

  async deleteJournal(id: string): Promise<void> {
    await apiClient.delete(`/ekskul/journals/${id}`);
  },

  async listAchievements(params?: EkskulQueryParams): Promise<EkskulAchievementItem[]> {
    const res = await apiClient.get<{ data: EkskulAchievementItem[] }>('/ekskul/achievements', {
      params: buildParams(params),
    });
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
    sync_member_grade?: boolean;
  }): Promise<EkskulAchievementItem> {
    const res = await apiClient.post<ApiResponse<EkskulAchievementItem>>('/ekskul/achievements', payload);
    return res.data.data;
  },

  async updateAchievement(
    id: string,
    payload: {
      title?: string;
      level?: 'sekolah' | 'kota' | 'provinsi' | 'nasional';
      grade?: string | null;
      certificate_number?: string | null;
      issued_date?: string;
      notes?: string | null;
      sync_member_grade?: boolean;
    },
  ): Promise<EkskulAchievementItem> {
    const res = await apiClient.patch<ApiResponse<EkskulAchievementItem>>(`/ekskul/achievements/${id}`, payload);
    return res.data.data;
  },

  async deleteAchievement(id: string): Promise<void> {
    await apiClient.delete(`/ekskul/achievements/${id}`);
  },
};
