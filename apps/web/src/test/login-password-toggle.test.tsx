import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PPDBLoginPage from '@/app/(spmb)/spmb/masuk/page';
import { LoginForm } from '@/features/auth/login-form';
import { AdminLoginForm } from '@/features/auth/admin-login-form';
import * as AuthProviderModule from '@/providers/auth-provider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => ({
    get: vi.fn(() => null),
  }),
}));

describe('Password visibility toggle across login pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AuthProviderModule, 'useAuth').mockReturnValue({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      activeRole: null,
      login: vi.fn(),
      logout: vi.fn(),
      checkAuth: vi.fn(),
      setActiveRole: vi.fn(),
    });
  });

  it('toggles password visibility on SPMB applicant login page (/spmb/masuk)', () => {
    render(<PPDBLoginPage />);

    const input = screen.getByPlaceholderText('Masukkan kata sandi Anda') as HTMLInputElement;
    expect(input.type).toBe('password');

    const showBtn = screen.getByRole('button', { name: /Tampilkan kata sandi/i });
    fireEvent.click(showBtn);
    expect(input.type).toBe('text');

    const hideBtn = screen.getByRole('button', { name: /Sembunyikan kata sandi/i });
    fireEvent.click(hideBtn);
    expect(input.type).toBe('password');
  });

  it('toggles password visibility on unified portal login form (/masuk)', () => {
    render(<LoginForm />);

    const input = screen.getByPlaceholderText('Masukkan kata sandi akun') as HTMLInputElement;
    expect(input.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /Tampilkan kata sandi/i }));
    expect(input.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: /Sembunyikan kata sandi/i }));
    expect(input.type).toBe('password');
  });

  it('toggles password visibility on admin back-office login form (/admin-gateway-internal)', () => {
    render(<AdminLoginForm />);

    const input = screen.getByPlaceholderText('••••••••••••') as HTMLInputElement;
    expect(input.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /Tampilkan kata sandi/i }));
    expect(input.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: /Sembunyikan kata sandi/i }));
    expect(input.type).toBe('password');
  });
});
