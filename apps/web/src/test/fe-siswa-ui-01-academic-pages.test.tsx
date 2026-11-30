import React from 'react';
import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as StudentDataHooks from '@/lib/use-student-data';
import SiswaNilaiPage from '@/app/(portal)/portal/siswa/nilai/page';

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'stu-user-1', username: 'siswa1', full_name: 'Nadia Siswa', roles: ['student'] },
    isAuthenticated: true,
    isLoading: false,
    hasRole: (role: string | string[]) =>
      (Array.isArray(role) ? role : [role]).includes('student'),
  }),
}));

const pagesDir = path.resolve(__dirname, '../app/(portal)/portal/siswa');
const readPage = (p: string) => fs.readFileSync(path.join(pagesDir, p), 'utf8');

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('FE-SISWA-UI-01: academic pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(StudentDataHooks, 'useStudentDashboard').mockReturnValue({
      data: { programType: 'reguler', programProfile: {} },
      isLoading: false,
      isError: false,
    } as any);
  });

  it('FE-SISWA-UI-01-nilai: renders the playful page header and empty grade summary', () => {
    vi.spyOn(StudentDataHooks, 'useStudentGrades').mockReturnValue({ data: [], isLoading: false, isError: false, refetch: vi.fn() } as any);
    const { getByText } = renderWithQuery(<SiswaNilaiPage />);
    expect(getByText('Nilai Kamu')).toBeTruthy();
    expect(getByText('Rata-rata nilai')).toBeTruthy();
    expect(getByText('0/0')).toBeTruthy();
  });

  it('FE-SISWA-UI-01-nilai: shows loading state while fetching grades', () => {
    vi.spyOn(StudentDataHooks, 'useStudentGrades').mockReturnValue({ data: [], isLoading: true, isError: false, refetch: vi.fn() } as any);
    const { getByText } = renderWithQuery(<SiswaNilaiPage />);
    expect(getByText('Memuat nilai kamu...')).toBeTruthy();
  });

  it('FE-SISWA-UI-01-nilai: shows mascot error state with retry on error', () => {
    const refetch = vi.fn();
    vi.spyOn(StudentDataHooks, 'useStudentGrades').mockReturnValue({ data: [], isLoading: false, isError: true, refetch } as any);
    const { getByText } = renderWithQuery(<SiswaNilaiPage />);
    const retryBtn = getByText('Coba lagi');
    expect(retryBtn).toBeTruthy();
    fireEvent.click(retryBtn);
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('FE-SISWA-UI-01-academic: tugas/jadwal/cbt use the mascot StudentError for error states', () => {
    for (const p of ['tugas/page.tsx', 'jadwal/page.tsx', 'cbt/page.tsx']) {
      const src = readPage(p);
      expect(src).toContain("from '@/features/portal/mascot/student-states'");
      expect(src).toContain('<StudentError');
      // The generic error component must no longer be imported in these pages.
      expect(src).not.toContain("from '@/components/ui/error-state'");
    }
  });
});
