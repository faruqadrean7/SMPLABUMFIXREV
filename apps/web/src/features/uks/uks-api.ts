import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface UksStudentLookup {
  id: string;
  nis: string;
  full_name: string;
  status: string;
}

export interface UksHealthProfileItem {
  id: string;
  student_id: string;
  blood_type?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  allergies_enc?: string | null;
  medical_history_enc?: string | null;
  emergency_contact?: string | null;
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface UksPeriodicCheckItem {
  id: string;
  student_id: string;
  check_date: string;
  height_cm?: number | null;
  weight_kg?: number | null;
  vision_status?: string | null;
  dental_status?: string | null;
  notes_enc?: string | null;
  examiner_name?: string | null;
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface UksVisitItem {
  id: string;
  student_id: string;
  visit_date: string;
  visit_type: 'kunjungan_biasa' | 'darurat';
  complaint_enc?: string | null;
  treatment_enc?: string | null;
  medicine_given?: string | null;
  officer_name?: string | null;
  status: 'ditangani' | 'dirujuk' | 'pulang';
  student?: { id: string; nis: string; full_name: string } | null;
}

export interface UksMedicineItem {
  id: string;
  medicine_code: string;
  name: string;
  category: string;
  stock_qty: number;
  unit: string;
  expired_date?: string | null;
  status: 'tersedia' | 'menipis' | 'kedaluwarsa';
}

export interface UksReferralItem {
  id: string;
  student_id: string;
  referral_date: string;
  destination_facility: string;
  reason_enc?: string | null;
  accompanied_by?: string | null;
  status: 'dirujuk' | 'selesai';
  student?: { id: string; nis: string; full_name: string } | null;
}

export const uksApi = {
  async listStudentsLookup(): Promise<UksStudentLookup[]> {
    const res = await apiClient.get<ApiResponse<UksStudentLookup[]>>('/uks/students-lookup');
    return res.data.data ?? [];
  },

  async listHealthProfiles(): Promise<UksHealthProfileItem[]> {
    const res = await apiClient.get<{ data: UksHealthProfileItem[] }>('/uks/health-profiles');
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
    const res = await apiClient.post<ApiResponse<UksHealthProfileItem>>('/uks/health-profiles', payload);
    return res.data.data;
  },

  async listPeriodicChecks(): Promise<UksPeriodicCheckItem[]> {
    const res = await apiClient.get<{ data: UksPeriodicCheckItem[] }>('/uks/periodic-checks');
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
  }): Promise<UksPeriodicCheckItem> {
    const res = await apiClient.post<ApiResponse<UksPeriodicCheckItem>>('/uks/periodic-checks', payload);
    return res.data.data;
  },

  async listVisits(visitType?: 'kunjungan_biasa' | 'darurat'): Promise<UksVisitItem[]> {
    const res = await apiClient.get<{ data: UksVisitItem[] }>('/uks/visits', {
      params: visitType ? { visit_type: visitType } : undefined,
    });
    return res.data.data ?? [];
  },

  async createVisit(payload: {
    student_id: string;
    visit_date: string;
    visit_type: 'kunjungan_biasa' | 'darurat';
    complaint?: string;
    treatment?: string;
    medicine_given?: string;
    status?: 'ditangani' | 'dirujuk' | 'pulang';
  }): Promise<UksVisitItem> {
    const res = await apiClient.post<ApiResponse<UksVisitItem>>('/uks/visits', payload);
    return res.data.data;
  },

  async listMedicines(): Promise<UksMedicineItem[]> {
    const res = await apiClient.get<{ data: UksMedicineItem[] }>('/uks/medicines');
    return res.data.data ?? [];
  },

  async createMedicine(payload: {
    medicine_code: string;
    name: string;
    category?: string;
    stock_qty: number;
    unit?: string;
    expired_date?: string;
  }): Promise<UksMedicineItem> {
    const res = await apiClient.post<ApiResponse<UksMedicineItem>>('/uks/medicines', payload);
    return res.data.data;
  },

  async listReferrals(): Promise<UksReferralItem[]> {
    const res = await apiClient.get<{ data: UksReferralItem[] }>('/uks/referrals');
    return res.data.data ?? [];
  },

  async createReferral(payload: {
    student_id: string;
    referral_date: string;
    destination_facility: string;
    reason?: string;
    accompanied_by?: string;
  }): Promise<UksReferralItem> {
    const res = await apiClient.post<ApiResponse<UksReferralItem>>('/uks/referrals', payload);
    return res.data.data;
  },
};
