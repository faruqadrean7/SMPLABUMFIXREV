import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface TuAttachmentFile {
  id: string;
  object_key?: string;
  mime_type?: string;
  size_bytes?: number;
  url?: string | null;
}

export interface TuClassificationPreset {
  code: string;
  label: string;
}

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
  disposed_active_count?: number;
  documents_count: number;
  documents_expiring_soon_count?: number;
  service_requests_pending: number;
  service_requests_completed?: number;
  upcoming_agendas_count: number;
  numbering_config: TuNumberingConfig;
  preview_next_number: string;
  classification_presets?: TuClassificationPreset[];
}

export interface TuLetter {
  id: string;
  direction: 'masuk' | 'keluar';
  letter_number: string;
  agenda_no?: string | null;
  classification_code: string;
  subject: string;
  sender_or_recipient: string;
  letter_date: string;
  priority: 'biasa' | 'penting' | 'segera' | 'rahasia';
  status: 'draft' | 'terdaftar' | 'disposisi' | 'selesai' | 'arsip';
  disposition_to?: string | null;
  disposition_note?: string | null;
  disposition_at?: string | null;
  due_date?: string | null;
  disposition_by_user?: { id: string; username: string; email?: string } | null;
  file_id?: string | null;
  file?: TuAttachmentFile | null;
  verify_token?: string | null;
  summary?: string | null;
  attachments_count?: number;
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
  file_id?: string | null;
  file?: TuAttachmentFile | null;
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
  verify_token?: string | null;
  status: 'diajukan' | 'diproses' | 'selesai' | 'ditolak';
  notes?: string | null;
  file_id?: string | null;
  file?: TuAttachmentFile | null;
  processor?: { id: string; username: string } | null;
  processed_at?: string | null;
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

function buildTuFormData(payload: Record<string, unknown>, attachment?: File | null, methodOverride?: string): FormData {
  const fd = new FormData();
  if (methodOverride) {
    fd.append('_method', methodOverride);
  }
  Object.entries(payload).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      fd.append(key, String(val));
    }
  });
  if (attachment) {
    fd.append('attachment', attachment);
  }
  return fd;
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

  async listLetters(params?: {
    direction?: string;
    status?: string;
    priority?: string;
    needs_disposition?: boolean;
    search?: string;
  }): Promise<TuLetter[]> {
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
    status?: string;
    summary?: string;
    attachments_count?: number;
    attachment?: File | null;
  }): Promise<TuLetter> {
    const { attachment, ...rest } = payload;
    if (attachment) {
      const res = await apiClient.post<ApiResponse<TuLetter>>(
        '/tata-usaha/letters',
        buildTuFormData(rest, attachment),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return res.data.data;
    }
    const res = await apiClient.post<ApiResponse<TuLetter>>('/tata-usaha/letters', rest);
    return res.data.data;
  },

  async updateLetter(
    id: string,
    payload: {
      direction?: 'masuk' | 'keluar';
      letter_number?: string;
      classification_code?: string;
      subject?: string;
      sender_or_recipient?: string;
      letter_date?: string;
      priority?: string;
      status?: string;
      summary?: string;
      attachments_count?: number;
      attachment?: File | null;
    }
  ): Promise<TuLetter> {
    const { attachment, ...rest } = payload;
    if (attachment) {
      const res = await apiClient.post<ApiResponse<TuLetter>>(
        `/tata-usaha/letters/${id}`,
        buildTuFormData(rest, attachment, 'PUT'),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return res.data.data;
    }
    const res = await apiClient.put<ApiResponse<TuLetter>>(`/tata-usaha/letters/${id}`, rest);
    return res.data.data;
  },

  async disposeLetter(
    id: string,
    payload: { disposition_to: string; disposition_note?: string; due_date?: string; status?: string }
  ): Promise<TuLetter> {
    const res = await apiClient.patch<ApiResponse<TuLetter>>(`/tata-usaha/letters/${id}/dispose`, payload);
    return res.data.data;
  },

  async downloadDispositionPdf(id: string): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/tata-usaha/letters/${id}/disposition-pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async deleteLetter(id: string): Promise<void> {
    await apiClient.delete(`/tata-usaha/letters/${id}`);
  },

  async listDocuments(params?: { category?: string; status?: string; search?: string }): Promise<TuDocument[]> {
    const res = await apiClient.get<{ data: TuDocument[] }>('/tata-usaha/documents', { params });
    return res.data.data ?? [];
  },

  async createDocument(payload: {
    code?: string;
    title: string;
    category: 'arsip_digital' | 'dokumen_sekolah' | 'template' | 'inventaris';
    rack_location?: string;
    document_year?: number;
    valid_until?: string;
    status?: 'aktif' | 'kadaluarsa' | 'arsip';
    description?: string;
    attachment?: File | null;
  }): Promise<TuDocument> {
    const { attachment, ...rest } = payload;
    if (attachment) {
      const res = await apiClient.post<ApiResponse<TuDocument>>(
        '/tata-usaha/documents',
        buildTuFormData(rest, attachment),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return res.data.data;
    }
    const res = await apiClient.post<ApiResponse<TuDocument>>('/tata-usaha/documents', rest);
    return res.data.data;
  },

  async updateDocument(
    id: string,
    payload: {
      code?: string;
      title?: string;
      category?: 'arsip_digital' | 'dokumen_sekolah' | 'template' | 'inventaris';
      rack_location?: string;
      document_year?: number;
      valid_until?: string;
      status?: 'aktif' | 'kadaluarsa' | 'arsip';
      description?: string;
      attachment?: File | null;
    }
  ): Promise<TuDocument> {
    const { attachment, ...rest } = payload;
    if (attachment) {
      const res = await apiClient.post<ApiResponse<TuDocument>>(
        `/tata-usaha/documents/${id}`,
        buildTuFormData(rest, attachment, 'PUT'),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return res.data.data;
    }
    const res = await apiClient.put<ApiResponse<TuDocument>>(`/tata-usaha/documents/${id}`, rest);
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
    notes?: string;
  }): Promise<TuServiceRequest> {
    const res = await apiClient.post<ApiResponse<TuServiceRequest>>('/tata-usaha/service-requests', payload);
    return res.data.data;
  },

  async processServiceRequest(
    id: string,
    payload: { status: string; issued_letter_number?: string; notes?: string }
  ): Promise<TuServiceRequest> {
    const res = await apiClient.patch<ApiResponse<TuServiceRequest>>(`/tata-usaha/service-requests/${id}/process`, payload);
    return res.data.data;
  },

  async downloadServiceRequestPdf(id: string): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/tata-usaha/service-requests/${id}/pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async listMyServiceRequests(): Promise<TuServiceRequest[]> {
    const res = await apiClient.get<ApiResponse<TuServiceRequest[]>>('/me/tu-requests');
    return res.data.data ?? [];
  },

  async createMyServiceRequest(payload: {
    service_type: 'surat_keterangan' | 'legalisir' | 'pengajuan_lain';
    purpose: string;
    copies_count?: number;
    notes?: string;
  }): Promise<TuServiceRequest> {
    const res = await apiClient.post<ApiResponse<TuServiceRequest>>('/me/tu-requests', payload);
    return res.data.data;
  },

  async listAgendas(params?: { status?: string; category?: string; search?: string }): Promise<TuAgenda[]> {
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
    description?: string;
  }): Promise<TuAgenda> {
    const res = await apiClient.post<ApiResponse<TuAgenda>>('/tata-usaha/agendas', payload);
    return res.data.data;
  },

  async updateAgenda(
    id: string,
    payload: {
      title?: string;
      category?: string;
      event_date?: string;
      start_time?: string;
      end_time?: string;
      location?: string;
      pic_name?: string;
      status?: string;
      description?: string;
    }
  ): Promise<TuAgenda> {
    const res = await apiClient.patch<ApiResponse<TuAgenda>>(`/tata-usaha/agendas/${id}`, payload);
    return res.data.data;
  },

  async deleteAgenda(id: string): Promise<void> {
    await apiClient.delete(`/tata-usaha/agendas/${id}`);
  },
};
