import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface HumasSocialPostItem {
  id: string;
  platform: 'instagram' | 'youtube' | 'tiktok' | 'facebook' | 'website';
  title: string;
  caption?: string | null;
  post_url?: string | null;
  scheduled_date: string;
  status: 'draf' | 'terjadwal' | 'dipublikasikan';
}

export interface HumasActivityDocItem {
  id: string;
  activity_name: string;
  category: string;
  activity_date: string;
  location?: string | null;
  summary?: string | null;
  media_url?: string | null;
  status: 'arsip' | 'dipublikasikan';
}

export interface HumasParentBroadcastItem {
  id: string;
  title: string;
  channel: 'portal_wali' | 'whatsapp' | 'surat_edaran';
  target_audience: string;
  message_body: string;
  sent_date: string;
  status: 'draf' | 'terkirim';
}

export interface HumasPartnershipItem {
  id: string;
  partner_name: string;
  mou_number?: string | null;
  partner_type: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  scope?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  status: 'active' | 'expired' | 'terminated';
}

export const humasApi = {
  async listSocialPosts(): Promise<HumasSocialPostItem[]> {
    const res = await apiClient.get<{ data: HumasSocialPostItem[] }>('/humas/social-posts');
    return res.data.data ?? [];
  },

  async createSocialPost(payload: {
    platform: 'instagram' | 'youtube' | 'tiktok' | 'facebook' | 'website';
    title: string;
    caption?: string;
    post_url?: string;
    scheduled_date: string;
    status?: 'draf' | 'terjadwal' | 'dipublikasikan';
  }): Promise<HumasSocialPostItem> {
    const res = await apiClient.post<ApiResponse<HumasSocialPostItem>>('/humas/social-posts', payload);
    return res.data.data;
  },

  async listActivityDocs(): Promise<HumasActivityDocItem[]> {
    const res = await apiClient.get<{ data: HumasActivityDocItem[] }>('/humas/activity-docs');
    return res.data.data ?? [];
  },

  async createActivityDoc(payload: {
    activity_name: string;
    category?: string;
    activity_date: string;
    location?: string;
    summary?: string;
    media_url?: string;
    status?: 'arsip' | 'dipublikasikan';
  }): Promise<HumasActivityDocItem> {
    const res = await apiClient.post<ApiResponse<HumasActivityDocItem>>('/humas/activity-docs', payload);
    return res.data.data;
  },

  async listParentBroadcasts(): Promise<HumasParentBroadcastItem[]> {
    const res = await apiClient.get<{ data: HumasParentBroadcastItem[] }>('/humas/parent-broadcasts');
    return res.data.data ?? [];
  },

  async createParentBroadcast(payload: {
    title: string;
    channel: 'portal_wali' | 'whatsapp' | 'surat_edaran';
    target_audience?: string;
    message_body: string;
    sent_date: string;
    status?: 'draf' | 'terkirim';
  }): Promise<HumasParentBroadcastItem> {
    const res = await apiClient.post<ApiResponse<HumasParentBroadcastItem>>('/humas/parent-broadcasts', payload);
    return res.data.data;
  },

  async listPartnerships(): Promise<HumasPartnershipItem[]> {
    const res = await apiClient.get<{ data: HumasPartnershipItem[] }>('/humas/partnerships');
    return res.data.data ?? [];
  },

  async createPartnership(payload: {
    partner_name: string;
    mou_number?: string;
    partner_type?: string;
    contact_person?: string;
    phone?: string;
    scope?: string;
    valid_from?: string;
    valid_until?: string;
  }): Promise<HumasPartnershipItem> {
    const res = await apiClient.post<ApiResponse<HumasPartnershipItem>>('/humas/partnerships', payload);
    return res.data.data;
  },
};
