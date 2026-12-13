import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface KeuanganFeeTypeRecord {
  id: string;
  code: string;
  name: string;
  category?: string | null;
  default_amount: number;
  is_recurring: boolean;
  is_active: boolean;
  paid_items_count?: number;
  collected_amount?: number;
}

export interface KeuanganPayrollRecord {
  id: string;
  employee_profile_id: string;
  period_month: string;
  base_salary: number | string;
  allowances: number | string;
  deductions: number | string;
  net_salary: number | string;
  status: 'draft' | 'disetujui' | 'dibayar';
  employee?: { id: string; full_name: string; nip?: string | null; job_title?: string | null } | null;
}

export interface KeuanganPaymentProofRecord {
  id: string;
  receipt_number?: string | null;
  payment_date?: string | null;
  channel?: string | null;
  external_reference?: string | null;
  amount: number | string;
  status: string;
  invoice?: {
    id: string;
    invoice_no: string;
    total_amount: number | string;
    status: string;
    student?: { id: string; nis: string; full_name: string } | null;
  } | null;
}

export interface KeuanganCashRecord {
  id: string;
  transaction_no: string;
  transaction_type: 'masuk' | 'keluar';
  category: string;
  description: string;
  amount: number | string;
  transaction_date: string;
  status: 'tercatat' | 'terverifikasi' | 'dibatalkan';
}

export interface KeuanganBudgetRecord {
  id: string;
  budget_year: string;
  budget_type: 'anggaran' | 'rapbs_rkas';
  code: string;
  program_name: string;
  funding_source: string;
  planned_amount: number | string;
  realized_amount: number | string;
  remaining_amount?: number;
  status: 'draft' | 'disetujui' | 'berjalan';
}

export interface KeuanganHonorariumRecord {
  id: string;
  recipient_name: string;
  activity_name: string;
  payment_date: string;
  amount: number | string;
  status: 'diajukan' | 'dibayar';
  notes?: string | null;
}

export interface KeuanganReconciliationRecord {
  id: string;
  reconciliation_date: string;
  bank_reference: string;
  bank_amount: number | string;
  system_amount: number | string;
  variance_amount?: number;
  status: 'cocok' | 'selisih';
  notes?: string | null;
}

export interface KeuanganSummaryStats {
  cash_in_total: number;
  cash_out_total: number;
  cash_balance: number;
  budget_planned_total: number;
  budget_realized_total: number;
  budget_remaining_total: number;
  pending_honorariums_count: number;
  pending_honorariums_total: number;
  mismatched_reconciliations_count: number;
  verified_payments_total: number;
}

export const keuanganApi = {
  async getSummary(): Promise<KeuanganSummaryStats> {
    const res = await apiClient.get<ApiResponse<KeuanganSummaryStats>>('/keuangan/summary');
    return res.data.data;
  },

  async listFeeTypes(search?: string, category?: string): Promise<KeuanganFeeTypeRecord[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (category) params.category = category;
    const res = await apiClient.get<ApiResponse<KeuanganFeeTypeRecord[]>>('/keuangan/fee-types', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async listPayrolls(search?: string): Promise<KeuanganPayrollRecord[]> {
    const res = await apiClient.get<ApiResponse<KeuanganPayrollRecord[]>>('/keuangan/payrolls', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async updatePayrollStatus(
    id: string,
    payload: { status: 'draft' | 'disetujui' | 'dibayar'; record_cash_out?: boolean }
  ): Promise<KeuanganPayrollRecord> {
    const res = await apiClient.patch<ApiResponse<KeuanganPayrollRecord>>(`/keuangan/payrolls/${id}/status`, payload);
    return res.data.data;
  },

  async listPaymentProofs(search?: string): Promise<KeuanganPaymentProofRecord[]> {
    const res = await apiClient.get<ApiResponse<KeuanganPaymentProofRecord[]>>('/keuangan/payment-proofs', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listCashTransactions(type?: 'masuk' | 'keluar', search?: string): Promise<KeuanganCashRecord[]> {
    const params: Record<string, string> = {};
    if (type) params.type = type;
    if (search) params.search = search;
    const res = await apiClient.get<{ data: KeuanganCashRecord[] }>('/keuangan/cash-transactions', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createCashTransaction(payload: {
    transaction_type: 'masuk' | 'keluar';
    category: string;
    description: string;
    amount: number;
    transaction_date: string;
    status?: 'tercatat' | 'terverifikasi' | 'dibatalkan';
  }): Promise<KeuanganCashRecord> {
    const res = await apiClient.post<ApiResponse<KeuanganCashRecord>>('/keuangan/cash-transactions', payload);
    return res.data.data;
  },

  async updateCashTransaction(
    id: string,
    payload: Partial<Omit<KeuanganCashRecord, 'id' | 'transaction_no' | 'transaction_type'>>
  ): Promise<KeuanganCashRecord> {
    const res = await apiClient.patch<ApiResponse<KeuanganCashRecord>>(`/keuangan/cash-transactions/${id}`, payload);
    return res.data.data;
  },

  async deleteCashTransaction(id: string): Promise<void> {
    await apiClient.delete(`/keuangan/cash-transactions/${id}`);
  },

  async listBudgets(budgetType?: 'anggaran' | 'rapbs_rkas', search?: string): Promise<KeuanganBudgetRecord[]> {
    const params: Record<string, string> = {};
    if (budgetType) params.budget_type = budgetType;
    if (search) params.search = search;
    const res = await apiClient.get<{ data: KeuanganBudgetRecord[] }>('/keuangan/budgets', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createBudget(payload: {
    budget_year?: string;
    budget_type: 'anggaran' | 'rapbs_rkas';
    code: string;
    program_name: string;
    funding_source?: string;
    planned_amount: number;
    realized_amount?: number;
    status?: 'draft' | 'disetujui' | 'berjalan';
  }): Promise<KeuanganBudgetRecord> {
    const res = await apiClient.post<ApiResponse<KeuanganBudgetRecord>>('/keuangan/budgets', payload);
    return res.data.data;
  },

  async updateBudget(
    id: string,
    payload: Partial<Omit<KeuanganBudgetRecord, 'id' | 'remaining_amount'>>
  ): Promise<KeuanganBudgetRecord> {
    const res = await apiClient.patch<ApiResponse<KeuanganBudgetRecord>>(`/keuangan/budgets/${id}`, payload);
    return res.data.data;
  },

  async deleteBudget(id: string): Promise<void> {
    await apiClient.delete(`/keuangan/budgets/${id}`);
  },

  async listHonorariums(search?: string): Promise<KeuanganHonorariumRecord[]> {
    const res = await apiClient.get<{ data: KeuanganHonorariumRecord[] }>('/keuangan/honorariums', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createHonorarium(payload: {
    recipient_name: string;
    activity_name: string;
    payment_date: string;
    amount: number;
    status?: 'diajukan' | 'dibayar';
    notes?: string;
  }): Promise<KeuanganHonorariumRecord> {
    const res = await apiClient.post<ApiResponse<KeuanganHonorariumRecord>>('/keuangan/honorariums', payload);
    return res.data.data;
  },

  async updateHonorarium(
    id: string,
    payload: Partial<Omit<KeuanganHonorariumRecord, 'id'>> & { record_cash_out?: boolean }
  ): Promise<KeuanganHonorariumRecord> {
    const res = await apiClient.patch<ApiResponse<KeuanganHonorariumRecord>>(`/keuangan/honorariums/${id}`, payload);
    return res.data.data;
  },

  async deleteHonorarium(id: string): Promise<void> {
    await apiClient.delete(`/keuangan/honorariums/${id}`);
  },

  async listReconciliations(search?: string): Promise<KeuanganReconciliationRecord[]> {
    const res = await apiClient.get<{ data: KeuanganReconciliationRecord[] }>('/keuangan/reconciliations', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createReconciliation(payload: {
    reconciliation_date: string;
    bank_reference: string;
    bank_amount: number;
    system_amount: number;
    notes?: string;
  }): Promise<KeuanganReconciliationRecord> {
    const res = await apiClient.post<ApiResponse<KeuanganReconciliationRecord>>('/keuangan/reconciliations', payload);
    return res.data.data;
  },

  async updateReconciliation(
    id: string,
    payload: Partial<Omit<KeuanganReconciliationRecord, 'id' | 'variance_amount' | 'status'>>
  ): Promise<KeuanganReconciliationRecord> {
    const res = await apiClient.patch<ApiResponse<KeuanganReconciliationRecord>>(`/keuangan/reconciliations/${id}`, payload);
    return res.data.data;
  },

  async deleteReconciliation(id: string): Promise<void> {
    await apiClient.delete(`/keuangan/reconciliations/${id}`);
  },
};
