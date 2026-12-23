import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FirstPassword } from '@/features/auth/first-password';
import { apiClient } from '@/lib/api/api-client';

it('BE-AUTH-02 Menolak konfirmasi salah lalu keluar setelah penggantian berhasil', async () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
  render(<FirstPassword logout={logout} />);
  const fill = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const current = crypto.randomUUID();
  const next = crypto.randomUUID();
  fill('Kata sandi sementara', current);
  fill('Kata sandi baru', next);
  fill('Ulangi kata sandi baru', current);
  fireEvent.click(screen.getByText('Simpan dan keluar'));
  expect(await screen.findByText('Konfirmasi kata sandi tidak cocok.')).toBeTruthy();
  expect(post).not.toHaveBeenCalled();
  fill('Ulangi kata sandi baru', next);
  fireEvent.click(screen.getByText('Simpan dan keluar'));
  await waitFor(() => expect(logout).toHaveBeenCalledOnce());
  expect(post).toHaveBeenCalledWith('/auth/change-password', {
    current_password: current, new_password: next, new_password_confirmation: next,
  });
  post.mockRestore();
});
