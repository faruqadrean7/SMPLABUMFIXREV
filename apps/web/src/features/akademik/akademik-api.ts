import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const akademikApi = {
  async listSubjectsLookup(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/subjects-lookup');
    return res.data.data ?? [];
  },

  async listTeachingAssignments(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/teaching-assignments');
    return res.data.data ?? [];
  },

  async listHomerooms(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/homerooms');
    return res.data.data ?? [];
  },

  async listCurriculums(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/curriculums');
    return res.data.data ?? [];
  },

  async createCurriculum(payload: { code: string; name: string; effective_year?: string; description?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/akademik/curriculums', payload);
    return res.data.data;
  },

  async listLearningOutcomes(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/learning-outcomes');
    return res.data.data ?? [];
  },

  async createLearningOutcome(payload: { subject_id?: string; code: string; phase?: string; description: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/akademik/learning-outcomes', payload);
    return res.data.data;
  },

  async listCalendarEvents(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/calendar-events');
    return res.data.data ?? [];
  },

  async createCalendarEvent(payload: { title: string; category?: string; start_date: string; semester_label?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/akademik/calendar-events', payload);
    return res.data.data;
  },

  async listLessonModules(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/lesson-modules');
    return res.data.data ?? [];
  },

  async createLessonModule(payload: { subject_id?: string; title: string; grade_level?: string; semester_label?: string }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/akademik/lesson-modules', payload);
    return res.data.data;
  },

  async listAssessments(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/akademik/assessments');
    return res.data.data ?? [];
  },

  async createAssessment(payload: { subject_id?: string; title: string; assessment_type: string; assessment_date: string; weight_percent?: number }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/akademik/assessments', payload);
    return res.data.data;
  },
};
