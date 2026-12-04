import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EmployeeDialog } from '@/features/master/employee-dialog';

describe('BE/ADM-MST-03: EmployeeDialog Full Spreadsheet Form', () => {
  it('merender 6 tab spreadsheet pegawai, menyalin KTP ke domisili, menambah baris pendidikan & mengirim payload lengkap', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EmployeeDialog
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByText('1. Identitas & Keluarga')).toBeInTheDocument();
    expect(screen.getByText('2. Alamat KTP & Domisili')).toBeInTheDocument();
    expect(screen.getByText('3. Kepegawaian & Keahlian')).toBeInTheDocument();
    expect(screen.getByText('4. Kontak, Bank & Dokumen')).toBeInTheDocument();
    expect(screen.getByText('5. Pendidikan & Sertifikasi')).toBeInTheDocument();
    expect(screen.getByText('6. SK 5 Tingkat & Anak')).toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText(/Dra\. Siti Rahmawati/i),
      { target: { value: 'Fiktif Siti Rahmawati, M.Pd.' } }
    );

    // Pindah ke Tab Alamat KTP & Domisili & salin alamat
    fireEvent.click(screen.getByText('2. Alamat KTP & Domisili'));
    fireEvent.change(
      screen.getByPlaceholderText(/Jalan \/ Nomor Rumah sesuai KTP/i),
      { target: { value: 'Jl. Surabaya No. 12 Malang' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Salin dari Alamat KTP/i }));
    expect(
      screen.getByPlaceholderText(/Jalan \/ Nomor Rumah domisili/i)
    ).toHaveValue('Jl. Surabaya No. 12 Malang');

    // Pindah ke Tab Pendidikan & Sertifikasi
    fireEvent.click(screen.getByText('5. Pendidikan & Sertifikasi'));
    fireEvent.click(screen.getByRole('button', { name: /Tambah Jenjang/i }));
    fireEvent.change(
      screen.getByPlaceholderText(/Nama Sekolah \/ Universitas/i),
      { target: { value: 'Universitas Negeri Malang' } }
    );

    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /Simpan Pegawai Baru/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted.full_name).toBe('Fiktif Siti Rahmawati, M.Pd.');
    expect(submitted.ktp_address).toBe('Jl. Surabaya No. 12 Malang');
    expect(submitted.domicile_address).toBe('Jl. Surabaya No. 12 Malang');
    expect(submitted.educations).toHaveLength(1);
    expect(submitted.educations[0].institution_name).toBe('Universitas Negeri Malang');
  });
});
