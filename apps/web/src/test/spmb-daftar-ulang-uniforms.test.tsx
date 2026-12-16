import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PpdbInitialRegisterPage from '@/app/(ppdb)/ppdb/daftar/page';
import AdminPpdbSeragamPage from '@/app/(admin)/admin/ppdb/seragam/page';
import { ParentSpmbSummaryCard } from '@/features/portal/ortu/parent-spmb-summary-card';

const mockApiFetch = vi.fn();

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('program=reguler'),
}));

vi.mock('@/components/shared/permission-gate', () => ({
  PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/features/ppdb/api-fetch', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));

describe('SPMB Daftar Ulang, Bukti Digital & Sub-Menu Seragam', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('menampilkan default VA Statis Bank BNI serta input Ibu, Ayah, dan Wali di /ppdb/daftar', async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/public/ppdb/programs')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ data: [{ code: 'reguler', label: 'Reguler' }] }),
        } as Response);
      }
      if (url.includes('/public/ppdb/schedule')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ data: {} }),
        } as Response);
      }
      return Promise.reject(new Error('Unexpected URL'));
    }) as typeof fetch;

    render(<PpdbInitialRegisterPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('9888855521030001')).toBeInTheDocument();
    });
    expect(screen.getByText('SMP LAB UM MALANG')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('CONTOH: SITI AMINAH')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('CONTOH: BUDI SANTOSO')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Kosongkan bila bersama Ayah & Ibu')).toBeInTheDocument();
  });

  it('menampilkan sub-menu Seragam: checklist ke orang tua dan rekap kekurangan item', async () => {
    const sampleDistributions = {
      items: [
        {
          id: 'item-1',
          name: 'Seragam Batik Khas Sekolah',
          code: 'SRG-BTK',
          category: 'Seragam Harian',
          available_sizes: ['M', 'L', 'XL'],
          target_gender: 'all',
          stock_qty: 2,
          is_active: true,
          sort_order: 1,
        },
      ],
      applicants: [
        {
          applicant_id: 'app-1',
          student_id: 'stu-1',
          registration_no: '3599-27-01-001',
          full_name: 'FIKTIF RAKA PRATAMA',
          gender: 'L',
          status: 'accepted_final',
          program_choice: 'reguler',
          wave_name: 'Gelombang 1',
          uniform_paid_verified: true,
          uniform_receipt_no: 'KW-SRG-2026-0001',
          delivered_count: 0,
          total_items_count: 1,
          is_all_delivered: false,
          items: [
            {
              uniform_item_id: 'item-1',
              item_name: 'Seragam Batik Khas Sekolah',
              item_code: 'SRG-BTK',
              category: 'Seragam Harian',
              available_sizes: ['M', 'L', 'XL'],
              record_id: null,
              size: 'L',
              quantity: 1,
              is_delivered: false,
              delivered_at: null,
              delivered_by_name: null,
              received_by_name: null,
              notes: null,
            },
          ],
        },
      ],
      recap: [
        {
          uniform_item_id: 'item-1',
          name: 'Seragam Batik Khas Sekolah',
          code: 'SRG-BTK',
          category: 'Seragam Harian',
          target_gender: 'all',
          stock_qty: 2,
          needed_qty: 5,
          delivered_qty: 2,
          shortage_qty: 3,
          stock_gap_qty: 1,
          pending_size_selection_qty: 0,
          by_size: [{ size: 'L', needed_qty: 5, delivered_qty: 2, shortage_qty: 3 }],
        },
      ],
      totals: {
        applicants_count: 1,
        uniform_paid_count: 1,
        total_needed_qty: 5,
        total_delivered_qty: 2,
        total_shortage_qty: 3,
      },
    };

    mockApiFetch.mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('/ppdb/uniform-distributions')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ data: sampleDistributions }),
        } as Response);
      }
      if (url.includes('/ppdb/applications/app-1/uniforms') && init?.method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ message: 'Status penerimaan seragam berhasil diperbarui.', data: [] }),
        } as Response);
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: {} }) } as Response);
    });

    render(<AdminPpdbSeragamPage />);

    await waitFor(() => {
      expect(screen.getByText('FIKTIF RAKA PRATAMA')).toBeInTheDocument();
    });

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Checklist Seragam' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/v1/ppdb/applications/app-1/uniforms',
        expect.objectContaining({ method: 'PATCH' })
      );
    });

    // Switch to Rekap tab
    fireEvent.click(screen.getByRole('button', { name: '2. Rekap Kebutuhan & Kekurangan' }));
    expect(screen.getByText('L: kurang 3 (dari 5)')).toBeInTheDocument();
  });

  it('menampilkan Bukti Pembayaran Digital DPP/Seragam dan Status Seragam di Portal Orang Tua', async () => {
    mockApiFetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          data: {
            has_spmb_record: true,
            applicant_id: 'app-1',
            registration_no: '3599-27-01-001',
            payments: {
              dpp: {
                verified: true,
                receipt_no: 'KW-DPP-2026-0001',
                amount: 3500000,
                has_proof: true,
                rejection_reason: null,
              },
              uniform: {
                verified: true,
                receipt_no: 'KW-SRG-2026-0001',
                amount: 1250000,
                has_proof: true,
                rejection_reason: null,
              },
            },
            uniforms: [
              {
                uniform_item_id: 'item-1',
                item_name: 'Seragam Batik Khas Sekolah',
                size: 'L',
                quantity: 1,
                is_delivered: true,
                received_by_name: 'Fiktif Ayah',
              },
            ],
          },
        }),
    } as Response);

    render(<ParentSpmbSummaryCard childId="stu-1" />);

    await waitFor(() => {
      expect(screen.getByText('KW-DPP-2026-0001')).toBeInTheDocument();
    });
    expect(screen.getByText('KW-SRG-2026-0001')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Unduh Bukti Digital PDF/i })).toHaveLength(2);
    expect(screen.getByText('Sudah Diterima')).toBeInTheDocument();
  });
});
