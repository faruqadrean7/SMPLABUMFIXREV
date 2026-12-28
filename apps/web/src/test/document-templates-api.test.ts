import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '@/lib/api/api-client';
import { documentTemplatesApi } from '@/features/document-templates/document-templates-api';

describe('documentTemplatesApi (TPL-00)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches variable catalog by doc_type', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        data: {
          surat_keterangan_aktif: {
            nama_siswa: { source: 'buku_induk', example: 'Alya Contoh' },
          },
        },
      },
    } as never);

    const catalog = await documentTemplatesApi.getVariables('surat_keterangan_aktif');

    expect(getSpy).toHaveBeenCalledWith('/document-templates/variables', {
      params: { doc_type: 'surat_keterangan_aktif' },
    });
    expect(catalog.surat_keterangan_aktif.nama_siswa.example).toBe('Alya Contoh');
  });

  it('previews and reviews a template version with expected endpoints', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        data: {
          version_id: 'ver-1',
          version_number: 1,
          doc_type: 'surat_keterangan_aktif',
          is_preview: true,
          watermark: 'PRATINJAU CONTOH',
          official_number_issued: false,
          rendered_text: 'Alya Contoh',
          layout_json: {},
        },
      },
    } as never);

    const preview = await documentTemplatesApi.previewVersion('ver-1');

    expect(postSpy).toHaveBeenCalledWith('/document-template-versions/ver-1/preview');
    expect(preview.official_number_issued).toBe(false);

    await documentTemplatesApi.reviewVersion('ver-1', 'rejected', 'Perbaiki kop surat');
    expect(postSpy).toHaveBeenCalledWith('/document-template-versions/ver-1/review', {
      decision: 'rejected',
      note: 'Perbaiki kop surat',
    });
  });
});
