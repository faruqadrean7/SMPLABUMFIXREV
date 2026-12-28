import { collectPages } from '@/lib/api/collect-pages';
import { apiClient } from '@/lib/api/api-client';
import { ApiResponse, PaginatedResponse } from '@/types/api';

export interface QualityEvidence {
  id: string;
  title: string;
  source_type: string;
  source_revision: string | null;
  expires_at: string | null;
  status: 'pending' | 'verified' | 'rejected';
  review_note: string | null;
}

export interface QualityFinding {
  program?: { code: string; name: string } | null;
  id: string;
  title: string;
  description: string;
  severity: 'rendah' | 'sedang' | 'tinggi';
  status: 'open' | 'in_progress' | 'closed';
  action_plan: string | null;
  due_date: string | null;
}

export interface QualityIndicator {
  id: string;
  instrument_version: string;
  code: string;
  title: string;
  standard_group: string | null;
  owner_name: string | null;
  status: string;
  evidences?: QualityEvidence[];
  findings?: QualityFinding[];
}

export interface PlanningActivity {
  id: string;
  name: string;
  pic_name: string | null;
  rkas_code: string | null;
  rkas_amount: number | string;
  realized_amount: number | string;
  status: string;
  start_date: string | null;
  end_date: string | null;
}

export interface PlanningProgram {
  id: string;
  plan_type: 'rkjm' | 'rkt';
  period_label: string;
  strategic_goal: string;
  code: string;
  name: string;
  pic_name: string | null;
  indicator: string | null;
  target_value: number | string | null;
  achieved_value: number | string | null;
  status: 'draft' | 'active' | 'evaluated' | 'archived';
  evaluation_note: string | null;
  revision_no: number;
  activities?: PlanningActivity[];
}

export interface PlanningBudgetSummary {
  period_label: string | null;
  total_allocated_deduplicated: number;
  total_realized_deduplicated: number;
  activities_count: number;
}

export interface HelpdeskTicket {
  id: string;
  ticket_no: string;
  unit_code: string;
  subject: string;
  description: string;
  priority: 'rendah' | 'normal' | 'tinggi' | 'darurat';
  status: 'open' | 'assigned' | 'in_progress' | 'returned' | 'resolved' | 'closed';
  due_at: string | null;
  resolution_note: string | null;
  created_at: string;
  requester?: { username: string } | null;
  assignee?: { username: string } | null;
  events?: Array<{ id: string; action: string; note: string | null; created_at: string }>;
}

export interface HelpdeskSummary {
  by_unit: Record<string, number>;
  by_status: Record<string, number>;
  total: number;
}

export interface HelpdeskUnit {
  unit_code: string;
  name: string;
}

export const adminErpApi = {
  async listQualityIndicators(): Promise<PaginatedResponse<QualityIndicator>> {
    return collectPages(
      async (page) =>
        (
          await apiClient.get<PaginatedResponse<QualityIndicator>>('/quality/indicators', {
            params: { page, per_page: 100 },
          })
        ).data,
    );
  },
  async createQualityIndicator(payload: Record<string, unknown>): Promise<QualityIndicator> {
    const response = await apiClient.post<ApiResponse<QualityIndicator>>('/quality/indicators', payload);
    return response.data.data;
  },
  async submitEvidence(indicatorId: string, payload: Record<string, unknown>): Promise<QualityEvidence> {
    const response = await apiClient.post<ApiResponse<QualityEvidence>>(
      `/quality/indicators/${indicatorId}/evidences`,
      payload,
    );
    return response.data.data;
  },
  async verifyEvidence(
    evidenceId: string,
    decision: 'verified' | 'rejected',
    review_note?: string,
  ): Promise<QualityEvidence> {
    const response = await apiClient.post<ApiResponse<QualityEvidence>>(
      `/quality/evidences/${evidenceId}/verify`,
      { decision, review_note },
    );
    return response.data.data;
  },
  async createFinding(indicatorId: string, payload: Record<string, unknown>): Promise<QualityFinding> {
    const response = await apiClient.post<ApiResponse<QualityFinding>>(
      `/quality/indicators/${indicatorId}/findings`,
      payload,
    );
    return response.data.data;
  },
  async updateFinding(findingId: string, payload: Record<string, unknown>): Promise<QualityFinding> {
    const response = await apiClient.patch<ApiResponse<QualityFinding>>(
      `/quality/findings/${findingId}`,
      payload,
    );
    return response.data.data;
  },
  async listPlanningPrograms(period_label?: string): Promise<PaginatedResponse<PlanningProgram>> {
    return collectPages(
      async (page) =>
        (
          await apiClient.get<PaginatedResponse<PlanningProgram>>('/planning/programs', {
            params: { page, per_page: 100, period_label },
          })
        ).data,
    );
  },
  async getPlanningBudgetSummary(period_label?: string): Promise<PlanningBudgetSummary> {
    const response = await apiClient.get<ApiResponse<PlanningBudgetSummary>>('/planning/budget-summary', {
      params: period_label ? { period_label } : undefined,
    });
    return response.data.data;
  },
  async createPlanningProgram(payload: Record<string, unknown>): Promise<PlanningProgram> {
    const response = await apiClient.post<ApiResponse<PlanningProgram>>('/planning/programs', payload);
    return response.data.data;
  },
  async updatePlanningProgram(id: string, payload: Record<string, unknown>): Promise<PlanningProgram> {
    const response = await apiClient.patch<ApiResponse<PlanningProgram>>(`/planning/programs/${id}`, payload);
    return response.data.data;
  },
  async createPlanningActivity(
    programId: string,
    payload: Record<string, unknown>,
  ): Promise<PlanningActivity> {
    const response = await apiClient.post<ApiResponse<PlanningActivity>>(
      `/planning/programs/${programId}/activities`,
      payload,
    );
    return response.data.data;
  },
  async getHelpdeskCatalog(): Promise<HelpdeskUnit[]> {
    const response = await apiClient.get<ApiResponse<HelpdeskUnit[]>>('/helpdesk/catalog');
    return response.data.data;
  },
  async getHelpdeskSummary(): Promise<HelpdeskSummary> {
    const response = await apiClient.get<ApiResponse<HelpdeskSummary>>('/helpdesk/summary');
    return response.data.data;
  },
  async listHelpdeskTickets(): Promise<PaginatedResponse<HelpdeskTicket>> {
    return collectPages(
      async (page) =>
        (
          await apiClient.get<PaginatedResponse<HelpdeskTicket>>('/helpdesk/tickets', {
            params: { page, per_page: 100 },
          })
        ).data,
    );
  },
  async createHelpdeskTicket(payload: Record<string, unknown>): Promise<HelpdeskTicket> {
    const response = await apiClient.post<ApiResponse<HelpdeskTicket>>('/helpdesk/tickets', payload);
    return response.data.data;
  },
  async assignTicket(id: string, assignee_id: string) {
    await apiClient.post(`/helpdesk/tickets/${id}/assign`, { assignee_id });
  },
  async ticketDetail(id: string) {
    return (await apiClient.get<ApiResponse<HelpdeskTicket>>(`/helpdesk/tickets/${id}`)).data.data;
  },
  async transferHelpdeskTicket(id: string, to_unit: string, note: string): Promise<HelpdeskTicket> {
    const response = await apiClient.post<ApiResponse<HelpdeskTicket>>(`/helpdesk/tickets/${id}/transfer`, {
      to_unit,
      note,
    });
    return response.data.data;
  },
  async returnHelpdeskTicket(id: string, note: string): Promise<HelpdeskTicket> {
    const response = await apiClient.post<ApiResponse<HelpdeskTicket>>(`/helpdesk/tickets/${id}/return`, {
      note,
    });
    return response.data.data;
  },
  async resolveHelpdeskTicket(id: string, resolution_note: string): Promise<HelpdeskTicket> {
    const response = await apiClient.post<ApiResponse<HelpdeskTicket>>(`/helpdesk/tickets/${id}/resolve`, {
      resolution_note,
    });
    return response.data.data;
  },
};
