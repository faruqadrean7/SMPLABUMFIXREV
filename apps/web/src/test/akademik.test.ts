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
});
