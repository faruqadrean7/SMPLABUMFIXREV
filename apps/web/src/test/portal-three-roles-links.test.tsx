import React from 'react';
import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import StudentP5Page from '@/app/(portal)/portal/siswa/p5/page';
import * as studentData from '@/lib/use-student-data';

describe('Verifikasi Tautan & Render 3 Portal (Guru, Siswa, Ortu)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('memastikan tidak ada href /guru/* atau /siswa/* tanpa prefix /portal di seluruh halaman portal', () => {
    const portalRoot = path.resolve(process.cwd(), 'src/app/(portal)/portal');
    const filesToCheck = [
      'guru/jadwal/page.tsx',
      'siswa/p5/page.tsx',
      'siswa/ppi/page.tsx',
      'siswa/hafalan/page.tsx',
      'siswa/cambridge/page.tsx',
      'siswa/cbt/page.tsx',
    ];

    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(portalRoot, rel), 'utf-8');
      expect(content).not.toMatch(/href=["']\/(guru|siswa|ortu)\//);
    }

    const jadwalContent = fs.readFileSync(path.join(portalRoot, 'guru/jadwal/page.tsx'), 'utf-8');
    expect(jadwalContent).toContain('href="/portal/guru/jurnal"');

    const cbtContent = fs.readFileSync(path.join(portalRoot, 'siswa/cbt/page.tsx'), 'utf-8');
    expect(cbtContent).toContain('href="/portal/siswa/nilai"');
  });

  it('merender halaman /portal/siswa/p5 dengan tautan kembali ke /portal/siswa/dashboard', () => {
    vi.spyOn(studentData, 'useStudentDashboard').mockReturnValue({
      data: {
        id: 'stu-1',
        name: 'Citra Fiktif',
        programType: 'reguler',
        programProfile: {
          p5_project: { title: 'Kearifan Lokal', theme: 'Bhinneka', phase: 'Aksi', group_name: 'Kelompok 1', deadline: '2026-12-20' },
          ekskul: [],
        },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);

    render(<StudentP5Page />);
    const backLink = screen.getByRole('link', { name: /Kembali ke Beranda/i });
    expect(backLink).toHaveAttribute('href', '/portal/siswa/dashboard');
  });
});
