import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface TuNumberingConfig {
  id: string;
  pattern: string;
  institution_code: string;
  seq_padding: number;
  reset_yearly: boolean;
}

export interface TuDashboardSummary {
  letters_in_count: number;
  letters_out_count: number;
  pending_dispositions_count: number;
  documents_count: number;
  service_requests_pending: number;
  upcoming_agendas_count: number;
  numbering_config: TuNumberingConfig;
  preview_next_number: string;
}

export interface TuLetter {
  id: string;
  direction: 'masuk' | 'keluar';
  letter_number: string;
  classification_code: string;
  subject: string;
  sender_or_recipient: string;
  letter_date: string;
  priority: 'biasa' | 'penting' | 'segera' | 'rahasia';
  status: 'draft' | 'terdaftar' | 'disposisi' | 'selesai' | 'arsip';
  disposition_to?: string | null;
  disposition_note?: string | null;
  summary?: string | null;
}

export interface TuDocument {
  id: string;
  code: string;
  title: string;
  category: 'arsip_digital' | 'dokumen_sekolah' | 'template' | 'inventaris';
  rack_location?: string | null;
  document_year?: number | null;
  valid_until?: string | null;
  status: 'aktif' | 'kadaluarsa' | 'arsip';
  description?: string | null;
}

export interface TuServiceRequest {
  id: string;
  request_no: string;
  service_type: 'surat_keterangan' | 'legalisir' | 'pengajuan_lain';
  applicant_name: string;
  applicant_role: string;
  applicant_identifier?: string | null;
  purpose: string;
  copies_count: number;
  issued_letter_number?: string | null;
  status: 'diajukan' | 'diproses' | 'selesai' | 'ditolak';
  notes?: string | null;
}

export interface TuAgenda {
  id: string;
  title: string;
  category: string;
  event_date: string;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  pic_name?: string | null;
  status: 'terjadwal' | 'berlangsung' | 'selesai' | 'dibatalkan';
  description?: string | null;
}

export const tuApi = {
  async getDashboard(): Promise<TuDashboardSummary> {
    const res = await apiClient.get<ApiResponse<TuDashboardSummary>>('/tata-usaha/dashboard');
    return res.data.data;
  },

  async updateNumberingConfig(payload: {
    pattern: string;
    institution_code?: string;
    seq_padding?: number;
    reset_yearly?: boolean;
  }): Promise<TuNumberingConfig> {
    const res = await apiClient.put<ApiResponse<TuNumberingConfig>>('/tata-usaha/numbering-config', payload);
    return res.data.data;
  },

  async listLetters(params?: { direction?: string; status?: string; search?: string }): Promise<TuLetter[]> {
    const res = await apiClient.get<{ data: TuLetter[] }>('/tata-usaha/letters', { params });
    return res.data.data ?? [];
  },

  async createLetter(payload: {
    direction: 'masuk' | 'keluar';
    letter_number?: string;
    classification_code?: string;
    subject: string;
    sender_or_recipient: string;
    letter_date: string;
    priority?: string;
    summary?: string;
  }): Promise<TuLetter> {
    const res = await apiClient.post<ApiResponse<TuLetter>>('/tata-usaha/letters', payload);
    return res.data.data;
  },

  async disposeLetter(id: string, payload: { disposition_to: string; disposition_note?: string; status?: string }): Promise<TuLetter> {
    const res = await apiClient.patch<ApiResponse<TuLetter>>(`/tata-usaha/letters/${id}/dispose`, payload);
    return res.data.data;
  },

  async deleteLetter(id: string): Promise<void> {
    await apiClient.delete(`/tata-usaha/letters/${id}`);
  },

  async listDocuments(params?: { category?: string; search?: string }): Promise<TuDocument[]> {
    const res = await apiClient.get<{ data: TuDocument[] }>('/tata-usaha/documents', { params });
    return res.data.data ?? [];
  },

  async createDocument(payload: {
    code?: string;
    title: string;
    category: 'arsip_digital' | 'dokumen_sekolah' | 'template' | 'inventaris';
    rack_location?: string;
    document_year?: number;
    description?: string;
  }): Promise<TuDocument> {
    const res = await apiClient.post<ApiResponse<TuDocument>>('/tata-usaha/documents', payload);
    return res.data.data;
  },

  async deleteDocument(id: string): Promise<void> {
    await apiClient.delete(`/tata-usaha/documents/${id}`);
  },

  async listServiceRequests(params?: { service_type?: string; status?: string; search?: string }): Promise<TuServiceRequest[]> {
    const res = await apiClient.get<{ data: TuServiceRequest[] }>('/tata-usaha/service-requests', { params });
    return res.data.data ?? [];
  },

  async createServiceRequest(payload: {
    service_type: 'surat_keterangan' | 'legalisir' | 'pengajuan_lain';
    applicant_name: string;
    applicant_role?: string;
    applicant_identifier?: string;
    purpose: string;
    copies_count?: number;
  }): Promise<TuServiceRequest> {
    const res = await apiClient.post<ApiResponse<TuServiceRequest>>('/tata-usaha/service-requests', payload);
    return res.data.data;
  },

  async processServiceRequest(id: string, payload: { status: string; notes?: string }): Promise<TuServiceRequest> {
    const res = await apiClient.patch<ApiResponse<TuServiceRequest>>(`/tata-usaha/service-requests/${id}/process`, payload);
    return res.data.data;
  },

  async listAgendas(params?: { status?: string; search?: string }): Promise<TuAgenda[]> {
    const res = await apiClient.get<{ data: TuAgenda[] }>('/tata-usaha/agendas', { params });
    return res.data.data ?? [];
  },

  async createAgenda(payload: {
    title: string;
    category?: string;
    event_date: string;
    start_time?: string;
    end_time?: string;
    location?: string;
    pic_name?: string;
  }): Promise<TuAgenda> {
    const res = await apiClient.post<ApiResponse<TuAgenda>>('/tata-usaha/agendas', payload);
    return res.data.data;
  },

  async updateAgenda(id: string, payload: { status: string }): Promise<TuAgenda> {
    const res = await apiClient.patch<ApiResponse<TuAgenda>>(`/tata-usaha/agendas/${id}`, payload);
    return res.data.data;
  },

  async deleteAgenda(id: string): Promise<void> {
    await apiClient.delete(`/tata-usaha/agendas/${id}`);
  },
};
