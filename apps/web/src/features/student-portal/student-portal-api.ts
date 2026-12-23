'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/api-client';
import { useAuth } from '@/lib/auth-context';
import type { ApiResponse } from '@/types/auth';

// ─── 1. Pembelajaran & Materi Bab (Course Detail) ───

export interface CourseMaterialItem {
  id: string;
  title: string;
  type: 'PDF' | 'Video' | 'Interaktif' | 'Presentasi' | string;
  meta: string;
  summary: string;
  locked: boolean;
  unlockDate?: string | null;
  downloadable: boolean;
  completed: boolean;
  fileId?: string | null;
  fileUrl?: string | null;
  externalUrl?: string | null;
}

export interface CourseChapterItem {
  id: string;
  title: string;
  publishNote: string;
  items: CourseMaterialItem[];
}

export interface StudentCourseSummary {
  id: string;
  subjectId: string;
  code: string;
  name: string;
  category: string;
  jp: string;
  teacher: string;
  className: string;
  semester: string;
  description: string;
  lastActivity: string;
  totalMaterials: number;
  completedMaterials: number;
  progressPercent: number;
  taskCount: number;
}

export interface StudentCourseDetail extends StudentCourseSummary {
  chapters: CourseChapterItem[];
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueDate: string;
    dueTime: string;
  }>;
  exams: Array<{
    id: string;
    title: string;
    examType: string;
    durationMinutes: number;
    totalQuestions: number;
    status: string;
    window: string;
  }>;
  discussions: Array<{
    id: string;
    title: string;
    body: string;
    repliesCount: number;
    time: string;
  }>;
  gradeSummary: {
    finalScore: number | null;
    letterGrade?: string | null;
    components: Array<{
      name: string;
      kind: string;
      weight: string;
      score: number | null;
      status: string;
    }>;
  } | null;
}

export function useStudentCourses() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-courses', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentCourseSummary[]>>('/me/courses');
      return res.data.data ?? [];
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 2,
  });
}

export function useStudentCourseDetail(subjectId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-course-detail', user?.id ?? 'me', subjectId],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentCourseDetail>>(`/me/courses/${subjectId}`);
      return res.data.data;
    },
    enabled: !!user && !!subjectId,
    staleTime: 1000 * 60 * 2,
  });
}

export function useToggleMaterialComplete() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (materialId: string) => {
      const res = await apiClient.post<ApiResponse<{ material_id: string; completed: boolean }>>(
        `/me/materials/${materialId}/complete`
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-courses'] });
      queryClient.invalidateQueries({ queryKey: ['student-course-detail'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['student-gamification'] });
    },
  });
}

// ─── 2. Draf Tugas Berversi ───

export function useSaveTaskDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      method,
      content,
      notes,
    }: {
      taskId: string;
      method: string;
      content: string;
      notes?: string;
    }) => {
      const res = await apiClient.post<ApiResponse<{ saved_at?: string; savedAt?: string; method: string; content: string }>>(
        `/me/tasks/${taskId}/draft`,
        { method, content, notes }
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-tasks'] });
    },
  });
}

// ─── 3. Kehadiran & Kalender Akademik ───

export interface StudentAttendanceData {
  month: string;
  summary: {
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    terlambat: number;
    persentase: number | null;
  };
  calendarDays: Array<{
    day: number;
    date: string;
    status: 'H' | 'S' | 'I' | 'T' | 'A' | 'L';
  }>;
  dailyLogs: Array<{
    id: string;
    date: string;
    status: string;
    checkIn: string;
    subject: string;
    note: string;
  }>;
  permissionRequests: Array<{
    id: string;
    type: string;
    date: string;
    reason: string;
    status: string;
  }>;
}

export interface StudentCalendarEvent {
  id: string;
  date: string;
  day: number;
  title: string;
  category: 'Tugas' | 'Ujian' | 'Praktik' | 'Ekskul' | 'Kegiatan' | 'Libur' | string;
  detail: string;
}

export function useStudentAttendance(month?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-attendance', user?.id ?? 'me', month ?? 'current'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentAttendanceData>>('/me/attendance', {
        params: month ? { month } : undefined,
      });
      return res.data.data;
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 2,
  });
}

export function useStudentCalendarEvents(month?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-calendar-events', user?.id ?? 'me', month ?? 'current'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentCalendarEvent[]>>('/me/calendar', {
        params: month ? { month } : undefined,
      });
      return res.data.data ?? [];
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });
}

// ─── 4. Diskusi Mapel & Pesan Terbatas Guru/BK ───

export interface DiscussionReplyItem {
  id: string;
  author: string;
  role: string;
  isOfficial: boolean;
  time: string;
  text: string;
  attachmentUrl?: string | null;
}

export interface DiscussionThreadItem {
  id: string;
  subjectId?: string | null;
  subjectName: string;
  title: string;
  author: string;
  time: string;
  pinned: boolean;
  locked: boolean;
  unread: number;
  body: string;
  replies: DiscussionReplyItem[];
}

export interface DirectMessageThreadItem {
  id: string;
  recipientId: string;
  recipient: string;
  recipientRole: string;
  subject: string;
  unread: boolean;
  messages: Array<{
    id: string;
    from: 'student' | 'teacher';
    time: string;
    text: string;
  }>;
}

export interface MessageRecipientOption {
  id: string;
  name: string;
  roleLabel: string;
}

export function useStudentDiscussions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-discussions', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<DiscussionThreadItem[]>>('/me/discussions');
      return res.data.data ?? [];
    },
    enabled: !!user,
    staleTime: 1000 * 60,
  });
}

export function useCreateDiscussionThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { subject_id?: string; subject_name?: string; title: string; body: string }) => {
      const res = await apiClient.post<ApiResponse<DiscussionThreadItem>>('/me/discussions', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-discussions'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
    },
  });
}

export function usePostDiscussionReply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ threadId, body }: { threadId: string; body: string }) => {
      const res = await apiClient.post<ApiResponse<DiscussionReplyItem>>(`/me/discussions/${threadId}/replies`, {
        body,
      });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-discussions'] });
    },
  });
}

export function useReportDiscussion() {
  return useMutation({
    mutationFn: async ({ threadId, reason }: { threadId: string; reason: string }) => {
      const res = await apiClient.post<ApiResponse<{ message: string }>>(`/me/discussions/${threadId}/report`, {
        reason,
      });
      return res.data;
    },
  });
}

export function useStudentDirectMessages() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-direct-messages', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<
        ApiResponse<{ threads: DirectMessageThreadItem[]; recipients: MessageRecipientOption[] }>
      >('/me/messages');
      return res.data.data ?? { threads: [], recipients: [] };
    },
    enabled: !!user,
    staleTime: 1000 * 30,
  });
}

export function useSendDirectMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { thread_id?: string; recipient_id?: string; subject?: string; body: string }) => {
      const res = await apiClient.post<ApiResponse<DirectMessageThreadItem>>('/me/messages', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-direct-messages'] });
    },
  });
}

// ─── 5. Pengumuman (Baca & Tandai Dibaca) ───

export function useMarkAnnouncementRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (announcementId: string) => {
      const res = await apiClient.post(`/announcements/${announcementId}/read`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-announcements'] });
    },
  });
}

// ─── 6. Perpustakaan Digital Siswa ───

export interface StudentLibraryBook {
  id: string;
  title: string;
  author: string;
  category: string;
  format: 'Cetak' | 'E-Book' | 'Cetak & E-Book' | string;
  available: boolean;
  recommended?: boolean;
  fileUrl?: string | null;
  readCount?: number;
}

export interface StudentLibraryLoan {
  id: string;
  title: string;
  borrowDate: string;
  dueDate: string;
  status: string;
  fineNote: string;
}

export function useStudentLibrary(params?: { q?: string; category?: string }) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-library', user?.id ?? 'me', params?.q ?? '', params?.category ?? ''],
    queryFn: async () => {
      const [booksRes, loansRes] = await Promise.all([
        apiClient.get<ApiResponse<StudentLibraryBook[]>>('/me/library/books', { params }),
        apiClient.get<ApiResponse<StudentLibraryLoan[]>>('/me/library/loans'),
      ]);
      return {
        books: booksRes.data.data ?? [],
        loans: loansRes.data.data ?? [],
      };
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 3,
  });
}

export function useRequestBookLoan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bookId: string) => {
      const res = await apiClient.post<ApiResponse<StudentLibraryLoan>>('/me/library/loan-requests', {
        book_id: bookId,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-library'] });
    },
  });
}

export function useRecordEbookRead() {
  return useMutation({
    mutationFn: async (ebookId: string) => {
      const res = await apiClient.post(`/me/library/ebooks/${ebookId}/read`);
      return res.data;
    },
  });
}

// ─── 7. Dokumen & Kartu Pelajar Digital ───

export interface StudentDocumentItem {
  id: string;
  name: string;
  type: string;
  issued: string;
  status: string;
  restricted: boolean;
  downloadUrl?: string | null;
  fileId?: string | null;
}

export interface StudentDigitalCardData {
  name: string;
  nis: string;
  nisn: string;
  className: string;
  academicYear: string;
  qrCodeToken: string;
  schoolName: string;
  photoUrl?: string | null;
}

export function useStudentDocuments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-documents', user?.id ?? 'me'],
    queryFn: async () => {
      const [docsRes, cardRes] = await Promise.all([
        apiClient.get<ApiResponse<StudentDocumentItem[]>>('/me/documents'),
        apiClient.get<ApiResponse<StudentDigitalCardData>>('/me/student-card'),
      ]);
      return {
        documents: docsRes.data.data ?? [],
        digitalCard: cardRes.data.data,
      };
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });
}

// ─── 8. Gamifikasi, Planner, Catatan & Kelas Virtual ───

export interface StudentGamificationData {
  activityPoints: number;
  streakDays: number;
  weeklyGoalPercent: number;
  badges: Array<{
    id: string;
    icon: string;
    name: string;
    desc: string;
    unlocked: boolean;
  }>;
  weeklyTargets: Array<{
    id: string;
    label: string;
    current: number;
    target: number;
  }>;
}

export interface StudentPlannerItem {
  id: string;
  text: string;
  subject: string;
  due: string;
  done: boolean;
}

export interface StudentStudyNoteItem {
  id: string;
  subject: string;
  chapter: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface StudentVirtualClassItem {
  id: string;
  subject: string;
  topic: string;
  teacher: string;
  schedule: string;
  status: string;
  meetingUrl?: string | null;
  recordingAvailable: boolean;
  recordingUrl?: string | null;
  materialName?: string | null;
  materialUrl?: string | null;
}

export function useStudentGamification() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-gamification', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentGamificationData>>('/me/gamification');
      return res.data.data;
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 2,
  });
}

export function useStudentPlanner() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-planner', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentPlannerItem[]>>('/me/planner');
      return res.data.data ?? [];
    },
    enabled: !!user,
  });
}

export function useAddPlannerItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { text: string; subject?: string; due_date?: string }) => {
      const res = await apiClient.post<ApiResponse<StudentPlannerItem>>('/me/planner', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-planner'] });
    },
  });
}

export function useTogglePlannerItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const res = await apiClient.patch<ApiResponse<StudentPlannerItem>>(`/me/planner/${id}`, { done });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-planner'] });
    },
  });
}

export function useDeletePlannerItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/me/planner/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-planner'] });
    },
  });
}

export function useStudentStudyNotes() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-study-notes', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentStudyNoteItem[]>>('/me/notes');
      return res.data.data ?? [];
    },
    enabled: !!user,
  });
}

export function useCreateStudyNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { subject: string; chapter: string; title: string; content: string }) => {
      const res = await apiClient.post<ApiResponse<StudentStudyNoteItem>>('/me/notes', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-study-notes'] });
    },
  });
}

export function useDeleteStudyNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/me/notes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-study-notes'] });
    },
  });
}

export function useStudentVirtualClasses() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-virtual-classes', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentVirtualClassItem[]>>('/me/virtual-classes');
      return res.data.data ?? [];
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 3,
  });
}

// ─── 9. Profil, Sesi Perangkat & Koreksi TU ───

export interface StudentFullProfileData {
  name: string;
  nis: string;
  nisn: string;
  birthPlaceDate: string;
  gender: string;
  religion: string;
  address: string;
  phone: string;
  email: string;
  className: string;
  gradeLevel: string;
  entryYear: string;
  status: string;
  homeroomTeacher: string;
  academicYear: string;
  semester: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianPhone: string;
  guardianAddress: string;
  photoUrl?: string | null;
  lastUpdated: string;
}

export interface AuthSessionItem {
  id: string;
  device: string;
  ip_address?: string;
  location?: string;
  last_active_at?: string;
  is_current?: boolean;
}

export function useStudentFullProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['student-full-profile', user?.id ?? 'me'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<StudentFullProfileData>>('/me/profile');
      return res.data.data;
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });
}

export function useAuthSessions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['auth-sessions', user?.id ?? 'me'],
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
          ip_address: typeof row.ip_address === 'string' ? row.ip_address : undefined,
          location: typeof row.location === 'string' ? row.location : undefined,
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
    enabled: !!user,
  });
}

export function useRevokeAuthSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      await apiClient.delete(`/auth/sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
  });
}

export function useReportCbtQuestionIssue() {
  return useMutation({
    mutationFn: async ({
      examId,
      questionId,
      description,
    }: {
      examId: string;
      questionId: string;
      description: string;
    }) => {
      const res = await apiClient.post(`/exams/${examId}/questions/${questionId}/report`, {
        description,
      });
      return res.data;
    },
  });
}
