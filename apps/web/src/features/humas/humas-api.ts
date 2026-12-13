import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface HumasSummary {
  social_posts_total: number;
  social_posts_published: number;
  social_posts_scheduled: number;
  activity_docs_total: number;
  broadcasts_sent: number;
  partnerships_active: number;
  partnerships_expiring_soon: number;
  partnerships_expired: number;
}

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
  dispatched_recipients_count?: number;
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
  notes?: string | null;
  is_expired?: boolean;
  days_remaining?: number | null;
}

export const humasApi = {
  async getSummary(): Promise<HumasSummary> {
    const res = await apiClient.get<ApiResponse<HumasSummary>>('/humas/summary');
    return (
      res.data.data ?? {
        social_posts_total: 0,
        social_posts_published: 0,
        social_posts_scheduled: 0,
        activity_docs_total: 0,
        broadcasts_sent: 0,
        partnerships_active: 0,
        partnerships_expiring_soon: 0,
        partnerships_expired: 0,
      }
    );
  },

  async listSocialPosts(params?: {
    search?: string;
    platform?: string;
    status?: string;
  }): Promise<HumasSocialPostItem[]> {
    const res = await apiClient.get<{ data: HumasSocialPostItem[] }>('/humas/social-posts', { params });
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

  async updateSocialPost(
    id: string,
    payload: {
      platform?: 'instagram' | 'youtube' | 'tiktok' | 'facebook' | 'website';
      title?: string;
      caption?: string | null;
      post_url?: string | null;
      scheduled_date?: string;
      status?: 'draf' | 'terjadwal' | 'dipublikasikan';
    }
  ): Promise<HumasSocialPostItem> {
    const res = await apiClient.patch<ApiResponse<HumasSocialPostItem>>(
      `/humas/social-posts/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteSocialPost(id: string): Promise<void> {
    await apiClient.delete(`/humas/social-posts/${id}`);
  },

  async listActivityDocs(params?: {
    search?: string;
    status?: string;
  }): Promise<HumasActivityDocItem[]> {
    const res = await apiClient.get<{ data: HumasActivityDocItem[] }>('/humas/activity-docs', { params });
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

  async updateActivityDoc(
    id: string,
    payload: {
      activity_name?: string;
      category?: string;
      activity_date?: string;
      location?: string | null;
      summary?: string | null;
      media_url?: string | null;
      status?: 'arsip' | 'dipublikasikan';
    }
  ): Promise<HumasActivityDocItem> {
    const res = await apiClient.patch<ApiResponse<HumasActivityDocItem>>(
      `/humas/activity-docs/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteActivityDoc(id: string): Promise<void> {
    await apiClient.delete(`/humas/activity-docs/${id}`);
  },

  async listParentBroadcasts(params?: {
    search?: string;
    channel?: string;
    status?: string;
  }): Promise<HumasParentBroadcastItem[]> {
    const res = await apiClient.get<{ data: HumasParentBroadcastItem[] }>('/humas/parent-broadcasts', {
      params,
    });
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
    const res = await apiClient.post<ApiResponse<HumasParentBroadcastItem>>(
      '/humas/parent-broadcasts',
      payload
    );
    return res.data.data;
  },

  async updateParentBroadcast(
    id: string,
    payload: {
      title?: string;
      channel?: 'portal_wali' | 'whatsapp' | 'surat_edaran';
      target_audience?: string;
      message_body?: string;
      sent_date?: string;
      status?: 'draf' | 'terkirim';
    }
  ): Promise<HumasParentBroadcastItem> {
    const res = await apiClient.patch<ApiResponse<HumasParentBroadcastItem>>(
      `/humas/parent-broadcasts/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteParentBroadcast(id: string): Promise<void> {
    await apiClient.delete(`/humas/parent-broadcasts/${id}`);
  },

  async listPartnerships(params?: {
    search?: string;
    status?: string;
    expiring_soon?: boolean;
  }): Promise<HumasPartnershipItem[]> {
    const res = await apiClient.get<{ data: HumasPartnershipItem[] }>('/humas/partnerships', { params });
    return res.data.data ?? [];
  },

  async createPartnership(payload: {
    partner_name: string;
    mou_number?: string;
    partner_type?: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    scope?: string;
    valid_from?: string;
    valid_until?: string;
    status?: 'active' | 'expired' | 'terminated';
  }): Promise<HumasPartnershipItem> {
    const res = await apiClient.post<ApiResponse<HumasPartnershipItem>>('/humas/partnerships', payload);
    return res.data.data;
  },

  async updatePartnership(
    id: string,
    payload: {
      partner_name?: string;
      mou_number?: string | null;
      partner_type?: string;
      contact_person?: string | null;
      phone?: string | null;
      email?: string | null;
      scope?: string | null;
      valid_from?: string;
      valid_until?: string;
      status?: 'active' | 'expired' | 'terminated';
    }
  ): Promise<HumasPartnershipItem> {
    const res = await apiClient.patch<ApiResponse<HumasPartnershipItem>>(
      `/humas/partnerships/${id}`,
      payload
    );
    return res.data.data;
  },

  async deletePartnership(id: string): Promise<void> {
    await apiClient.delete(`/humas/partnerships/${id}`);
  },
};
