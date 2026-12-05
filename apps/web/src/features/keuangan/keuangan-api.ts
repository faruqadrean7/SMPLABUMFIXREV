import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export const keuanganApi = {
  async listFeeTypes(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/keuangan/fee-types');
    return res.data.data ?? [];
  },

  async listPayrolls(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/keuangan/payrolls');
    return res.data.data ?? [];
  },

  async listPaymentProofs(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/keuangan/payment-proofs');
    return res.data.data ?? [];
  },

  async listCashTransactions(type?: 'masuk' | 'keluar'): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/keuangan/cash-transactions', {
      params: type ? { type } : undefined,
    });
    return res.data.data ?? [];
  },

  async createCashTransaction(payload: {
    transaction_type: 'masuk' | 'keluar';
    category: string;
    description: string;
    amount: number;
    transaction_date: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/keuangan/cash-transactions', payload);
    return res.data.data;
  },

  async listBudgets(budgetType?: 'anggaran' | 'rapbs_rkas'): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/keuangan/budgets', {
      params: budgetType ? { budget_type: budgetType } : undefined,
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
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/keuangan/budgets', payload);
    return res.data.data;
  },

  async listHonorariums(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/keuangan/honorariums');
    return res.data.data ?? [];
  },

  async createHonorarium(payload: {
    recipient_name: string;
    activity_name: string;
    payment_date: string;
    amount: number;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/keuangan/honorariums', payload);
    return res.data.data;
  },

  async listReconciliations(): Promise<any[]> {
    const res = await apiClient.get<{ data: any[] }>('/keuangan/reconciliations');
    return res.data.data ?? [];
  },

  async createReconciliation(payload: {
    reconciliation_date: string;
    bank_reference: string;
    bank_amount: number;
    system_amount: number;
    notes?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/keuangan/reconciliations', payload);
    return res.data.data;
  },
};
