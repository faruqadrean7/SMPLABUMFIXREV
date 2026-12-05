import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { perpustakaanApi } from '@/features/perpustakaan/perpustakaan-api';

describe('Modul 08 Perpustakaan API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /perpustakaan/categories', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'cat-1', ddc_code: '500' } },
    });
    const res = await perpustakaanApi.createCategory({ ddc_code: '500', name: 'IPA' });
    expect(res.ddc_code).toBe('500');
  });

  it('calls POST /perpustakaan/ebooks', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'eb-1', title: 'E-Book IPA' } },
    });
    const res = await perpustakaanApi.createEbook({ title: 'E-Book IPA' });
    expect(res.title).toBe('E-Book IPA');
  });
});
