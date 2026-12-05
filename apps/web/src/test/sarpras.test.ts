import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { sarprasApi } from '@/features/sarpras/sarpras-api';

describe('Modul 07 Sarpras API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /sarpras/rooms', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'r-1', code: 'LAB-01' } },
    });
    const res = await sarprasApi.createRoom({ code: 'LAB-01', name: 'Lab IPA', room_type: 'laboratorium' });
    expect(res.code).toBe('LAB-01');
  });

  it('calls POST /sarpras/loans', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'l-1', status: 'dipinjam' } },
    });
    const res = await sarprasApi.createLoan({ asset_name: 'Proyektor', borrower_name: 'Budi', loan_date: '2026-12-05' });
    expect(res.status).toBe('dipinjam');
  });
});
