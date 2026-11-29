import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import StudentKonselingPage from '@/app/(portal)/portal/siswa/konseling/page';
import * as studentDataModule from '@/lib/use-student-data';

vi.mock('@/lib/use-student-data', () => ({
  useCounselingRequests: vi.fn(),
  useCreateCounselingRequest: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}));

describe('BATCH1: Formulir Pengaduan Konseling Siswa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(studentDataModule, 'useCounselingRequests').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
  });

  it('mengarahkan link Formulir Pengaduan Aman ke route internal /lapor tanpa localhost', () => {
    const { container } = render(<StudentKonselingPage />);
    const link = screen.getByRole('link', { name: /Buka Formulir Pengaduan Aman/i });

    expect(link).toHaveAttribute('href', '/lapor');
    expect(container.innerHTML).not.toContain('localhost:3000');
    expect(container.innerHTML).not.toContain('aspirasi.html');
  });
});
