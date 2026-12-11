import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AcademicProgramDetailView } from '@/features/public-site/components/AcademicProgramDetailView';
import {
  ACADEMIC_PROGRAMS,
  getAcademicProgramBySlug,
} from '@/features/public-site/content/academic';

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('Academic Program Detail Pages (Reguler, ICP, Tahfiz, Inklusi)', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: null }),
    }) as unknown as typeof fetch;
  });

  it('menormalisasi slug tahfiz dan tahfidz ke Program Tahfiz', () => {
    const byTahfiz = getAcademicProgramBySlug('tahfiz');
    const byTahfidz = getAcademicProgramBySlug('tahfidz');

    expect(byTahfiz?.slug).toBe('tahfiz');
    expect(byTahfidz?.slug).toBe('tahfiz');
    expect(byTahfiz?.name).toBe('Program Tahfiz');
    expect(getAcademicProgramBySlug('tidak-ada')).toBeNull();
  });

  it.each([
    {
      slug: 'reguler',
      expectedTitle: 'Program Reguler',
      expectedHighlight: /EDUI \(Edukasi Dunia Usaha dan Industri\)/i,
      expectedPpdbHref: '/ppdb/daftar?program=reguler',
    },
    {
      slug: 'icp',
      expectedTitle: 'ICP (International Class Program)',
      expectedHighlight: /English Fun Adventure \(EFA\)/i,
      expectedPpdbHref: '/ppdb/daftar?program=icp',
    },
    {
      slug: 'tahfiz',
      expectedTitle: 'Program Tahfiz',
      expectedHighlight: /Uji Publik \(Wisuda Tahfiz\)/i,
      expectedPpdbHref: '/ppdb/daftar?program=tahfidz',
    },
    {
      slug: 'inklusi',
      expectedTitle: 'Program Pendidikan Inklusi',
      expectedHighlight: /Program Pembelajaran Individual \(PPI\)/i,
      expectedPpdbHref: '/ppdb/daftar?program=inklusi',
    },
  ])(
    'merender laman penjelasan rinci untuk $slug lengkap dengan tautan daftar SPMB',
    ({ slug, expectedTitle, expectedHighlight, expectedPpdbHref }) => {
      const program = ACADEMIC_PROGRAMS.find((item) => item.slug === slug);
      expect(program).toBeDefined();

      renderWithClient(<AcademicProgramDetailView program={program!} />);

      expect(screen.getByRole('heading', { level: 1, name: expectedTitle })).toBeInTheDocument();
      expect(screen.getAllByText(expectedHighlight).length).toBeGreaterThan(0);
      expect(screen.getByText(/Sistem Evaluasi & Pelaporan Belajar/i)).toBeInTheDocument();
      expect(screen.getByText(/Capaian & Profil Kompetensi Murid/i)).toBeInTheDocument();

      const registerLinks = screen.getAllByRole('link', { name: /Daftar Program/i });
      expect(registerLinks.some((el) => el.getAttribute('href') === expectedPpdbHref)).toBe(true);
    }
  );
});
