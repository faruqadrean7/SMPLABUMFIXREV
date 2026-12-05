import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { absensiApi } from '@/features/absensi/absensi-api';

describe('Modul 06 Absensi API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /absensi/qr-sessions', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 'qr-1', session_code: 'QR-20261205-ABC123' } },
    });
    const res = await absensiApi.createQrSession({ title: 'Gerbang Pagi' });
    expect(res.session_code).toContain('QR-');
  });

  it('calls POST /absensi/scan-logs', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { id: 's-1', status: 'terlambat' } },
    });
    const res = await absensiApi.recordScan({ source: 'qr_code', person_name: 'Budi', late_minutes: 10 });
    expect(res.status).toBe('terlambat');
  });
});
