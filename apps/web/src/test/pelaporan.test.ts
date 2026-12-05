import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { pelaporanApi } from '@/features/pelaporan/pelaporan-api';

describe('Modul 15 Pelaporan & Manajemen API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls GET /pelaporan/summary and POST /pelaporan/exports', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        data: {
          section: 'kesiswaan-akademik',
          metrics: [{ label: 'Siswa Aktif', value: 120 }],
        },
      },
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        data: {
          export_log: { id: 'exp-1', report_type: 'kesiswaan-akademik', format: 'excel', row_count: 1 },
          filename: 'laporan.csv',
          csv_content: 'Metrik,Nilai\n"Siswa Aktif","120"',
          metrics: [{ label: 'Siswa Aktif', value: 120 }],
        },
      },
    });

    const summary = await pelaporanApi.getSummary('kesiswaan-akademik');
    const exp = await pelaporanApi.createExport({ report_type: 'kesiswaan-akademik', format: 'excel' });

    expect(summary.metrics[0].value).toBe(120);
    expect(exp.export_log.format).toBe('excel');
  });
});
