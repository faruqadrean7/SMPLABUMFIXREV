import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { StudentDialog } from '@/features/master/student-dialog';

it('ADM-MST-02 Mengedit nama tanpa menimpa NIK, KK, status atau biodata lain', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<StudentDialog
    isOpen
    onClose={vi.fn()}
    onSubmit={save}
    initialData={{
      id: 'uji', nis: '0001', nisn: '0000000001', gender: 'P',
      full_name: 'Siswa Fiktif', birth_place: 'Kota Uji', birth_date: '2013-01-02',
      status: 'mutasi_keluar', entry_date: '2026-07-01',
    }}
  />);
  expect((screen.getByLabelText('NIK') as HTMLInputElement).value).toBe('');
  fireEvent.change(screen.getByDisplayValue('Siswa Fiktif'), { target: { value: 'Nama Koreksi' } });
  fireEvent.click(screen.getByText('Simpan Perubahan'));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][1]).toEqual({ full_name: 'Nama Koreksi' });
});
