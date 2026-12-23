import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/auth';
import { AuthSessionItem } from '@/features/student-portal/student-portal-api';

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    const serverMessage = maybeAxios.response?.data?.message;
    if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      return serverMessage;
    }
    if (typeof maybeAxios.message === 'string' && maybeAxios.message.trim().length > 0) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

// ─── 1. Smart Reminder & Dashboard Analytics ───

export interface TeacherReminderItem {
  id: string;
  level: 'urgent' | 'warning' | 'info' | string;
  category: 'jurnal' | 'nilai' | 'izin' | 'forum' | 'cbt' | string;
  badge: string;
  title: string;
  detail: string;
  href: string;
  ctaLabel: string;
}

export interface TeacherRemindersPayload {
  reminders: TeacherReminderItem[];
  counts: {
    active_assignments: number;
    pending_grading: number;
    exams_count: number;
    published_materials: number;
    draft_materials: number;
    unanswered_discussions: number;
    unread_messages: number;
    open_question_reports: number;
  };
}

export function useTeacherReminders() {
  return useQuery({
    queryKey: ['guru', 'reminders'],
    queryFn: async (): Promise<TeacherRemindersPayload> => {
      try {
        const res = await apiClient.get<ApiResponse<TeacherRemindersPayload>>('/me/teacher/reminders');
        if (res.data.data) {
          return res.data.data;
        }
      } catch {
        // Fallback aman saat backend endpoint pengingat belum tersedia atau dalam unit test terisolasi
      }
      return {
        reminders: [],
        counts: {
          active_assignments: 0,
          pending_grading: 0,
          exams_count: 0,
          published_materials: 0,
          draft_materials: 0,
          unanswered_discussions: 0,
          unread_messages: 0,
          open_question_reports: 0,
        },
      };
    },
    staleTime: 1000 * 60,
  });
}

// ─── 2. Kelas 8-Tab Workspace & Mata Pelajaran (CP/TP) ───

export interface TeacherClassWorkspaceData {
  class_id: string;
  class_name: string;
  grade_level: string;
  academic_year: string;
  semester: string;
  subjects: Array<{ id: string; name: string; code?: string }>;
  summary: {
    student_count: number;
    avg_score: number | null;
    attendance_rate: number | null;
    assignment_completion_rate: number;
  };
  students: Array<{
    id: string;
    nis: string;
    name: string;
    program: string;
    attendance_rate: number | null;
    avg_grade: number | null;
    points_total: number;
    risk: 'Rendah' | 'Sedang' | 'Tinggi';
  }>;
  materials: Array<{
    id: string;
    title: string;
    chapter_title?: string | null;
    material_type: string;
    status: string;
    publish_at?: string | null;
  }>;
  assignments: Array<{
    id: string;
    title: string;
    due_at?: string | null;
    max_score: number;
    submissions_count: number;
    graded_count: number;
  }>;
  exams: Array<{
    id: string;
    title: string;
    status: string;
    start_at?: string | null;
  }>;
  discussions: Array<{
    id: string;
    title: string;
    author: string;
    replies_count: number;
    is_locked: boolean;
  }>;
}

export function useTeacherClassWorkspace(classId: string) {
  return useQuery({
    queryKey: ['guru', 'class-workspace', classId],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherClassWorkspaceData>>(
        `/me/teacher/classes/${classId}/workspace`
      );
      return res.data.data;
    },
    enabled: Boolean(classId),
  });
}

export interface TeacherCurriculumPlanItem {
  id?: string;
  subject_id: string;
  subject_name: string;
  subject_code?: string;
  classes: Array<{ id: string; name: string }>;
  cp_summary: string;
  tp_items: string[];
  plan_summary: string;
}

export function useTeacherCurriculumPlans() {
  return useQuery({
    queryKey: ['guru', 'curriculum-plans'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherCurriculumPlanItem[]>>(
        '/me/teacher/curriculum-plans'
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useUpsertCurriculumPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      subject_id: string;
      cp_summary: string;
      tp_items: string[];
      plan_summary?: string;
    }) => {
      const res = await apiClient.put<ApiResponse<TeacherCurriculumPlanItem>>(
        '/me/teacher/curriculum-plans',
        payload
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'curriculum-plans'] });
    },
  });
}

// ─── 3. Ajuan Perubahan Jadwal (Read-Only Jadwal -> Admin Kurikulum) ───

export interface ScheduleChangeRequestItem {
  id: string;
  schedule_id?: string | null;
  subject_name: string;
  class_name: string;
  requested_day: number;
  requested_start_time: string;
  requested_end_time: string;
  reason: string;
  status: 'menunggu' | 'disetujui' | 'ditolak' | string;
  review_note?: string | null;
  created_at?: string | null;
}

export function useTeacherScheduleChangeRequests() {
  return useQuery({
    queryKey: ['guru', 'schedule-change-requests'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<ScheduleChangeRequestItem[]>>(
        '/me/teacher/schedule-change-requests'
      );
      return res.data.data ?? [];
    },
  });
}

export function useSubmitScheduleChangeRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      schedule_id: string;
      requested_day: number;
      requested_start_time: string;
      requested_end_time: string;
      reason: string;
    }) => {
      const res = await apiClient.post<ApiResponse<ScheduleChangeRequestItem>>(
        '/me/teacher/schedule-change-requests',
        payload
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'schedule-change-requests'] });
    },
  });
}

// ─── 4. Materi Terstruktur (LearningMaterial) & Progres Akses Siswa ───

export interface TeacherLearningMaterialRow {
  id: string;
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  title: string;
  chapter_title?: string | null;
  material_type: string;
  description?: string | null;
  publish_at?: string | null;
  downloadable: boolean;
  video_url?: string | null;
  content_body?: string | null;
  status: 'Published' | 'Terjadwal';
  completed_students_count: number;
  total_students_count: number;
}

export interface MaterialAccessProgressData {
  material_id: string;
  title: string;
  completed_count: number;
  total_students: number;
  students: Array<{
    student_id: string;
    nis: string;
    name: string;
    completed: boolean;
    completed_at?: string | null;
  }>;
}

export function useTeacherLearningMaterials() {
  return useQuery({
    queryKey: ['guru', 'learning-materials'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherLearningMaterialRow[]>>(
        '/me/teacher/learning-materials'
      );
      return res.data.data ?? [];
    },
  });
}

export function useCreateTeacherLearningMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: FormData | Record<string, any>) => {
      const res =
        payload instanceof FormData
          ? await apiClient.post('/materials', payload, {
              headers: { 'Content-Type': 'multipart/form-data' },
            })
          : await apiClient.post('/materials', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'learning-materials'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'reminders'] });
    },
  });
}

export function useMaterialAccessProgress(materialId: string | null) {
  return useQuery({
    queryKey: ['guru', 'learning-material-progress', materialId ?? 'none'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<MaterialAccessProgressData>>(
        `/me/teacher/learning-materials/${materialId}/progress`
      );
      return res.data.data;
    },
    enabled: Boolean(materialId),
  });
}

// ─── 5. Bulk Grading Tugas ───

export function useBulkGradeAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      assignmentId,
      grades,
      period_id,
    }: {
      assignmentId: string;
      grades: Array<{ submission_id: string; score: number; feedback?: string }>;
      period_id?: string;
    }) => {
      const res = await apiClient.post(`/me/teacher/assignments/${assignmentId}/bulk-grade`, {
        grades,
        period_id,
      });
      return res.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['submissions', vars.assignmentId] });
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'assignments'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'reminders'] });
    },
  });
}

// ─── 6. Komunikasi Guru: Forum Resmi, Pesan Siswa, Kelas Virtual, Pengumuman ───

export interface TeacherDiscussionItem {
  id: string;
  subject: string;
  subject_id?: string | null;
  class_id?: string | null;
  class_name: string;
  title: string;
  body: string;
  author: string;
  is_pinned: boolean;
  is_locked: boolean;
  status: string;
  open_reports_count: number;
  reports: Array<{ id: string; reason: string; status: string; created_at?: string | null }>;
  replies: Array<{
    id: string;
    author: string;
    is_official: boolean;
    body: string;
    created_at?: string | null;
  }>;
}

export interface TeacherDirectThreadItem {
  id: string;
  student_id: string;
  student_name: string;
  student_nis: string;
  class_name: string;
  staff_user_id: string;
  staff_name: string;
  subject: string;
  unread_by_staff: boolean;
  messages: Array<{
    id: string;
    sender_role: string;
    sender_name: string;
    body: string;
    created_at?: string | null;
  }>;
}

export interface TeacherVirtualClassItem {
  id: string;
  class_id?: string | null;
  subject_id?: string | null;
  topic: string;
  scheduled_label: string;
  meeting_url?: string | null;
  recording_url?: string | null;
  material_name?: string | null;
  material_url?: string | null;
  status: 'Terjadwal' | 'Berlangsung' | 'Selesai' | string;
  subject?: { id: string; name: string } | null;
  school_class?: { id: string; name: string } | null;
}

export function useTeacherDiscussions() {
  return useQuery({
    queryKey: ['guru', 'discussions'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherDiscussionItem[]>>('/me/teacher/discussions');
      return res.data.data ?? [];
    },
  });
}

export function useCreateTeacherDiscussion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      class_id: string;
      subject_id?: string;
      title: string;
      body: string;
      is_pinned?: boolean;
    }) => {
      const res = await apiClient.post<ApiResponse<TeacherDiscussionItem>>(
        '/me/teacher/discussions',
        payload
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'discussions'] });
    },
  });
}

export function useReplyTeacherDiscussion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ threadId, body }: { threadId: string; body: string }) => {
      const res = await apiClient.post(`/me/teacher/discussions/${threadId}/replies`, { body });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'discussions'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'reminders'] });
    },
  });
}

export function useModerateTeacherDiscussion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      threadId,
      is_pinned,
      is_locked,
      resolve_reports,
    }: {
      threadId: string;
      is_pinned?: boolean;
      is_locked?: boolean;
      resolve_reports?: boolean;
    }) => {
      const res = await apiClient.patch(`/me/teacher/discussions/${threadId}/moderate`, {
        is_pinned,
        is_locked,
        resolve_reports,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'discussions'] });
    },
  });
}

export interface TeacherMessageRecipientItem {
  id: string;
  name: string;
  nis: string;
  class_name: string;
}

export function useTeacherMessageRecipients() {
  return useQuery({
    queryKey: ['guru', 'message-recipients'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherMessageRecipientItem[]>>(
        '/me/teacher/message-recipients'
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useTeacherDirectMessages() {
  return useQuery({
    queryKey: ['guru', 'direct-messages'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherDirectThreadItem[]>>('/me/teacher/messages');
      return res.data.data ?? [];
    },
  });
}

export function useReplyTeacherDirectMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      thread_id?: string;
      student_id?: string;
      subject?: string;
      body: string;
    }) => {
      const res = await apiClient.post('/me/teacher/messages', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'direct-messages'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'reminders'] });
    },
  });
}

export function useMarkTeacherMessageRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (threadId: string) => {
      const res = await apiClient.patch(`/me/teacher/messages/${threadId}/read`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'direct-messages'] });
      queryClient.invalidateQueries({ queryKey: ['guru', 'reminders'] });
    },
  });
}

export function useTeacherVirtualClasses() {
  return useQuery({
    queryKey: ['guru', 'virtual-classes'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherVirtualClassItem[]>>(
        '/me/teacher/virtual-classes'
      );
      return res.data.data ?? [];
    },
  });
}

export function useCreateTeacherVirtualClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      class_id: string;
      subject_id: string;
      topic: string;
      scheduled_label: string;
      meeting_url?: string;
      material_name?: string;
      status?: 'Terjadwal' | 'Berlangsung' | 'Selesai';
    }) => {
      const res = await apiClient.post('/me/teacher/virtual-classes', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'virtual-classes'] });
    },
  });
}

export function useUpdateTeacherVirtualClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: string;
      status?: 'Terjadwal' | 'Berlangsung' | 'Selesai';
      recording_url?: string;
      meeting_url?: string;
    }) => {
      const res = await apiClient.patch(`/me/teacher/virtual-classes/${id}`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'virtual-classes'] });
    },
  });
}

export function useDeleteTeacherVirtualClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/me/teacher/virtual-classes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guru', 'virtual-classes'] });
    },
  });
}

export function useCreateTeacherAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      title: string;
      body: string;
      priority: 'low' | 'normal' | 'high' | 'urgent';
      target_type: 'semua' | 'role' | 'kelas';
      target_ids?: string[];
      expires_at?: string;
    }) => {
      const res = await apiClient.post('/announcements', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-announcements'] });
    },
  });
}

// ─── 7. Profil Lengkap Guru & Sesi Aktif (Tanpa 2FA) ───

export interface TeacherFullProfileData {
  name: string;
  nip: string;
  nuptk: string;
  birthPlaceDate: string;
  gender: string;
  religion: string;
  address: string;
  phone: string;
  email: string;
  employmentStatus: string;
  education: string;
  certification: string;
  entryYear: string;
  homeroomClass: string;
  subjectsLabel: string;
  teachingLoad: string;
  academicYear: string;
  semester: string;
  assignedClasses: Array<{ id: string; name: string; studentCount: number }>;
  stats: {
    classesCount: number;
    materialsCount: number;
    assignmentsCount: number;
    examsCount: number;
  };
  twoFactorEnabled: false;
  lastUpdated: string;
}

export function useTeacherFullProfile() {
  return useQuery({
    queryKey: ['guru', 'full-profile'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<TeacherFullProfileData>>('/me/teacher/profile');
      return res.data.data;
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useTeacherSessions() {
  return useQuery({
    queryKey: ['auth-sessions', 'guru'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Array<Record<string, any>>>>('/auth/sessions');
      const rows = Array.isArray(res.data.data) ? res.data.data : [];
      return rows.map((row): AuthSessionItem => {
        const rawDevice = row.device;
        const deviceLabel =
          typeof rawDevice === 'string'
            ? rawDevice
            : rawDevice && typeof rawDevice === 'object'
            ? `Perangkat ${String(rawDevice.platform || 'Web').toUpperCase()}`
            : 'Perangkat Browser / Sesi Web';
        const lastActiveRaw =
          row.last_active_at ||
          (rawDevice && typeof rawDevice === 'object' ? rawDevice.lastSeenAt : null) ||
          row.createdAt;
        return {
          id: String(row.id),
          device: deviceLabel,
          last_active_at: lastActiveRaw
            ? new Date(lastActiveRaw).toLocaleString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Aktif',
          is_current: Boolean(row.is_current),
        };
      });
    },
  });
}
