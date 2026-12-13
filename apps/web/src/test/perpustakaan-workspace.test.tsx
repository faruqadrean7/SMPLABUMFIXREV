import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PerpustakaanSubmoduleWorkspace } from '@/features/perpustakaan/perpustakaan-submodule-workspace';
import { perpustakaanApi } from '@/features/perpustakaan/perpustakaan-api';
import * as AuthProvider from '@/providers/auth-provider';

describe('Modul 08 Perpustakaan Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-lib-1',
        username: 'perpustakaansmplab',
        roles: ['librarian'],
        permissions: ['library.book.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);
  });

  it('mendukung peminjaman dan pengembalian buku pada peminjaman-pengembalian', async () => {
    vi.spyOn(perpustakaanApi, 'listLoanHistory').mockResolvedValue([
      {
        id: 'ln-1',
        book_id: 'bk-1',
        borrower_id: 'u-stu-1',
        loan_date: '2026-12-01',
        due_date: '2026-12-08',
        status: 'dipinjam',
        fine_amount: 0,
        fine_paid: false,
        book: { id: 'bk-1', title: 'Matematika SMP VII', isbn: '978-602-1' },
        borrower: { id: 'u-stu-1', username: 'budi_7a' },
      },
    ]);
    vi.spyOn(perpustakaanApi, 'listBooks').mockResolvedValue([
      {
        id: 'bk-1',
        title: 'Matematika SMP VII',
        book_type: 'fisik',
        stock: 5,
        available_stock: 4,
      },
    ]);
    vi.spyOn(perpustakaanApi, 'listBorrowers').mockResolvedValue({
      users: [{ user_id: 'u-stu-1', full_name: 'Budi Santoso', username: 'budi_7a', class_name: 'VII-A' }],
      students: [],
    });
    const returnSpy = vi.spyOn(perpustakaanApi, 'returnLoan').mockResolvedValue({
      id: 'ln-1',
      book_id: 'bk-1',
      borrower_id: 'u-stu-1',
      loan_date: '2026-12-01',
      due_date: '2026-12-08',
      returned_at: '2026-12-08',
      status: 'dikembalikan',
      fine_amount: 0,
      fine_paid: true,
      book: { id: 'bk-1', title: 'Matematika SMP VII', isbn: '978-602-1' },
    });

    render(<PerpustakaanSubmoduleWorkspace submoduleSlug="peminjaman-pengembalian" />);

    expect(await screen.findByText('Matematika SMP VII')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Kembalikan' }));
    await waitFor(() => {
      expect(returnSpy).toHaveBeenCalledWith('ln-1');
    });
  });

  it('merender denda-keterlambatan dengan aksi Tandai Lunas dan menyembunyikan aksi tulis untuk non-pustakawan', async () => {
    vi.spyOn(perpustakaanApi, 'listLoanHistory').mockResolvedValue([
      {
        id: 'ln-late-1',
        book_id: 'bk-1',
        borrower_id: 'u-stu-1',
        loan_date: '2026-12-01',
        due_date: '2026-12-05',
        returned_at: '2026-12-10',
        status: 'dikembalikan',
        fine_amount: 5000,
        fine_paid: false,
        days_late: 5,
        book: { id: 'bk-1', title: 'IPA Terpadu' },
        borrower: { id: 'u-stu-1', username: 'citra_7b' },
      },
    ]);
    const paySpy = vi.spyOn(perpustakaanApi, 'payFine').mockResolvedValue({
      id: 'ln-late-1',
      book_id: 'bk-1',
      borrower_id: 'u-stu-1',
      loan_date: '2026-12-01',
      due_date: '2026-12-05',
      returned_at: '2026-12-10',
      status: 'dikembalikan',
      fine_amount: 5000,
      fine_paid: true,
    });

    const { rerender } = render(<PerpustakaanSubmoduleWorkspace submoduleSlug="denda-keterlambatan" />);
    expect(await screen.findByText('citra_7b')).toBeInTheDocument();
    expect(screen.getByText(/5\.000/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tandai Lunas' }));
    await waitFor(() => {
      expect(paySpy).toHaveBeenCalledWith('ln-late-1');
    });

    // User dengan hanya facility.asset.manage tidak melihat tombol Tandai Lunas
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-srp',
        username: 'sarpras_viewer',
        roles: ['facility_staff'],
        permissions: ['facility.asset.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    rerender(<PerpustakaanSubmoduleWorkspace submoduleSlug="denda-keterlambatan" />);
    expect(await screen.findByText('citra_7b')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tandai Lunas' })).not.toBeInTheDocument();
  });

  it('mendukung baca e-book, hapus e-book via ConfirmDialog, dan laporan literasi', async () => {
    vi.spyOn(perpustakaanApi, 'listEbooks').mockResolvedValue([
      {
        id: 'eb-1',
        title: 'Modul Literasi Digital',
        author: 'Tim UM',
        category: 'Teknologi',
        file_url: 'https://library.example/literasi.pdf',
        read_count: 12,
        status: 'aktif',
      },
    ]);
    const readSpy = vi.spyOn(perpustakaanApi, 'recordEbookRead').mockResolvedValue({
      id: 'eb-1',
      title: 'Modul Literasi Digital',
      author: 'Tim UM',
      category: 'Teknologi',
      file_url: 'https://library.example/literasi.pdf',
      read_count: 13,
      status: 'aktif',
    });
    const deleteSpy = vi.spyOn(perpustakaanApi, 'deleteEbook').mockResolvedValue(undefined);
    vi.spyOn(window, 'open').mockImplementation(() => null);

    const { rerender } = render(<PerpustakaanSubmoduleWorkspace submoduleSlug="e-book" />);
    expect(await screen.findByText('Modul Literasi Digital')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Baca' }));
    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith('eb-1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hapus e-book Modul Literasi Digital' }));
    expect(await screen.findByText('Konfirmasi Hapus Data Perpustakaan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('eb-1');
    });

    vi.spyOn(perpustakaanApi, 'getLiteracyReport').mockResolvedValue({
      books_total: 40,
      categories_total: 10,
      members_total: 250,
      ebooks_total: 15,
      ebooks_reads_total: 120,
      loans_total: 75,
      loans_overdue: 2,
      unpaid_fines_total: 10000,
      top_books: [
        { id: 'b-1', title: 'Laskar Pelangi', author: 'Andrea Hirata', category: 'Sastra', loans_count: 18 },
      ],
      period_rows: [
        { period: '2026-12', total_visits: 135, total_loans: 15, top_book_title: 'Laskar Pelangi' },
      ],
    });

    rerender(<PerpustakaanSubmoduleWorkspace submoduleSlug="laporan-literasi" />);
    expect(await screen.findByText('Ringkasan Periode Literasi')).toBeInTheDocument();
    expect(screen.getAllByText('Laskar Pelangi').length).toBeGreaterThanOrEqual(1);
  });
});
