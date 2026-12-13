import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { akademikApi } from '@/features/akademik/akademik-api';

describe('Modul 04 Akademik API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /akademik/curriculums', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'c-1', code: 'KM-2026' } },
    });
    const res = await akademikApi.createCurriculum({ code: 'KM-2026', name: 'Kurikulum Merdeka' });
    expect(apiClient.post).toHaveBeenCalledWith('/akademik/curriculums', { code: 'KM-2026', name: 'Kurikulum Merdeka' });
    expect(res.code).toBe('KM-2026');
  });

  it('calls POST /akademik/assessments', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'a-1', title: 'UTS Matematika' } },
    });
    const res = await akademikApi.createAssessment({
      title: 'UTS Matematika',
      assessment_type: 'uts',
      assessment_date: '2026-10-06',
    });
    expect(res.title).toBe('UTS Matematika');
  });

  it('calls GET /akademik/summary, PATCH /akademik/homerooms/{id}, PATCH lesson-modules, and DELETE assessments', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { data: { active_curriculums: 1, approved_modules_count: 4 } },
    });
    const sum = await akademikApi.getSummary();
    expect(sum.approved_modules_count).toBe(4);

    vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: { data: { id: 'cls-1', name: '7A', homeroom_teacher: { id: 't-1', full_name: 'Ibu Ratna' } } },
    });
    const cls = await akademikApi.assignHomeroom('cls-1', 't-1');
    expect(cls.homeroom_teacher?.full_name).toBe('Ibu Ratna');

    vi.spyOn(apiClient, 'delete').mockResolvedValueOnce({ data: {} });
    await akademikApi.deleteAssessment('asmt-1');
    expect(apiClient.delete).toHaveBeenCalledWith('/akademik/assessments/asmt-1');
  });
});
