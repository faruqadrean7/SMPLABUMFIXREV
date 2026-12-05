import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { digitalLearningApi } from '@/features/digital-learning/digital-learning-api';

describe('Modul 14 Digital Learning API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /digital-learning/videos and POST /digital-learning/discussions', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'vid-1',
            title: 'Video Aljabar',
            grade_level: 'Kelas VII',
            video_url: 'https://youtube.com/watch?v=123',
            duration_minutes: 15,
            status: 'dipublikasikan',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'disc-1',
            topic: 'Diskusi Aljabar',
            audience_role: 'semua',
            message_body: 'Silakan bertanya.',
            status: 'aktif',
          },
        },
      });

    const video = await digitalLearningApi.createVideo({
      title: 'Video Aljabar',
      video_url: 'https://youtube.com/watch?v=123',
    });
    const disc = await digitalLearningApi.createDiscussion({
      topic: 'Diskusi Aljabar',
      message_body: 'Silakan bertanya.',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(video.title).toBe('Video Aljabar');
    expect(disc.topic).toBe('Diskusi Aljabar');
  });
});
