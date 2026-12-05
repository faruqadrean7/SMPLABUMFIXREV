import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { humasApi } from '@/features/humas/humas-api';

describe('Modul 11 Humas API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /humas/social-posts and POST /humas/activity-docs', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'sp-1',
            platform: 'instagram',
            title: 'Info PPDB',
            scheduled_date: '2026-12-10',
            status: 'terjadwal',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'ad-1',
            activity_name: 'Upacara Hari Guru',
            category: 'kegiatan_sekolah',
            activity_date: '2026-11-25',
            status: 'dipublikasikan',
          },
        },
      });

    const post = await humasApi.createSocialPost({
      platform: 'instagram',
      title: 'Info PPDB',
      scheduled_date: '2026-12-10',
    });
    const doc = await humasApi.createActivityDoc({
      activity_name: 'Upacara Hari Guru',
      activity_date: '2026-11-25',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(post.platform).toBe('instagram');
    expect(doc.activity_name).toBe('Upacara Hari Guru');
  });

  it('calls POST /humas/parent-broadcasts and POST /humas/partnerships', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'pb-1',
            title: 'Edaran Libur',
            channel: 'portal_wali',
            target_audience: 'Semua Orang Tua',
            message_body: 'Informasi libur semester.',
            sent_date: '2026-12-20',
            status: 'terkirim',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'pt-1',
            partner_name: 'Mitra Industri',
            partner_type: 'industri',
            status: 'active',
          },
        },
      });

    const broadcast = await humasApi.createParentBroadcast({
      title: 'Edaran Libur',
      channel: 'portal_wali',
      message_body: 'Informasi libur semester.',
      sent_date: '2026-12-20',
    });
    const partner = await humasApi.createPartnership({
      partner_name: 'Mitra Industri',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(broadcast.channel).toBe('portal_wali');
    expect(partner.partner_name).toBe('Mitra Industri');
  });
});
