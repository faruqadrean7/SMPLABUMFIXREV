import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as StudentDataHooks from '@/lib/use-student-data';
import StudentTugasPage from '@/app/(portal)/portal/siswa/tugas/page';
import { lmsApi } from '@/lib/lms-api';
import { apiClient } from '@/lib/api/api-client';
import { academicApi } from '@/features/academic/academic-api';

vi.mock('@/components/ui/toast', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

describe('Perbaikan Celah Portal Guru & Siswa (Data Siswa, LMS, Modul Ajar)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lmsApi.getStudentRoster meneruskan field nyata nisn, gender, parentName, parentPhone, attendanceRate, totalPoints tanpa fabrikasi', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        data: [
          {
            studentId: 'stu-1',
            studentName: 'Ahmad Fauzi',
            nis: '26001',
            nisn: '0099000001',
            gender: 'L',
            parentName: 'Hendra Fauzi',
            parentPhone: '081234567890',
            attendanceRate: 95.5,
            totalPoints: 20,
            programType: 'reguler',
          },
          {
            studentId: 'stu-2',
            studentName: 'Siti Aminah',
            nis: '26002',
            nisn: '',
            gender: 'P',
            parentName: null,
            parentPhone: null,
            attendanceRate: null,
            totalPoints: 0,
            programType: 'reguler',
          },
        ],
      },
    } as never);

    const result = await lmsApi.getStudentRoster('cls-7a');

    expect(getSpy).toHaveBeenCalledWith('/me/teacher/classes/cls-7a/students');
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: 'stu-1',
      name: 'Ahmad Fauzi',
      nis: '26001',
      nisn: '0099000001',
      gender: 'L',
      parentName: 'Hendra Fauzi',
      parentPhone: '081234567890',
      attendanceRate: 95.5,
      totalPoints: 20,
    });
    expect(result[1].parentName).toBeNull();
    expect(result[1].attendanceRate).toBeNull();
  });

  it('lmsApi.toggleAssignmentLock memanggil PATCH /me/teacher/assignments/{id}/lock dengan status is_locked', async () => {
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { id: 'assign-1', is_locked: true } },
    } as never);

    const res = await lmsApi.toggleAssignmentLock('assign-1', true);

    expect(patchSpy).toHaveBeenCalledWith('/me/teacher/assignments/assign-1/lock', {
      is_locked: true,
    });
    expect(res.is_locked).toBe(true);
  });

  it('Portal Siswa Tab Modul Ajar memanggil academicApi.getFileUrl saat file privat memiliki url null', async () => {
    vi.spyOn(StudentDataHooks, 'useStudentTasks').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);

    vi.spyOn(StudentDataHooks, 'useSubmitTask').mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as never);

    vi.spyOn(StudentDataHooks, 'useTeachingMaterials').mockReturnValue({
      data: [
        {
          id: 'mat-1',
          title: 'Modul Aljabar Linear',
          description: 'Materi inti kelas 7.',
          material_type: 'modul',
          version: 2,
          subject: { id: 'sub-1', name: 'Matematika', code: 'MTK-7' },
          file: {
            id: 'file-private-99',
            object_key: 'materials/modul-aljabar.pdf',
            url: null,
          },
        },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);

    const getFileUrlSpy = vi.spyOn(academicApi, 'getFileUrl').mockResolvedValueOnce({
      url: 'https://storage.local/signed-modul-aljabar.pdf',
      expires_at: '2026-12-12T15:00:00Z',
    });
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <StudentTugasPage />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByText(/Modul Ajar \(1\)/i));
    fireEvent.click(screen.getByText(/Unduh PDF/i));

    await waitFor(() => {
      expect(getFileUrlSpy).toHaveBeenCalledWith('file-private-99');
      expect(openSpy).toHaveBeenCalledWith(
        'https://storage.local/signed-modul-aljabar.pdf',
        '_blank',
        'noopener,noreferrer'
      );
    });
  });
});
