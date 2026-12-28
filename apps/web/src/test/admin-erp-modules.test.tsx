import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AdminErpWorkspace } from '@/features/admin-erp/admin-erp-workspace';
import { adminErpApi } from '@/features/admin-erp/admin-erp-api';

vi.mock('@/providers/auth-provider', () => ({ useAuth: () => ({ user: { id: 'staff' } }) }));

describe('Modul admin ERP 16-18 UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminErpApi, 'listQualityIndicators').mockResolvedValue({
      data: [],
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: 0,
    } as never);
    vi.spyOn(adminErpApi, 'listPlanningPrograms').mockResolvedValue({
      data: [],
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: 0,
    } as never);
    vi.spyOn(adminErpApi, 'getPlanningBudgetSummary').mockResolvedValue({
      period_label: '2026/2027',
      total_allocated_deduplicated: 0,
      total_realized_deduplicated: 0,
      activities_count: 0,
    });
    vi.spyOn(adminErpApi, 'listHelpdeskTickets').mockResolvedValue({
      data: [],
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: 0,
    } as never);
    vi.spyOn(adminErpApi, 'getHelpdeskSummary').mockResolvedValue({ by_unit: {}, by_status: {}, total: 0 });
    vi.spyOn(adminErpApi, 'getHelpdeskCatalog').mockResolvedValue([{ unit_code: 'tu', name: 'Tata Usaha' }]);
  });

  it('menyediakan empty state modul penjaminan mutu', async () => {
    render(<AdminErpWorkspace module="quality" />);
    await waitFor(() => expect(screen.getByTestId('admin-quality-workspace')).toBeInTheDocument());
    expect(screen.getByText(/Belum ada indikator mutu/i)).toBeInTheDocument();
  });

  it('menyediakan empty state modul perencanaan sekolah', async () => {
    render(<AdminErpWorkspace module="planning" />);
    await waitFor(() => expect(screen.getByTestId('admin-planning-workspace')).toBeInTheDocument());
    expect(screen.getByText(/Belum ada program/i)).toBeInTheDocument();
  });

  it('INT-18 mengambil tiket dengan identitas petugas aktif', async () => {
    vi.mocked(adminErpApi.listHelpdeskTickets).mockResolvedValueOnce({
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
      data: [
        {
          id: 'ticket',
          ticket_no: '001',
          subject: 'Perbaikan',
          description: 'Layar',
          unit_code: 'tu',
          status: 'open',
          priority: 'normal',
          created_at: '2026-01-01',
          due_at: null,
          resolution_note: null,
        },
      ],
    });
    const assign = vi.spyOn(adminErpApi, 'assignTicket').mockResolvedValue();
    render(<AdminErpWorkspace module="helpdesk" />);
    fireEvent.click(await screen.findByText('Tugaskan ke saya'));
    fireEvent.click(screen.getByText('Tugaskan ke saya').parentElement!.querySelector('button')!);
    await waitFor(() => expect(assign).toHaveBeenCalledWith('ticket', 'staff'));
  });

  it('menyediakan empty state pusat layanan sekolah', async () => {
    render(<AdminErpWorkspace module="helpdesk" />);
    await waitFor(() => expect(screen.getByTestId('admin-helpdesk-workspace')).toBeInTheDocument());
    expect(screen.getByText(/Belum ada tiket layanan/i)).toBeInTheDocument();
  });
});
