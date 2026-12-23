import { apiClient } from '@/lib/api/api-client';
import { ApiResponse, PaginatedResponse } from '@/types/api';
import {
  StudentItem,
  StudentFormValues,
  StudentStatus,
  ChangeStudentStatusFormValues,
  StatusHistoryItem,
  BukuIndukData,
} from '@/types/master';

export interface StudentListParams {
  page?: number;
  limit?: number;
  q?: string;
  status?: StudentStatus;
  class_id?: string;
  without_class?: boolean;
  academic_year_id?: string;
  gender?: 'L' | 'P';
  birth_month?: number;
  birth_year?: number;
  entry_year?: number;
  religion?: string;
  program_type?: string;
  living_with?: string;
  has_account?: 'true' | 'false' | '';
  region_scope?: 'dalam_kota' | 'luar_kota';
  city?: string;
  district?: string;
  village?: string;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

function buildStudentQueryParams(params?: StudentListParams) {
  return {
    page: params?.page || 1,
    limit: params?.limit || 20,
    q: params?.q || undefined,
    status: params?.status || undefined,
    class_id: params?.class_id || undefined,
    without_class: params?.without_class ? true : undefined,
    academic_year_id: params?.academic_year_id || undefined,
    gender: params?.gender || undefined,
    birth_month: params?.birth_month || undefined,
    birth_year: params?.birth_year || undefined,
    entry_year: params?.entry_year || undefined,
    religion: params?.religion || undefined,
    program_type: params?.program_type || undefined,
    living_with: params?.living_with || undefined,
    has_account: params?.has_account || undefined,
    region_scope: params?.region_scope || undefined,
    city: params?.city || undefined,
    district: params?.district || undefined,
    village: params?.village || undefined,
    sort_by: params?.sort_by || undefined,
    sort_dir: params?.sort_dir || undefined,
  };
}

export const studentsApi = {
  /**
   * Ambil daftar siswa berpaginasi dengan filter & sortir Dapodik
   */
  async list(params?: StudentListParams): Promise<PaginatedResponse<StudentItem>> {
    const res = await apiClient.get<PaginatedResponse<StudentItem>>('/students', {
      params: buildStudentQueryParams(params),
    });
    return res.data;
  },

  /**
   * Export CSV Data Siswa sesuai filter & sortir aktif (terautentikasi)
   */
  async exportCsv(params?: StudentListParams): Promise<void> {
    const query = buildStudentQueryParams(params);
    const res = await apiClient.get<Blob>('/students/export', {
      params: { ...query, page: undefined, limit: undefined },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-siswa-dapodik-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },

  /**
   * Ambil detail data siswa lengkap dengan kelas, wali, dan riwayat status
   */
  async get(id: string): Promise<StudentItem> {
    const res = await apiClient.get<ApiResponse<StudentItem>>(`/students/${id}`);
    return res.data.data;
  },

  /**
   * Daftarkan data siswa baru
   */
  async create(data: StudentFormValues): Promise<StudentItem> {
    const res = await apiClient.post<ApiResponse<StudentItem>>('/students', data);
    return res.data.data;
  },

  /**
   * Perbarui profil data siswa
   */
  async update(id: string, data: Partial<StudentFormValues>): Promise<StudentItem> {
    const payload = { ...data };
    if (!payload.nik) delete payload.nik;
    const res = await apiClient.put<ApiResponse<StudentItem>>(`/students/${id}`, payload);
    return res.data.data;
  },

  /**
   * Hapus / soft-delete data siswa
   */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/students/${id}`);
  },

  /**
   * Ubah status formal siswa (aktif, lulus, pindah, keluar)
   */
  async changeStatus(id: string, data: ChangeStudentStatusFormValues): Promise<StudentItem> {
    const res = await apiClient.post<ApiResponse<StudentItem>>(`/students/${id}/status`, data);
    return res.data.data;
  },

  /**
   * Ambil riwayat mutasi status siswa
   */
  async getStatusHistory(id: string): Promise<StatusHistoryItem[]> {
    const res = await apiClient.get<ApiResponse<StatusHistoryItem[]>>(`/students/${id}/status-history`);
    return res.data.data;
  },

  /**
   * Buka / unduh dokumen persyaratan siswa di tab baru dengan token autentikasi
   */
  async openDocument(studentId: string, documentId: string): Promise<void> {
    const res = await apiClient.get<Blob>(`/students/${studentId}/documents/${documentId}/download`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  /**
   * Ambil data terstruktur Lembar Buku Induk Siswa (Bagian A - J)
   */
  async getBukuInduk(id: string): Promise<BukuIndukData> {
    const res = await apiClient.get<ApiResponse<BukuIndukData>>(`/students/${id}/buku-induk`);
    return res.data.data;
  },

  /**
   * Unduh template CSV import siswa kelas 7/8/9 & orang tua anti-konflik
   */
  async downloadImportTemplate(): Promise<void> {
    const res = await apiClient.get<Blob>('/students/import-template', {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template-import-siswa-ortu-kelas.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },

  /**
   * Import CSV siswa (support mode=upsert anti-konflik & provision_accounts)
   */
  async importCsv(
    file: File,
    options?: { mode?: 'upsert' | 'insert_only'; provisionAccounts?: boolean }
  ): Promise<{
    success: boolean;
    total: number;
    imported: number;
    updated?: number;
    classes_assigned?: number;
    guardians_linked?: number;
    accounts_created?: number;
    credentials?: Array<{ role: string; name: string; username: string; default_password: string }>;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', options?.mode ?? 'upsert');
    formData.append('provision_accounts', options?.provisionAccounts ? '1' : '0');

    const res = await apiClient.post<ApiResponse<any>>('/students/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  /**
   * Buat akun login massal untuk siswa kelas 7/8/9 & orang tua yang belum punya akun
   */
  async batchProvisionAccounts(payload?: {
    class_id?: string;
    include_guardians?: boolean;
  }): Promise<{
    created_students: number;
    created_guardians: number;
    skipped_existing: number;
    credentials: Array<{ role: string; nis?: string; name: string; username: string; default_password: string }>;
  }> {
    const res = await apiClient.post<ApiResponse<any>>('/students/batch-accounts', payload || {});
    return res.data.data;
  },

  /**
   * Unduh / buka PDF resmi Lembar Buku Induk Siswa
   */
  async openBukuIndukPdf(id: string): Promise<void> {
    const res = await apiClient.get<Blob>(`/students/${id}/buku-induk/pdf`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  },
};
