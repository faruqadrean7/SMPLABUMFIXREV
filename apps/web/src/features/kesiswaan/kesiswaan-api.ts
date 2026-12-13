import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface KesiswaanClassLookup {
  id: string;
  name: string;
  grade_level_id?: string;
  academic_year_id?: string;
  capacity?: number;
  academic_year?: { id: string; name: string } | null;
  homeroom_teacher?: { id: string; full_name: string } | null;
}

export interface KesiswaanAcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface KesiswaanGuardianSummary {
  id: string;
  full_name: string;
  phone?: string | null;
  whatsapp_number?: string | null;
  occupation?: string | null;
  income_range?: string | null;
  education?: string | null;
  pivot?: {
    relationship?: string;
    is_primary?: boolean;
  };
}

export interface KesiswaanStudentSummary {
  id: string;
  school_id?: string | null;
  nis: string;
  nisn: string;
  full_name: string;
  gender?: string;
  birth_place?: string;
  birth_date?: string;
  photo_file_id?: string | null;
  status: string;
  entry_date?: string;
  address?: string | null;
  rt_rw?: string | null;
  dusun?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  living_with?: string | null;
  distance_km?: number | string | null;
  travel_time_minutes?: number | null;
  transportation_mode?: string | null;
  child_order?: number | null;
  siblings_count?: number | null;
  orphan_status?: string | null;
  origin_school_name?: string | null;
  origin_school_npsn?: string | null;
  origin_school_address?: string | null;
  sd_study_duration_years?: number | null;
  ijazah_number?: string | null;
  skhun_number?: string | null;
  graduation_year?: number | null;
  graduation_destination?: string | null;
  guardians?: KesiswaanGuardianSummary[];
  active_classes?: Array<{ id: string; name: string; academic_year_id?: string }>;
}

export interface KesiswaanClassHistory {
  id: string;
  class_id: string;
  student_id: string;
  joined_at: string;
  left_at?: string | null;
  student?: { id: string; nis: string; nisn?: string; full_name: string; status?: string } | null;
  class?: {
    id: string;
    name: string;
    academic_year?: { id: string; name: string } | null;
    homeroom_teacher?: { id: string; full_name: string } | null;
  } | null;
}

export interface KesiswaanMutationRecord {
  id: string;
  student_id: string;
  mutation_type: 'masuk' | 'keluar';
  mutation_date: string;
  origin_or_target_school: string;
  sk_number?: string | null;
  reason?: string | null;
  status: 'diproses' | 'selesai';
  student?: { id: string; nis: string; nisn?: string; full_name: string } | null;
}

export interface KesiswaanScholarshipRecord {
  id: string;
  student_id: string;
  program_name: string;
  provider?: string | null;
  academic_year_label?: string | null;
  amount: number | string;
  status: 'aktif' | 'selesai';
  notes?: string | null;
  student?: { id: string; nis: string; nisn?: string; full_name: string } | null;
}

export interface KesiswaanOrganizationRecord {
  id: string;
  student_id: string;
  organization_name: string;
  position: string;
  period_label?: string | null;
  status: 'aktif' | 'purna';
  student?: {
    id: string;
    nis: string;
    nisn?: string;
    full_name: string;
    active_classes?: Array<{ id: string; name: string }>;
  } | null;
}

export interface KesiswaanAlumniRecord {
  id: string;
  student_id: string;
  graduation_year: number;
  current_status: string;
  next_institution?: string | null;
  study_program?: string | null;
  occupation?: string | null;
  company_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  student?: {
    id: string;
    nis: string;
    nisn?: string;
    full_name: string;
    ijazah_number?: string | null;
  } | null;
}

export interface KesiswaanSummaryStats {
  total_students: number;
  active_students: number;
  graduated_students: number;
  mutated_students: number;
  students_with_photo: number;
  students_with_guardian: number;
  active_scholarships: number;
  active_organizations: number;
  alumni_count: number;
}

export interface PromotionPreviewItem {
  student_id: string;
  nis: string;
  full_name: string;
  source_class_id: string;
  source_class_name: string;
  action: 'promote' | 'retain' | 'graduate';
  target_class_id?: string | null;
  target_class_name?: string | null;
}

export interface PromotionPreviewResponse {
  summary: {
    total_students: number;
    promote_count: number;
    retain_count: number;
    graduate_count: number;
  };
  items: PromotionPreviewItem[];
  warnings?: string[];
}

export const kesiswaanApi = {
  async getSummary(): Promise<KesiswaanSummaryStats> {
    const res = await apiClient.get<ApiResponse<KesiswaanSummaryStats>>('/kesiswaan/summary');
    return res.data.data;
  },

  async listAcademicYearsLookup(): Promise<KesiswaanAcademicYear[]> {
    const res = await apiClient.get<ApiResponse<KesiswaanAcademicYear[]>>('/kesiswaan/academic-years-lookup');
    return res.data.data ?? [];
  },

  async listStudentsLookup(search?: string): Promise<KesiswaanStudentSummary[]> {
    const res = await apiClient.get<ApiResponse<KesiswaanStudentSummary[]>>('/kesiswaan/students-lookup', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async updateStudentProfile(
    id: string,
    payload: Partial<
      Pick<
        KesiswaanStudentSummary,
        | 'address'
        | 'rt_rw'
        | 'dusun'
        | 'village'
        | 'district'
        | 'city'
        | 'province'
        | 'postal_code'
        | 'phone'
        | 'whatsapp_number'
        | 'living_with'
        | 'distance_km'
        | 'travel_time_minutes'
        | 'transportation_mode'
        | 'child_order'
        | 'siblings_count'
        | 'orphan_status'
        | 'origin_school_name'
        | 'origin_school_npsn'
        | 'origin_school_address'
        | 'sd_study_duration_years'
        | 'ijazah_number'
        | 'skhun_number'
      >
    >
  ): Promise<KesiswaanStudentSummary> {
    const res = await apiClient.patch<ApiResponse<KesiswaanStudentSummary>>(`/kesiswaan/students/${id}/profile`, payload);
    return res.data.data;
  },

  async downloadStudentCardPdf(studentId: string): Promise<Blob> {
    const res = await apiClient.get<Blob>(`/kesiswaan/students/${studentId}/card-pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async listClassesLookup(): Promise<KesiswaanClassLookup[]> {
    const res = await apiClient.get<ApiResponse<KesiswaanClassLookup[]>>('/kesiswaan/classes-lookup');
    return res.data.data ?? [];
  },

  async listClassHistories(search?: string): Promise<KesiswaanClassHistory[]> {
    const res = await apiClient.get<ApiResponse<KesiswaanClassHistory[]>>('/kesiswaan/class-histories', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async promoteStudent(payload: { student_id: string; target_class_id: string; joined_at?: string }): Promise<KesiswaanClassHistory> {
    const res = await apiClient.post<ApiResponse<KesiswaanClassHistory>>('/kesiswaan/promote', payload);
    return res.data.data;
  },

  async previewMassPromotion(payload: {
    source_academic_year_id: string;
    source_class_id?: string;
    default_target_class_id?: string;
  }): Promise<PromotionPreviewResponse> {
    const res = await apiClient.post<ApiResponse<PromotionPreviewResponse>>('/promotions/preview', payload);
    return res.data.data;
  },

  async executeMassPromotion(payload: {
    source_academic_year_id: string;
    effective_date: string;
    promotions: Array<{ student_id: string; action: 'promote' | 'retain' | 'graduate'; target_class_id?: string | null }>;
  }): Promise<unknown> {
    const res = await apiClient.post<ApiResponse<unknown>>('/promotions/execute', payload);
    return res.data.data;
  },

  async graduateStudent(payload: {
    student_id: string;
    graduation_year?: number;
    graduated_at?: string;
    next_institution?: string;
    study_program?: string;
    ijazah_number?: string;
    current_status?: string;
  }): Promise<KesiswaanAlumniRecord> {
    const res = await apiClient.post<ApiResponse<KesiswaanAlumniRecord>>('/kesiswaan/graduate', payload);
    return res.data.data;
  },

  async listAlumni(search?: string, graduationYear?: number): Promise<KesiswaanAlumniRecord[]> {
    const params: Record<string, string | number> = {};
    if (search) params.search = search;
    if (graduationYear) params.graduation_year = graduationYear;
    const res = await apiClient.get<ApiResponse<KesiswaanAlumniRecord[]>>('/kesiswaan/alumni', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async updateAlumni(
    id: string,
    payload: Partial<
      Pick<
        KesiswaanAlumniRecord,
        'graduation_year' | 'current_status' | 'next_institution' | 'study_program' | 'occupation' | 'company_name' | 'phone' | 'email' | 'address'
      >
    >
  ): Promise<KesiswaanAlumniRecord> {
    const res = await apiClient.patch<ApiResponse<KesiswaanAlumniRecord>>(`/kesiswaan/alumni/${id}`, payload);
    return res.data.data;
  },

  async deleteAlumni(id: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/alumni/${id}`);
  },

  async listMutations(search?: string, mutationType?: 'masuk' | 'keluar'): Promise<KesiswaanMutationRecord[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (mutationType) params.mutation_type = mutationType;
    const res = await apiClient.get<{ data: KesiswaanMutationRecord[] }>('/kesiswaan/mutations', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createMutation(payload: {
    student_id: string;
    mutation_type: 'masuk' | 'keluar';
    mutation_date: string;
    origin_or_target_school: string;
    sk_number?: string;
    reason?: string;
    status?: 'diproses' | 'selesai';
  }): Promise<KesiswaanMutationRecord> {
    const res = await apiClient.post<ApiResponse<KesiswaanMutationRecord>>('/kesiswaan/mutations', payload);
    return res.data.data;
  },

  async updateMutation(
    id: string,
    payload: Partial<Omit<KesiswaanMutationRecord, 'id' | 'student_id' | 'student'>>
  ): Promise<KesiswaanMutationRecord> {
    const res = await apiClient.patch<ApiResponse<KesiswaanMutationRecord>>(`/kesiswaan/mutations/${id}`, payload);
    return res.data.data;
  },

  async deleteMutation(id: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/mutations/${id}`);
  },

  async listScholarships(search?: string): Promise<KesiswaanScholarshipRecord[]> {
    const res = await apiClient.get<{ data: KesiswaanScholarshipRecord[] }>('/kesiswaan/scholarships', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createScholarship(payload: {
    student_id: string;
    program_name: string;
    provider?: string;
    academic_year_label?: string;
    amount?: number;
    status?: 'aktif' | 'selesai';
    notes?: string;
  }): Promise<KesiswaanScholarshipRecord> {
    const res = await apiClient.post<ApiResponse<KesiswaanScholarshipRecord>>('/kesiswaan/scholarships', payload);
    return res.data.data;
  },

  async updateScholarship(
    id: string,
    payload: Partial<Omit<KesiswaanScholarshipRecord, 'id' | 'student_id' | 'student'>>
  ): Promise<KesiswaanScholarshipRecord> {
    const res = await apiClient.patch<ApiResponse<KesiswaanScholarshipRecord>>(`/kesiswaan/scholarships/${id}`, payload);
    return res.data.data;
  },

  async deleteScholarship(id: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/scholarships/${id}`);
  },

  async listOrganizations(search?: string): Promise<KesiswaanOrganizationRecord[]> {
    const res = await apiClient.get<{ data: KesiswaanOrganizationRecord[] }>('/kesiswaan/organizations', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createOrganization(payload: {
    student_id: string;
    organization_name?: string;
    position: string;
    period_label?: string;
    status?: 'aktif' | 'purna';
  }): Promise<KesiswaanOrganizationRecord> {
    const res = await apiClient.post<ApiResponse<KesiswaanOrganizationRecord>>('/kesiswaan/organizations', payload);
    return res.data.data;
  },

  async updateOrganization(
    id: string,
    payload: Partial<Omit<KesiswaanOrganizationRecord, 'id' | 'student_id' | 'student'>>
  ): Promise<KesiswaanOrganizationRecord> {
    const res = await apiClient.patch<ApiResponse<KesiswaanOrganizationRecord>>(`/kesiswaan/organizations/${id}`, payload);
    return res.data.data;
  },

  async deleteOrganization(id: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/organizations/${id}`);
  },

  async listFamilies(search?: string): Promise<KesiswaanStudentSummary[]> {
    const res = await apiClient.get<ApiResponse<KesiswaanStudentSummary[]>>('/kesiswaan/families', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createFamily(payload: {
    student_id: string;
    guardian_name: string;
    relationship: 'ayah' | 'ibu' | 'wali';
    phone?: string;
    whatsapp_number?: string;
    occupation?: string;
    income_range?: string;
    education?: string;
    is_primary?: boolean;
    child_order?: number;
    siblings_count?: number;
    orphan_status?: string;
    living_with?: string;
  }): Promise<KesiswaanStudentSummary> {
    const res = await apiClient.post<ApiResponse<KesiswaanStudentSummary>>('/kesiswaan/families', payload);
    return res.data.data;
  },

  async updateFamilyGuardian(
    studentId: string,
    guardianId: string,
    payload: {
      guardian_name?: string;
      relationship?: 'ayah' | 'ibu' | 'wali';
      phone?: string;
      whatsapp_number?: string;
      occupation?: string;
      income_range?: string;
      education?: string;
      is_primary?: boolean;
      child_order?: number;
      siblings_count?: number;
      orphan_status?: string;
      living_with?: string;
    }
  ): Promise<KesiswaanStudentSummary> {
    const res = await apiClient.patch<ApiResponse<KesiswaanStudentSummary>>(
      `/kesiswaan/families/${studentId}/guardians/${guardianId}`,
      payload
    );
    return res.data.data;
  },

  async deleteFamilyGuardian(studentId: string, guardianId: string): Promise<void> {
    await apiClient.delete(`/kesiswaan/families/${studentId}/guardians/${guardianId}`);
  },
};
