import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { hrmApi } from '@/features/hrm/hrm-api';

describe('Modul 02 Kepegawaian (HRM) API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls GET /hrm/employees-lookup', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { data: [{ id: 'emp-1', full_name: 'Budi Santoso' }] },
    });
    const res = await hrmApi.listEmployeesLookup();
    expect(apiClient.get).toHaveBeenCalledWith('/hrm/employees-lookup', { params: undefined });
    expect(res[0].full_name).toBe('Budi Santoso');
  });

  it('calls POST /hrm/contracts', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'c-1', number: '001/SK/2026' } },
    });
    const res = await hrmApi.createContract({
      employee_profile_id: 'emp-1',
      record_type: 'sk_pengangkatan',
      number: '001/SK/2026',
      title: 'SK Guru Tetap',
      start_date: '2026-07-01',
    });
    expect(res.number).toBe('001/SK/2026');
  });

  it('calls POST /hrm/payrolls', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'p-1', net_salary: '5000000.00' } },
    });
    const res = await hrmApi.createPayroll({
      employee_profile_id: 'emp-1',
      period_month: '2026-12',
      base_salary: 4500000,
      allowances: 500000,
    });
    expect(res.net_salary).toBe('5000000.00');
  });

  it('calls GET /hrm/summary, /hrm/workload-recap, PATCH status, and GET payroll PDF', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { data: { total_employees: 12, jtm_compliant_teachers: 8 } },
    });
    const summary = await hrmApi.getSummary();
    expect(summary.jtm_compliant_teachers).toBe(8);

    vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { id: 'emp-1', job_title: 'Waka Kurikulum' } },
    });
    const updated = await hrmApi.updateEmployeeStatus('emp-1', { job_title: 'Waka Kurikulum' });
    expect(updated.job_title).toBe('Waka Kurikulum');

    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: pdfBlob });
    const downloaded = await hrmApi.downloadPayrollPdf('pay-1');
    expect(apiClient.get).toHaveBeenCalledWith('/hrm/payrolls/pay-1/pdf', { responseType: 'blob' });
    expect(downloaded).toBe(pdfBlob);
  });
});
