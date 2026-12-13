import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { keuanganApi } from '@/features/keuangan/keuangan-api';

describe('Modul 05 Keuangan API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /keuangan/cash-transactions', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'tx-1', transaction_no: 'KAS-IN-2026-ABCDE' } },
    });
    const res = await keuanganApi.createCashTransaction({
      transaction_type: 'masuk',
      category: 'Dana BOS',
      description: 'BOS Tahap 1',
      amount: 5000000,
      transaction_date: '2026-12-05',
    });
    expect(res.transaction_no).toContain('KAS-IN-');
  });

  it('calls POST /keuangan/reconciliations', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'r-1', status: 'cocok' } },
    });
    const res = await keuanganApi.createReconciliation({
      reconciliation_date: '2026-12-05',
      bank_reference: 'VA-001',
      bank_amount: 100000,
      system_amount: 100000,
    });
    expect(res.status).toBe('cocok');
  });

  it('calls GET /keuangan/summary, PATCH /keuangan/budgets/{id}, and PATCH /keuangan/payrolls/{id}/status', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { data: { cash_balance: 38500000 } },
    });
    const sum = await keuanganApi.getSummary();
    expect(sum.cash_balance).toBe(38500000);

    vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { id: 'b-1', remaining_amount: 10000000 } },
    });
    const b = await keuanganApi.updateBudget('b-1', { realized_amount: 5000000 });
    expect(b.remaining_amount).toBe(10000000);

    vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { id: 'p-1', status: 'dibayar' } },
    });
    const pay = await keuanganApi.updatePayrollStatus('p-1', { status: 'dibayar', record_cash_out: true });
    expect(pay.status).toBe('dibayar');
  });
});
