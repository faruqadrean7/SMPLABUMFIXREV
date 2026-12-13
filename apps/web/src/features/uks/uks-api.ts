import { apiClient } from '@/lib/api/api-client';

export interface UksSummary {
  profiles_total: number;
  periodic_checks_total: number;
  visits_total: number;
  emergency_visits_total: number;
  medicines_total: number;
  medicines_low_stock: number;
  medicines_expired_or_soon: number;
  active_referrals_total: number;
}

export interface UksStudentSummary {
  id: string;
  nis: string;
  full_name: string;
}

export interface UksStudentLookup {
  id: string;
  nis: string;
  full_name: string;
  status: string;
  class_name?: string | null;
  emergency_contact?: string | null;
  guardian_name?: string | null;
}

export interface UksHealthProfileItem {
  id: string;
  student_id: string;
  blood_type: string | null;
  height_cm: number | string | null;
  weight_kg: number | string | null;
  allergies_enc: string | null;
  medical_history_enc: string | null;
  emergency_contact: string | null;
  student?: UksStudentSummary;
}

export interface UksPeriodicCheckItem {
  id: string;
  student_id: string;
  check_date: string;
  height_cm: number | string | null;
  weight_kg: number | string | null;
  vision_status: string | null;
  dental_status: string | null;
  notes_enc: string | null;
  examiner_name: string | null;
  student?: UksStudentSummary;
}

export interface UksVisitItem {
  id: string;
  student_id: string;
  visit_date: string;
  visit_type: 'kunjungan_biasa' | 'darurat';
  complaint_enc: string | null;
  treatment_enc: string | null;
  medicine_given: string | null;
  officer_name: string | null;
  status: 'ditangani' | 'dirujuk' | 'pulang';
  student?: UksStudentSummary;
}

export interface UksMedicineItem {
  id: string;
  medicine_code: string;
  name: string;
  category: string;
  stock_qty: number;
  unit: string;
  expired_date: string | null;
  status: 'tersedia' | 'menipis' | 'kedaluwarsa';
}

export interface UksReferralItem {
  id: string;
  student_id: string;
  referral_date: string;
  destination_facility: string;
  reason_enc: string | null;
  accompanied_by: string | null;
  status: 'dirujuk' | 'selesai';
  student?: UksStudentSummary;
}

export interface UksQueryParams {
  search?: string;
  status?: string;
}

function buildQueryParams(params?: Record<string, string | undefined>): Record<string, string> | undefined {
  if (!params) return undefined;
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value.trim() !== '') {
      cleaned[key] = value.trim();
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export const uksApi = {
  async getSummary(): Promise<UksSummary> {
    const res = await apiClient.get<{ data: UksSummary }>('/uks/summary');
    return res.data.data;
  },

  async listStudentsLookup(): Promise<UksStudentLookup[]> {
    const res = await apiClient.get<{ data: UksStudentLookup[] }>('/uks/students-lookup');
    return res.data.data ?? [];
  },

  async listHealthProfiles(params?: UksQueryParams): Promise<UksHealthProfileItem[]> {
    const res = await apiClient.get<{ data: UksHealthProfileItem[] }>('/uks/health-profiles', {
      params: buildQueryParams({ search: params?.search }),
    });
    return res.data.data ?? [];
  },

  async createHealthProfile(payload: {
    student_id: string;
    blood_type?: string;
    height_cm?: number;
    weight_kg?: number;
    allergies?: string;
    medical_history?: string;
    emergency_contact?: string;
  }): Promise<UksHealthProfileItem> {
    const res = await apiClient.post<{ data: UksHealthProfileItem }>('/uks/health-profiles', payload);
    return res.data.data;
  },

  async updateHealthProfile(
    id: string,
    payload: {
      blood_type?: string | null;
      height_cm?: number | null;
      weight_kg?: number | null;
      allergies?: string | null;
      medical_history?: string | null;
      emergency_contact?: string | null;
    },
  ): Promise<UksHealthProfileItem> {
    const res = await apiClient.patch<{ data: UksHealthProfileItem }>(`/uks/health-profiles/${id}`, payload);
    return res.data.data;
  },

  async deleteHealthProfile(id: string): Promise<void> {
    await apiClient.delete(`/uks/health-profiles/${id}`);
  },

  async listPeriodicChecks(params?: UksQueryParams): Promise<UksPeriodicCheckItem[]> {
    const res = await apiClient.get<{ data: UksPeriodicCheckItem[] }>('/uks/periodic-checks', {
      params: buildQueryParams({ search: params?.search }),
    });
    return res.data.data ?? [];
  },

  async createPeriodicCheck(payload: {
    student_id: string;
    check_date: string;
    height_cm?: number;
    weight_kg?: number;
    vision_status?: string;
    dental_status?: string;
    notes?: string;
    examiner_name?: string;
  }): Promise<UksPeriodicCheckItem> {
    const res = await apiClient.post<{ data: UksPeriodicCheckItem }>('/uks/periodic-checks', payload);
    return res.data.data;
  },

  async updatePeriodicCheck(
    id: string,
    payload: {
      check_date?: string;
      height_cm?: number | null;
      weight_kg?: number | null;
      vision_status?: string | null;
      dental_status?: string | null;
      notes?: string | null;
      examiner_name?: string | null;
    },
  ): Promise<UksPeriodicCheckItem> {
    const res = await apiClient.patch<{ data: UksPeriodicCheckItem }>(`/uks/periodic-checks/${id}`, payload);
    return res.data.data;
  },

  async deletePeriodicCheck(id: string): Promise<void> {
    await apiClient.delete(`/uks/periodic-checks/${id}`);
  },

  async listVisits(
    visitType?: 'kunjungan_biasa' | 'darurat',
    params?: UksQueryParams,
  ): Promise<UksVisitItem[]> {
    const res = await apiClient.get<{ data: UksVisitItem[] }>('/uks/visits', {
      params: buildQueryParams({
        visit_type: visitType,
        search: params?.search,
        status: params?.status,
      }),
    });
    return res.data.data ?? [];
  },

  async createVisit(payload: {
    student_id: string;
    visit_date: string;
    visit_type?: 'kunjungan_biasa' | 'darurat';
    complaint?: string;
    treatment?: string;
    medicine_id?: string;
    medicine_given?: string;
    officer_name?: string;
    status?: 'ditangani' | 'dirujuk' | 'pulang';
  }): Promise<UksVisitItem> {
    const res = await apiClient.post<{ data: UksVisitItem }>('/uks/visits', payload);
    return res.data.data;
  },

  async updateVisit(
    id: string,
    payload: {
      visit_date?: string;
      visit_type?: 'kunjungan_biasa' | 'darurat';
      complaint?: string | null;
      treatment?: string | null;
      medicine_given?: string | null;
      officer_name?: string | null;
      status?: 'ditangani' | 'dirujuk' | 'pulang';
    },
  ): Promise<UksVisitItem> {
    const res = await apiClient.patch<{ data: UksVisitItem }>(`/uks/visits/${id}`, payload);
    return res.data.data;
  },

  async deleteVisit(id: string): Promise<void> {
    await apiClient.delete(`/uks/visits/${id}`);
  },

  async listMedicines(params?: UksQueryParams): Promise<UksMedicineItem[]> {
    const res = await apiClient.get<{ data: UksMedicineItem[] }>('/uks/medicines', {
      params: buildQueryParams({
        search: params?.search,
        status: params?.status,
      }),
    });
    return res.data.data ?? [];
  },

  async createMedicine(payload: {
    medicine_code: string;
    name: string;
    category?: string;
    stock_qty: number;
    unit?: string;
    expired_date?: string;
    status?: 'tersedia' | 'menipis' | 'kedaluwarsa';
  }): Promise<UksMedicineItem> {
    const res = await apiClient.post<{ data: UksMedicineItem }>('/uks/medicines', payload);
    return res.data.data;
  },

  async updateMedicine(
    id: string,
    payload: {
      medicine_code?: string;
      name?: string;
      category?: string;
      stock_qty?: number;
      unit?: string;
      expired_date?: string | null;
      status?: 'tersedia' | 'menipis' | 'kedaluwarsa';
    },
  ): Promise<UksMedicineItem> {
    const res = await apiClient.patch<{ data: UksMedicineItem }>(`/uks/medicines/${id}`, payload);
    return res.data.data;
  },

  async deleteMedicine(id: string): Promise<void> {
    await apiClient.delete(`/uks/medicines/${id}`);
  },

  async listReferrals(params?: UksQueryParams): Promise<UksReferralItem[]> {
    const res = await apiClient.get<{ data: UksReferralItem[] }>('/uks/referrals', {
      params: buildQueryParams({
        search: params?.search,
        status: params?.status,
      }),
    });
    return res.data.data ?? [];
  },

  async createReferral(payload: {
    student_id: string;
    referral_date: string;
    destination_facility: string;
    reason?: string;
    accompanied_by?: string;
    status?: 'dirujuk' | 'selesai';
  }): Promise<UksReferralItem> {
    const res = await apiClient.post<{ data: UksReferralItem }>('/uks/referrals', payload);
    return res.data.data;
  },

  async updateReferral(
    id: string,
    payload: {
      referral_date?: string;
      destination_facility?: string;
      reason?: string | null;
      accompanied_by?: string | null;
      status?: 'dirujuk' | 'selesai';
    },
  ): Promise<UksReferralItem> {
    const res = await apiClient.patch<{ data: UksReferralItem }>(`/uks/referrals/${id}`, payload);
    return res.data.data;
  },

  async deleteReferral(id: string): Promise<void> {
    await apiClient.delete(`/uks/referrals/${id}`);
  },
};
