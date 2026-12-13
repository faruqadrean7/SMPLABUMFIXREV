import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { tuApi } from '@/features/tata-usaha/tu-api';

describe('Modul 01 Tata Usaha API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls GET /tata-usaha/dashboard', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { data: { letters_in_count: 2, letters_out_count: 3, preview_next_number: '001/TU/SMP-LAB/XII/2026' } },
    });
    const res = await tuApi.getDashboard();
    expect(apiClient.get).toHaveBeenCalledWith('/tata-usaha/dashboard');
    expect(res.preview_next_number).toBe('001/TU/SMP-LAB/XII/2026');
  });

  it('calls PUT /tata-usaha/numbering-config to update formal numbering pattern', async () => {
    vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { data: { pattern: '{seq}/{code}/SMPLAB/{roman_month}/{year}' } },
    });
    const res = await tuApi.updateNumberingConfig({ pattern: '{seq}/{code}/SMPLAB/{roman_month}/{year}' });
    expect(apiClient.put).toHaveBeenCalledWith('/tata-usaha/numbering-config', {
      pattern: '{seq}/{code}/SMPLAB/{roman_month}/{year}',
    });
    expect(res.pattern).toContain('SMPLAB');
  });

  it('calls POST /tata-usaha/letters to create formal letter', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'l-1', letter_number: '001/UND/SMP-LAB/XII/2026' } },
    });
    const res = await tuApi.createLetter({
      direction: 'keluar',
      classification_code: 'UND',
      subject: 'Undangan',
      sender_or_recipient: 'Wali Murid',
      letter_date: '2026-12-05',
    });
    expect(res.letter_number).toBe('001/UND/SMP-LAB/XII/2026');
  });

  it('calls self-service /me/tu-requests and disposition PDF download endpoints', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { data: { id: 'req-99', request_no: 'TU-REQ-2026-ABCDE', status: 'diajukan' } },
    });
    const created = await tuApi.createMyServiceRequest({
      service_type: 'surat_keterangan',
      purpose: 'Pendaftaran OSN',
    });
    expect(apiClient.post).toHaveBeenCalledWith('/me/tu-requests', {
      service_type: 'surat_keterangan',
      purpose: 'Pendaftaran OSN',
    });
    expect(created.request_no).toBe('TU-REQ-2026-ABCDE');

    const mockBlob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: mockBlob });
    const pdf = await tuApi.downloadDispositionPdf('l-1');
    expect(apiClient.get).toHaveBeenCalledWith('/tata-usaha/letters/l-1/disposition-pdf', {
      responseType: 'blob',
    });
    expect(pdf).toBe(mockBlob);
  });
});
