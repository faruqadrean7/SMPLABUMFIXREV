import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { kesiswaanApi } from '@/features/kesiswaan/kesiswaan-api';

describe('Modul 03 Kesiswaan API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /kesiswaan/promote', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'cs-1' } },
    });
    const res = await kesiswaanApi.promoteStudent({ student_id: 's-1', target_class_id: 'c-1' });
    expect(apiClient.post).toHaveBeenCalledWith('/kesiswaan/promote', { student_id: 's-1', target_class_id: 'c-1' });
    expect(res.id).toBe('cs-1');
  });

  it('calls POST /kesiswaan/graduate', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'al-1', graduation_year: 2027 } },
    });
    const res = await kesiswaanApi.graduateStudent({ student_id: 's-1', graduation_year: 2027 });
    expect(res.graduation_year).toBe(2027);
  });

  it('calls POST /kesiswaan/mutations', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'm-1', mutation_type: 'keluar' } },
    });
    const res = await kesiswaanApi.createMutation({
      student_id: 's-1',
      mutation_type: 'keluar',
      mutation_date: '2026-12-05',
      origin_or_target_school: 'SMPN 1 Malang',
    });
    expect(res.mutation_type).toBe('keluar');
  });
});
