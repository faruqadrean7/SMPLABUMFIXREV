import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SarprasSubmoduleWorkspace } from '@/features/sarpras/sarpras-submodule-workspace';
import { sarprasApi } from '@/features/sarpras/sarpras-api';
import * as AuthProvider from '@/providers/auth-provider';

describe('Modul 07 Sarpras Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-srp-1',
        username: 'sarprassmplab',
        roles: ['facility_staff'],
        permissions: ['facility.asset.manage', 'facility.booking.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
  });

  it('memfilter kategori aset pada perangkat-it dan mendukung tambah/hapus dengan ConfirmDialog', async () => {
    const listSpy = vi.spyOn(sarprasApi, 'listAssets').mockResolvedValue([
      {
        id: 'ast-1',
        asset_code: 'IT-PC-001',
        name: 'PC Lab CBT 01',
        category: 'Perangkat IT',
        brand: 'Lenovo',
        model: 'ThinkCentre',
        asset_condition: 'baik',
        room: { id: 'r-1', code: 'LAB-01', name: 'Lab Komputer' },
      },
    ]);
    vi.spyOn(sarprasApi, 'listMasterRooms').mockResolvedValue([
      { id: 'r-1', code: 'LAB-01', name: 'Lab Komputer', room_type: 'laboratorium' },
    ]);
    const deleteSpy = vi.spyOn(sarprasApi, 'deleteAsset').mockResolvedValue(undefined);

    render(<SarprasSubmoduleWorkspace submoduleSlug="perangkat-it" />);

    expect(await screen.findByText('PC Lab CBT 01')).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ category: 'perangkat-it' }));
    expect(screen.getByText('LAB-01 - Lab Komputer')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus aset PC Lab CBT 01' }));
    expect(await screen.findByText('Konfirmasi Hapus Data Sarpras')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('ast-1');
    });
  });

  it('menampilkan workflow persetujuan pengadaan-barang dan menyembunyikan aksi tulis untuk user booking-only', async () => {
    vi.spyOn(sarprasApi, 'listProcurements').mockResolvedValue([
      {
        id: 'prc-1',
        request_no: 'SRP-PGD-2026-ABC12',
        item_name: 'Kursi Ergonomis Lab',
        category: 'Meja & Kursi',
        quantity: 20,
        estimated_cost: 6000000,
        status: 'diajukan',
      },
    ]);
    const approveSpy = vi.spyOn(sarprasApi, 'updateProcurement').mockResolvedValue({
      id: 'prc-1',
      request_no: 'SRP-PGD-2026-ABC12',
      item_name: 'Kursi Ergonomis Lab',
      category: 'Meja & Kursi',
      quantity: 20,
      estimated_cost: 6000000,
      status: 'disetujui',
    });

    const { rerender } = render(<SarprasSubmoduleWorkspace submoduleSlug="pengadaan-barang" />);
    expect(await screen.findByText('Kursi Ergonomis Lab')).toBeInTheDocument();
    expect(screen.getByText(/6\.000\.000/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('prc-1', { status: 'disetujui' });
    });

    // User dengan hanya facility.booking.manage tidak melihat tombol Tambah / Setujui / Hapus
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-book-only',
        username: 'booking_only',
        roles: ['teacher'],
        permissions: ['facility.booking.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    rerender(<SarprasSubmoduleWorkspace submoduleSlug="pengadaan-barang" />);
    expect(screen.queryByRole('button', { name: 'Tambah Data' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
  });

  it('merender laporan-kondisi-aset lengkap dengan tabel breakdown per kategori', async () => {
    vi.spyOn(sarprasApi, 'getConditionReport').mockResolvedValue({
      assets_total: 15,
      assets_good: 11,
      assets_minor_damaged: 3,
      assets_heavy_damaged: 1,
      assets_damaged: 4,
      rooms_total: 8,
      active_loans: 2,
      procurements_pending: 1,
      by_category: [
        {
          category: 'Perangkat IT',
          total_units: 10,
          baik_count: 8,
          rusak_ringan_count: 2,
          rusak_berat_count: 0,
        },
        {
          category: 'Meja & Kursi',
          total_units: 5,
          baik_count: 3,
          rusak_ringan_count: 1,
          rusak_berat_count: 1,
        },
      ],
    });

    render(<SarprasSubmoduleWorkspace submoduleSlug="laporan-kondisi-aset" />);
    expect(await screen.findByText('Rekap Kondisi Aset Per Kategori')).toBeInTheDocument();
    expect(screen.getByText('Perangkat IT')).toBeInTheDocument();
    expect(screen.getByText('Meja & Kursi')).toBeInTheDocument();
    expect(screen.getByText(/Ringan: 3 • Berat: 1/)).toBeInTheDocument();
  });
});
