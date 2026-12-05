import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { bkApi } from '@/features/bk/bk-api';

describe('Modul 09 Bimbingan Konseling (BK) API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /bk/sessions', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        data: {
          id: 'bk-s-1',
          student_id: 'stu-1',
          session_type: 'individu',
          topic: 'Pendampingan Belajar',
          session_date: '2026-12-05',
          status: 'selesai',
        },
      },
    });

    const res = await bkApi.createSession({
      student_id: 'stu-1',
      session_type: 'individu',
      topic: 'Pendampingan Belajar',
      session_notes: 'Catatan terenkripsi',
      session_date: '2026-12-05',
    });

    expect(res.topic).toBe('Pendampingan Belajar');
    expect(res.session_type).toBe('individu');
  });

  it('calls POST /bk/follow-ups and POST /bk/parent-contacts', async () => {
    const postSpy = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'bk-f-1',
            student_id: 'stu-1',
            evaluation_topic: 'Evaluasi Pekan 1',
            follow_up_date: '2026-12-10',
            status: 'dipantau',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'bk-p-1',
            student_id: 'stu-1',
            parent_name: 'Orang Tua Siswa',
            contact_channel: 'tatap_muka',
            meeting_date: '2026-12-11',
            status: 'selesai',
          },
        },
      });

    const followUp = await bkApi.createFollowUp({
      evaluation_topic: 'Evaluasi Pekan 1',
      follow_up_date: '2026-12-10',
    });
    const contact = await bkApi.createParentContact({
      parent_name: 'Orang Tua Siswa',
      contact_channel: 'tatap_muka',
      meeting_date: '2026-12-11',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(followUp.evaluation_topic).toBe('Evaluasi Pekan 1');
    expect(contact.contact_channel).toBe('tatap_muka');
  });
});
