import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { studentsApi } from '@/features/master/students-api';
import { guardiansApi } from '@/features/master/guardians-api';

describe('Master Siswa & Orang Tua Optimization API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /students/batch-accounts and GET /guardians with filters', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        data: {
          created_students: 5,
          created_guardians: 4,
          skipped_existing: 1,
          credentials: [],
        },
      },
    });
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      },
    });

    const batch = await studentsApi.batchProvisionAccounts({ include_guardians: true });
    const guardians = await guardiansApi.list({
      has_account: 'false',
      relationship: 'ayah',
      sort_by: 'students_count',
      sort_dir: 'desc',
    });

    expect(batch.created_students).toBe(5);
    expect(guardians.meta.page).toBe(1);
  });
});
