import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { uksApi } from '@/features/uks/uks-api';

describe('Modul 12 UKS & Kesehatan API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /uks/health-profiles and POST /uks/medicines', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'hp-1',
            student_id: 'stu-1',
            blood_type: 'A',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'med-1',
            medicine_code: 'OBT-01',
            name: 'Betadine',
            category: 'obat_luar',
            stock_qty: 10,
            unit: 'botol',
            status: 'tersedia',
          },
        },
      });

    const profile = await uksApi.createHealthProfile({
      student_id: 'stu-1',
      blood_type: 'A',
    });
    const med = await uksApi.createMedicine({
      medicine_code: 'OBT-01',
      name: 'Betadine',
      stock_qty: 10,
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(profile.blood_type).toBe('A');
    expect(med.medicine_code).toBe('OBT-01');
  });

  it('calls POST /uks/visits and POST /uks/referrals', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'vis-1',
            student_id: 'stu-1',
            visit_date: '2026-12-05',
            visit_type: 'darurat',
            status: 'ditangani',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'ref-1',
            student_id: 'stu-1',
            referral_date: '2026-12-05',
            destination_facility: 'Puskesmas Klojen',
            status: 'dirujuk',
          },
        },
      });

    const visit = await uksApi.createVisit({
      student_id: 'stu-1',
      visit_date: '2026-12-05',
      visit_type: 'darurat',
    });
    const referral = await uksApi.createReferral({
      student_id: 'stu-1',
      referral_date: '2026-12-05',
      destination_facility: 'Puskesmas Klojen',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(visit.visit_type).toBe('darurat');
    expect(referral.destination_facility).toBe('Puskesmas Klojen');
  });
});
