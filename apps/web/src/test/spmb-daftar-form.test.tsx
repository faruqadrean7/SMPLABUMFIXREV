import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PpdbInitialRegisterPage from '@/app/(spmb)/spmb/daftar/page';

let mockSearchParams = new URLSearchParams('program=reguler');

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

describe('SPMB Initial Register Form (/spmb/daftar)', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams('program=reguler');
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/public/spmb/programs')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              data: [
                { code: 'reguler', label: 'Reguler', rombel_count: 4, student_quota: 128, remaining_quota: 128 },
                { code: 'icp', label: 'ICP (International Class Program)', rombel_count: 2, student_quota: 64, remaining_quota: 64 },
                { code: 'tahfidz', label: 'Tahfiz', rombel_count: 2, student_quota: 64, remaining_quota: 64 },
                { code: 'inklusi', label: 'Inklusi', rombel_count: 0, student_quota: 0, remaining_quota: null },
              ],
            }),
        } as Response);
      }
      if (url.includes('/public/spmb/schedule')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              data: {
                payment_bank_name: '',
                payment_va_number: '',
                payment_account_name: '',
                registration_fee_note: '',
              },
            }),
        } as Response);
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) } as Response);
    }) as unknown as typeof fetch;
  });

  it('menampilkan field KAPITAL, Jenis Kelamin, NISN + link cari NISN, program terkunci, Nomor WA ortu, Nama Ibu Kandung, dan status VA belum tersedia', async () => {
    render(<PpdbInitialRegisterPage />);

    expect(screen.getByText(/gunakan huruf KAPITAL/i)).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText('CONTOH: AHMAD FAUZI') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'budi santoso' } });
    expect(nameInput.value).toBe('BUDI SANTOSO');

    expect(screen.getByLabelText(/Jenis Kelamin/i)).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Laki-laki' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Perempuan' })).toBeInTheDocument();

    expect(screen.getByLabelText(/NISN \(Nomor Induk Siswa Nasional\)/i)).toBeInTheDocument();
    const nisnLink = screen.getByRole('link', { name: /Cari NISN di Kemendikbud/i });
    expect(nisnLink).toHaveAttribute('href', 'https://nisn.data.kemdikbud.go.id/index.php/Cindex/formcaribynama');

    await waitFor(() => {
      expect(screen.getByText('Reguler')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Ubah program/i })).toHaveAttribute('href', '/spmb#program-pendaftaran');

    expect(screen.getByLabelText(/Nomor HP \/ WhatsApp Ortu Aktif/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tanggal Lahir/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nama Ibu Kandung/i)).toBeInTheDocument();
    expect(screen.getByText(/belum tersedia \(sedang menunggu konfirmasi bendahara sekolah\)/i)).toBeInTheDocument();
  });

  it('menampilkan banner tutup dan menonaktifkan kirim pendaftaran di luar jam operasional', async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/public/spmb/programs')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ data: [{ code: 'reguler', label: 'Reguler' }] }),
        } as Response);
      }
      if (url.includes('/public/spmb/schedule')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              data: {
                operational_hours_status: {
                  enabled: true,
                  is_open: false,
                  timezone: 'Asia/Jakarta',
                  current_time: '21:15',
                  schedule_label: 'Senin–Jumat 07:00–15:30 WIB, Sabtu 07:30–12:00 WIB, Minggu Tutup',
                  message: 'Pendaftaran SPMB online hanya dibuka pada jam operasional pelayanan.',
                },
              },
            }),
        } as Response);
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) } as Response);
    }) as unknown as typeof fetch;

    render(<PpdbInitialRegisterPage />);

    await waitFor(() => {
      expect(screen.getByText(/Pendaftaran Online Sedang Tutup \(Di Luar Jam Operasional\)/i)).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole('button', { name: /Pendaftaran Ditutup di Luar Jam Operasional/i });
    expect(submitBtn).toBeDisabled();
  });

  it('menampilkan nomor VA langsung apabila sudah dikonfigurasi panitia', async () => {
    mockSearchParams = new URLSearchParams('program=icp');
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/public/spmb/programs')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              data: [{ code: 'icp', label: 'ICP (International Class Program)' }],
            }),
        } as Response);
      }
      if (url.includes('/public/spmb/schedule')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              data: {
                payment_bank_name: 'Bank Jatim Virtual Account',
                payment_va_number: '88100020270001',
                payment_account_name: 'SMP Laboratorium UM',
                registration_fee_note: 'Rp 150.000',
              },
            }),
        } as Response);
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) } as Response);
    }) as unknown as typeof fetch;

    render(<PpdbInitialRegisterPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('88100020270001')).toBeInTheDocument();
      expect(screen.getByText('ICP (International Class Program)')).toBeInTheDocument();
    });
  });
});
