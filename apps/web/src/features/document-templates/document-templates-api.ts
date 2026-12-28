import { apiClient } from '@/lib/api/api-client';
import { ApiResponse, PaginatedResponse } from '@/types/api';

export type DocumentTemplateDomain = 'rapor' | 'surat_tu';

export type DocumentTemplateDocType =
  | 'rapor_semester'
  | 'laporan_bulanan'
  | 'surat_keterangan_aktif'
  | 'bukti_legalisir'
  | 'skl'
  | 'disposisi';

export type DocumentTemplateVersionStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'archived';

export interface DocumentTemplateVariableMeta {
  source: string;
  example: string;
}

export type DocumentTemplateVariableCatalog = Record<
  string,
  Record<string, DocumentTemplateVariableMeta>
>;

export interface DocumentTemplateApproval {
  id: string;
  template_version_id: string;
  action: string;
  actor_id: string | null;
  note: string | null;
  created_at: string;
}

export interface DocumentTemplateVersion {
  id: string;
  template_id: string;
  version_number: number;
  status: DocumentTemplateVersionStatus;
  paper_size: 'a4' | 'f4' | 'letter';
  orientation: 'portrait' | 'landscape';
  layout_json: Record<string, unknown>;
  body_template: string | null;
  effective_from: string | null;
  effective_until: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
  approvals?: DocumentTemplateApproval[];
}

export interface DocumentTemplate {
  id: string;
  school_id: string | null;
  domain: DocumentTemplateDomain;
  doc_type: DocumentTemplateDocType;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  versions?: DocumentTemplateVersion[];
}

export interface DocumentTemplatePreview {
  version_id: string;
  version_number: number;
  doc_type: DocumentTemplateDocType;
  is_preview: boolean;
  watermark: string;
  official_number_issued: boolean;
  rendered_text: string;
  layout_json: Record<string, unknown>;
}

export interface DocumentTemplateValidationResult {
  is_valid: boolean;
  errors: string[];
  version_id: string;
  doc_type: DocumentTemplateDocType;
}

export interface CreateDocumentTemplatePayload {
  doc_type: DocumentTemplateDocType;
  code: string;
  name: string;
  description?: string;
  paper_size?: 'a4' | 'f4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  layout_json?: Record<string, unknown>;
  body_template?: string;
  effective_from?: string;
  effective_until?: string;
}

export interface UpdateDocumentTemplateDraftPayload {
  paper_size?: 'a4' | 'f4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  layout_json?: Record<string, unknown>;
  body_template?: string;
  effective_from?: string | null;
  effective_until?: string | null;
}

export const documentTemplatesApi = {
  async getVariables(docType?: DocumentTemplateDocType): Promise<DocumentTemplateVariableCatalog> {
    const res = await apiClient.get<ApiResponse<DocumentTemplateVariableCatalog>>(
      '/document-templates/variables',
      { params: docType ? { doc_type: docType } : undefined }
    );
    return res.data.data;
  },

  async list(params?: {
    domain?: DocumentTemplateDomain;
    doc_type?: DocumentTemplateDocType;
    status?: DocumentTemplateVersionStatus;
    per_page?: number;
  }): Promise<PaginatedResponse<DocumentTemplate>> {
    const res = await apiClient.get<PaginatedResponse<DocumentTemplate>>('/document-templates', {
      params,
    });
    return res.data;
  },

  async getById(id: string): Promise<DocumentTemplate> {
    const res = await apiClient.get<ApiResponse<DocumentTemplate>>(`/document-templates/${id}`);
    return res.data.data;
  },

  async create(payload: CreateDocumentTemplatePayload): Promise<DocumentTemplate> {
    const res = await apiClient.post<ApiResponse<DocumentTemplate>>('/document-templates', payload);
    return res.data.data;
  },

  async cloneVersion(id: string, sourceVersionId?: string): Promise<DocumentTemplateVersion> {
    const res = await apiClient.post<ApiResponse<DocumentTemplateVersion>>(
      `/document-templates/${id}/clone`,
      sourceVersionId ? { source_version_id: sourceVersionId } : {}
    );
    return res.data.data;
  },

  async updateDraft(
    versionId: string,
    payload: UpdateDocumentTemplateDraftPayload
  ): Promise<DocumentTemplateVersion> {
    const res = await apiClient.patch<ApiResponse<DocumentTemplateVersion>>(
      `/document-template-versions/${versionId}`,
      payload
    );
    return res.data.data;
  },

  async validateVersion(versionId: string): Promise<DocumentTemplateValidationResult> {
    const res = await apiClient.post<ApiResponse<DocumentTemplateValidationResult>>(
      `/document-template-versions/${versionId}/validate`
    );
    return res.data.data;
  },

  async previewVersion(versionId: string): Promise<DocumentTemplatePreview> {
    const res = await apiClient.post<ApiResponse<DocumentTemplatePreview>>(
      `/document-template-versions/${versionId}/preview`
    );
    return res.data.data;
  },

  async submitVersion(versionId: string): Promise<DocumentTemplateVersion> {
    const res = await apiClient.post<ApiResponse<DocumentTemplateVersion>>(
      `/document-template-versions/${versionId}/submit`
    );
    return res.data.data;
  },

  async reviewVersion(
    versionId: string,
    decision: 'approved' | 'rejected',
    note?: string
  ): Promise<DocumentTemplateVersion> {
    const res = await apiClient.post<ApiResponse<DocumentTemplateVersion>>(
      `/document-template-versions/${versionId}/review`,
      { decision, note }
    );
    return res.data.data;
  },

  async activateVersion(versionId: string): Promise<DocumentTemplateVersion> {
    const res = await apiClient.post<ApiResponse<DocumentTemplateVersion>>(
      `/document-template-versions/${versionId}/activate`
    );
    return res.data.data;
  },
};
