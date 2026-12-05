import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface LmsVideoItem {
  id: string;
  title: string;
  subject_name?: string | null;
  grade_level: string;
  video_url: string;
  duration_minutes: number;
  description?: string | null;
  status: 'draf' | 'dipublikasikan';
}

export interface LmsDiscussionItem {
  id: string;
  topic: string;
  subject_name?: string | null;
  audience_role: 'semua' | 'siswa' | 'orang_tua' | 'guru';
  message_body: string;
  status: 'aktif' | 'ditutup';
  creator?: { id: string; username: string } | null;
}

export interface DigitalLearningPortalSummary {
  videos_count: number;
  discussions_count: number;
  materials_count: number;
  assignments_count: number;
  question_banks_count: number;
  exams_count: number;
}

export const digitalLearningApi = {
  async listVideos(): Promise<LmsVideoItem[]> {
    const res = await apiClient.get<{ data: LmsVideoItem[] }>('/digital-learning/videos');
    return res.data.data ?? [];
  },

  async createVideo(payload: {
    title: string;
    subject_name?: string;
    grade_level?: string;
    video_url: string;
    duration_minutes?: number;
    description?: string;
  }): Promise<LmsVideoItem> {
    const res = await apiClient.post<ApiResponse<LmsVideoItem>>('/digital-learning/videos', payload);
    return res.data.data;
  },

  async getPortalSummary(): Promise<DigitalLearningPortalSummary> {
    const res = await apiClient.get<ApiResponse<DigitalLearningPortalSummary>>('/digital-learning/portal-summary');
    return (
      res.data.data ?? {
        videos_count: 0,
        discussions_count: 0,
        materials_count: 0,
        assignments_count: 0,
        question_banks_count: 0,
        exams_count: 0,
      }
    );
  },

  async listDiscussions(): Promise<LmsDiscussionItem[]> {
    const res = await apiClient.get<{ data: LmsDiscussionItem[] }>('/digital-learning/discussions');
    return res.data.data ?? [];
  },

  async createDiscussion(payload: {
    topic: string;
    subject_name?: string;
    audience_role?: 'semua' | 'siswa' | 'orang_tua' | 'guru';
    message_body: string;
  }): Promise<LmsDiscussionItem> {
    const res = await apiClient.post<ApiResponse<LmsDiscussionItem>>('/digital-learning/discussions', payload);
    return res.data.data;
  },
};
