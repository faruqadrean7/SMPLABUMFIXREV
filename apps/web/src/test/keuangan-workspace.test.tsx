import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeuanganSubmoduleWorkspace } from '@/features/keuangan/keuangan-submodule-workspace';
import { keuanganApi } from '@/features/keuangan/keuangan-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  cash_in_total: 50000000,
  cash_out_total: 10000000,
  cash_balance: 40000000,
  budget_planned_total: 15000000,
  budget_realized_total: 5000000,
  budget_remaining_total: 10000000,
  pending_honorariums_count: 1,
  pending_honorariums_total: 500000,
  mismatched_reconciliations_count: 1,
  verified_payments_total: 25000000,
};

describe('Modul 05 Keuangan Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-fin-1',
        username: 'keuangansmplab',
        roles: ['bendahara'],
        permissions: ['finance.fee.manage', 'finance.invoice.manage', 'finance.payment.verify', 'finance.report.view'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(keuanganApi, 'getSummary').mockResolvedValue(mockSummary);
  });

  it('merender rapbs-rkas dengan Pagu, Realisasi, Sisa Anggaran serta ConfirmDialog pada hapus', async () => {
    vi.spyOn(keuanganApi, 'listBudgets').mockResolvedValue([
      {
        id: 'bdg-1',
        budget_year: '2026',
        budget_type: 'rapbs_rkas',
        code: 'RKAS-01',
        program_name: 'Pengembangan Perpustakaan',
        funding_source: 'BOS',
        planned_amount: '15000000.00',
        realized_amount: '5000000.00',
        remaining_amount: 10000000,
        status: 'berjalan',
      },
    ]);
    const deleteSpy = vi.spyOn(keuanganApi, 'deleteBudget').mockResolvedValue(undefined);

    render(<KeuanganSubmoduleWorkspace submoduleSlug="rapbs-rkas" />);

    expect(await screen.findByText('Pengembangan Perpustakaan')).toBeInTheDocument();
    expect(screen.getAllByText(/15\.000\.000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/10\.000\.000/).length).toBeGreaterThanOrEqual(1);

    const row = screen.getByText('Pengembangan Perpustakaan').closest('tr');
    const actionButtons = row?.querySelectorAll('button') ?? [];
    fireEvent.click(actionButtons[actionButtons.length - 1]);

    expect(await screen.findByText('Konfirmasi Hapus Data Keuangan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('bdg-1');
    });
  });

  it('merender honorarium dengan tombol Bayar cepat dan rekonsiliasi selisih serta PermissionGate', async () => {
    vi.spyOn(keuanganApi, 'listHonorariums').mockResolvedValue([
      {
        id: 'hon-1',
        recipient_name: 'Ahmad Fauzi, S.Pd.',
        activity_name: 'Pembina Robotik',
        payment_date: '2026-12-08',
        amount: '500000.00',
        status: 'diajukan',
      },
    ]);
    const payHonSpy = vi.spyOn(keuanganApi, 'updateHonorarium').mockResolvedValue({
      id: 'hon-1',
      recipient_name: 'Ahmad Fauzi, S.Pd.',
      activity_name: 'Pembina Robotik',
      payment_date: '2026-12-08',
      amount: '500000.00',
      status: 'dibayar',
    });

    const { rerender } = render(<KeuanganSubmoduleWorkspace submoduleSlug="honorarium" />);
    expect(await screen.findByText('Ahmad Fauzi, S.Pd.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Bayar' }));
    await waitFor(() => {
      expect(payHonSpy).toHaveBeenCalledWith('hon-1', { status: 'dibayar', record_cash_out: true });
    });

    // Mode read-only menyembunyikan tombol Tambah Data
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-viewer',
        username: 'kepsek_viewer',
        roles: ['principal'],
        permissions: ['finance.report.view'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
    vi.spyOn(keuanganApi, 'listReconciliations').mockResolvedValue([
      {
        id: 'rec-1',
        reconciliation_date: '2026-12-09',
        bank_reference: 'VA-BRI-01',
        bank_amount: '1200000.00',
        system_amount: '1000000.00',
        variance_amount: 200000,
        status: 'selisih',
      },
    ]);

    rerender(<KeuanganSubmoduleWorkspace submoduleSlug="rekonsiliasi-transaksi" />);
    expect(await screen.findByText('VA-BRI-01')).toBeInTheDocument();
    expect(screen.getAllByText(/200\.000/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('button', { name: 'Tambah Data' })).not.toBeInTheDocument();
  });
});
