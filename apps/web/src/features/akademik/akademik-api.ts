import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface AkademikSubjectLookup {
  id: string;
  code: string;
  name: string;
}

export interface AkademikTeacherLookup {
  id: string;
  full_name: string;
  nip?: string | null;
  status?: string;
}

export interface AkademikClassLookup {
  id: string;
  name: string;
  capacity?: number;
  active_students_count?: number;
  academic_year?: { id: string; name: string } | null;
  grade_level?: { id: string; name: string } | null;
  homeroom_teacher?: { id: string; full_name: string; nip?: string | null } | null;
}

export interface AkademikTeachingAssignmentRecord {
  id: string;
  hours_per_week?: number;
  status?: string;
  teacher?: { id: string; full_name: string; nip?: string | null } | null;
  subject?: { id: string; code?: string; name: string } | null;
  class?: { id: string; name: string; academic_year?: { id: string; name: string } | null } | null;
  semester?: { id: string; name: string } | null;
}

export interface AkademikCurriculumRecord {
  id: string;
  code: string;
  name: string;
  effective_year: string;
  is_active: boolean;
  description?: string | null;
}

export interface AkademikLearningOutcomeRecord {
  id: string;
  curriculum_id?: string | null;
  subject_id?: string | null;
  code: string;
  phase: string;
  description: string;
  status: 'aktif' | 'nonaktif';
  subject?: { id: string; code?: string; name: string } | null;
  curriculum?: { id: string; code?: string; name: string } | null;
}

export interface AkademikCalendarEventRecord {
  id: string;
  title: string;
  category: 'efektif' | 'ujian' | 'libur' | 'rapor' | 'kegiatan';
  start_date: string;
  end_date?: string | null;
  semester_label?: string | null;
  description?: string | null;
}

export interface AkademikLessonModuleRecord {
  id: string;
  subject_id?: string | null;
  teacher_id?: string | null;
  title: string;
  grade_level?: string | null;
  semester_label?: string | null;
  status: 'draft' | 'disetujui';
  notes?: string | null;
  subject?: { id: string; code?: string; name: string } | null;
  teacher?: { id: string; full_name: string } | null;
}

export interface AkademikAssessmentRecord {
  id: string;
  subject_id?: string | null;
  class_id?: string | null;
  title: string;
  assessment_type: 'uts' | 'uas' | 'sumatif' | 'formatif';
  assessment_date: string;
  weight_percent: number;
  status: 'terjadwal' | 'selesai';
  subject?: { id: string; code?: string; name: string } | null;
  school_class?: { id: string; name: string } | null;
}

export interface AkademikSummaryStats {
  active_curriculums: number;
  total_curriculums: number;
  total_subjects: number;
  total_teaching_assignments: number;
  homeroom_classes: number;
  assigned_homerooms: number;
  learning_outcomes_count: number;
  calendar_events_count: number;
  approved_modules_count: number;
  draft_modules_count: number;
  scheduled_assessments_count: number;
}

export const akademikApi = {
  async getSummary(): Promise<AkademikSummaryStats> {
    const res = await apiClient.get<ApiResponse<AkademikSummaryStats>>('/akademik/summary');
    return res.data.data;
  },

  async listSubjectsLookup(): Promise<AkademikSubjectLookup[]> {
    const res = await apiClient.get<ApiResponse<AkademikSubjectLookup[]>>('/akademik/subjects-lookup');
    return res.data.data ?? [];
  },

  async listTeachersLookup(search?: string): Promise<AkademikTeacherLookup[]> {
    const res = await apiClient.get<ApiResponse<AkademikTeacherLookup[]>>('/akademik/teachers-lookup', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listClassesLookup(): Promise<AkademikClassLookup[]> {
    const res = await apiClient.get<ApiResponse<AkademikClassLookup[]>>('/akademik/classes-lookup');
    return res.data.data ?? [];
  },

  async listTeachingAssignments(search?: string): Promise<AkademikTeachingAssignmentRecord[]> {
    const res = await apiClient.get<ApiResponse<AkademikTeachingAssignmentRecord[]>>('/akademik/teaching-assignments', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listHomerooms(search?: string): Promise<AkademikClassLookup[]> {
    const res = await apiClient.get<ApiResponse<AkademikClassLookup[]>>('/akademik/homerooms', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async assignHomeroom(classId: string, homeroomTeacherId: string | null): Promise<AkademikClassLookup> {
    const res = await apiClient.patch<ApiResponse<AkademikClassLookup>>(`/akademik/homerooms/${classId}`, {
      homeroom_teacher_id: homeroomTeacherId,
    });
    return res.data.data;
  },

  async listCurriculums(search?: string): Promise<AkademikCurriculumRecord[]> {
    const res = await apiClient.get<ApiResponse<AkademikCurriculumRecord[]>>('/akademik/curriculums', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createCurriculum(payload: {
    code: string;
    name: string;
    effective_year?: string;
    is_active?: boolean;
    description?: string;
  }): Promise<AkademikCurriculumRecord> {
    const res = await apiClient.post<ApiResponse<AkademikCurriculumRecord>>('/akademik/curriculums', payload);
    return res.data.data;
  },

  async updateCurriculum(
    id: string,
    payload: Partial<Omit<AkademikCurriculumRecord, 'id'>>
  ): Promise<AkademikCurriculumRecord> {
    const res = await apiClient.patch<ApiResponse<AkademikCurriculumRecord>>(`/akademik/curriculums/${id}`, payload);
    return res.data.data;
  },

  async deleteCurriculum(id: string): Promise<void> {
    await apiClient.delete(`/akademik/curriculums/${id}`);
  },

  async listLearningOutcomes(search?: string): Promise<AkademikLearningOutcomeRecord[]> {
    const res = await apiClient.get<ApiResponse<AkademikLearningOutcomeRecord[]>>('/akademik/learning-outcomes', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createLearningOutcome(payload: {
    curriculum_id?: string;
    subject_id?: string;
    code: string;
    phase?: string;
    description: string;
    status?: 'aktif' | 'nonaktif';
  }): Promise<AkademikLearningOutcomeRecord> {
    const res = await apiClient.post<ApiResponse<AkademikLearningOutcomeRecord>>('/akademik/learning-outcomes', payload);
    return res.data.data;
  },

  async updateLearningOutcome(
    id: string,
    payload: Partial<Omit<AkademikLearningOutcomeRecord, 'id' | 'subject' | 'curriculum'>>
  ): Promise<AkademikLearningOutcomeRecord> {
    const res = await apiClient.patch<ApiResponse<AkademikLearningOutcomeRecord>>(
      `/akademik/learning-outcomes/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteLearningOutcome(id: string): Promise<void> {
    await apiClient.delete(`/akademik/learning-outcomes/${id}`);
  },

  async listCalendarEvents(search?: string, category?: string): Promise<AkademikCalendarEventRecord[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (category) params.category = category;
    const res = await apiClient.get<ApiResponse<AkademikCalendarEventRecord[]>>('/akademik/calendar-events', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createCalendarEvent(payload: {
    title: string;
    category?: 'efektif' | 'ujian' | 'libur' | 'rapor' | 'kegiatan';
    start_date: string;
    end_date?: string;
    semester_label?: string;
    description?: string;
  }): Promise<AkademikCalendarEventRecord> {
    const res = await apiClient.post<ApiResponse<AkademikCalendarEventRecord>>('/akademik/calendar-events', payload);
    return res.data.data;
  },

  async updateCalendarEvent(
    id: string,
    payload: Partial<Omit<AkademikCalendarEventRecord, 'id'>>
  ): Promise<AkademikCalendarEventRecord> {
    const res = await apiClient.patch<ApiResponse<AkademikCalendarEventRecord>>(
      `/akademik/calendar-events/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteCalendarEvent(id: string): Promise<void> {
    await apiClient.delete(`/akademik/calendar-events/${id}`);
  },

  async listLessonModules(search?: string): Promise<AkademikLessonModuleRecord[]> {
    const res = await apiClient.get<ApiResponse<AkademikLessonModuleRecord[]>>('/akademik/lesson-modules', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createLessonModule(payload: {
    subject_id?: string;
    teacher_id?: string;
    title: string;
    grade_level?: string;
    semester_label?: string;
    status?: 'draft' | 'disetujui';
    notes?: string;
  }): Promise<AkademikLessonModuleRecord> {
    const res = await apiClient.post<ApiResponse<AkademikLessonModuleRecord>>('/akademik/lesson-modules', payload);
    return res.data.data;
  },

  async updateLessonModule(
    id: string,
    payload: Partial<Omit<AkademikLessonModuleRecord, 'id' | 'subject' | 'teacher'>>
  ): Promise<AkademikLessonModuleRecord> {
    const res = await apiClient.patch<ApiResponse<AkademikLessonModuleRecord>>(`/akademik/lesson-modules/${id}`, payload);
    return res.data.data;
  },

  async deleteLessonModule(id: string): Promise<void> {
    await apiClient.delete(`/akademik/lesson-modules/${id}`);
  },

  async listAssessments(search?: string, assessmentType?: string): Promise<AkademikAssessmentRecord[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (assessmentType) params.assessment_type = assessmentType;
    const res = await apiClient.get<ApiResponse<AkademikAssessmentRecord[]>>('/akademik/assessments', {
      params: Object.keys(params).length ? params : undefined,
    });
    return res.data.data ?? [];
  },

  async createAssessment(payload: {
    subject_id?: string;
    class_id?: string;
    title: string;
    assessment_type: 'uts' | 'uas' | 'sumatif' | 'formatif';
    assessment_date: string;
    weight_percent?: number;
    status?: 'terjadwal' | 'selesai';
  }): Promise<AkademikAssessmentRecord> {
    const res = await apiClient.post<ApiResponse<AkademikAssessmentRecord>>('/akademik/assessments', payload);
    return res.data.data;
  },

  async updateAssessment(
    id: string,
    payload: Partial<Omit<AkademikAssessmentRecord, 'id' | 'subject' | 'school_class'>>
  ): Promise<AkademikAssessmentRecord> {
    const res = await apiClient.patch<ApiResponse<AkademikAssessmentRecord>>(`/akademik/assessments/${id}`, payload);
    return res.data.data;
  },

  async deleteAssessment(id: string): Promise<void> {
    await apiClient.delete(`/akademik/assessments/${id}`);
  },
};
