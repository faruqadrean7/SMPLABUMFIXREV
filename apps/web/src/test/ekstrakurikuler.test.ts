import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { ekskulApi } from '@/features/ekstrakurikuler/ekskul-api';

describe('Modul 13 Ekstrakurikuler API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /ekskul/members, /ekskul/journals, and /ekskul/achievements', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'mem-1',
            extracurricular_id: 'ek-1',
            student_id: 'stu-1',
            role: 'ketua',
            status: 'aktif',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'jur-1',
            extracurricular_id: 'ek-1',
            session_date: '2026-12-05',
            start_time: '15:00',
            end_time: '17:00',
            activity: 'Latihan Rutin',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'ach-1',
            extracurricular_id: 'ek-1',
            student_id: 'stu-1',
            title: 'Juara 1',
            level: 'kota',
            issued_date: '2026-12-05',
          },
        },
      });

    const m = await ekskulApi.createMember({ extracurricular_id: 'ek-1', student_id: 'stu-1', role: 'ketua' });
    const j = await ekskulApi.createJournal({ extracurricular_id: 'ek-1', session_date: '2026-12-05', activity: 'Latihan Rutin' });
    const a = await ekskulApi.createAchievement({ extracurricular_id: 'ek-1', student_id: 'stu-1', title: 'Juara 1', issued_date: '2026-12-05' });

    expect(postSpy).toHaveBeenCalledTimes(3);
    expect(m.role).toBe('ketua');
    expect(j.activity).toBe('Latihan Rutin');
    expect(a.level).toBe('kota');
  });
});
