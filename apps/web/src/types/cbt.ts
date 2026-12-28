export type QuestionType =
  | 'pg'
  | 'pg_kompleks'
  | 'bs'
  | 'menjodohkan'
  | 'isian'
  | 'uraian'
  | 'upload'
  | 'gambar';

export interface QuestionOptionItem {
  id: string;
  question_id?: string;
  label: string;
  text?: string;
  body?: { text?: string; content?: string; [key: string]: any } | any;
  is_correct?: boolean;
  match_key?: string | null;
}

export interface QuestionItem {
  id: string;
  bank_id: string;
  question_type: QuestionType | string;
  stem?: string;
  media_url?: string;
  body?: { text?: string; content?: string; media_url?: string; image_url?: string; [key: string]: any } | any;
  weight: number | string;
  cognitive_level?: string;
  difficulty?: number;
  explanation?: string | null;
  options?: QuestionOptionItem[];
  created_at?: string;
  updated_at?: string;
}

export interface QuestionBankItem {
  id: string;
  subject_id: string;
  subject?: {
    id: string;
    name: string;
    code?: string;
  };
  owner_id?: string;
  created_by?: string;
  name?: string;
  title?: string;
  code?: string;
  grade_level?: number | string | any;
  grade_level_id?: string;
  total_questions?: number;
  questions_count?: number;
  questions?: QuestionItem[];
  created_at?: string;
  updated_at?: string;
}

export type ExamType =
  | 'harian'
  | 'formatif'
  | 'sumatif'
  | 'uts'
  | 'uas'
  | 'remedial'
  | 'asat';

export type ExamStatus =
  | 'draft'
  | 'dijadwalkan'
  | 'berlangsung'
  | 'selesai'
  | 'dibatalkan'
  | 'arsip'
  | 'published'
  | 'active'
  | 'archived';

export interface CbtAccessControl {
  is_locked: boolean;
  reason: string | null;
  locked_at: string | null;
}

export interface ExamRoomItem {
  id: string;
  exam_id: string;
  room_id?: string;
  room?: {
    id: string;
    name: string;
    code?: string;
    capacity?: number;
  };
  token: string;
  token_expired_at?: string;
  proctor_name?: string;
}

export interface ExamParticipantItem {
  id: string;
  exam_id: string;
  student_id: string;
  student?: {
    id: string;
    full_name: string;
    nis: string;
    nisn?: string;
    classes?: Array<{ id: string; name: string }>;
  };
  room_id?: string;
  seat_number?: string;
}

export interface ExamQuestionAttachment {
  id: string;
  exam_id: string;
  question_id: string;
  weight_override?: number | null;
  order_no?: number;
  question?: QuestionItem;
}

export interface ExamItem {
  id: string;
  school_id?: string;
  subject_id: string;
  subject?: {
    id: string;
    name: string;
    code?: string;
  };
  created_by?: string;
  creator?: {
    id: string;
    name?: string;
    username?: string;
  };
  parent_exam_id?: string | null;
  parent_exam?: ExamItem | null;
  title: string;
  exam_type: ExamType;
  duration_min: number;
  start_at: string;
  end_at: string;
  passing_grade?: number;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  package_mode?: string;
  show_result_mode?: string;
  status: ExamStatus;
  max_remedial_score?: number | null;
  rooms_count?: number;
  participants_count?: number;
  questions_count?: number;
  rooms?: ExamRoomItem[];
  participants?: ExamParticipantItem[];
  questions?: ExamQuestionAttachment[];
  created_at?: string;
  updated_at?: string;
}

export type ExamSessionStatus =
  | 'belum'
  | 'mengerjakan'
  | 'selesai'
  | 'terkunci'
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'force_submitted'
  | 'blocked'
  | 'timed_out';

export interface ExamSessionItem {
  id: string;
  exam_id: string;
  student_id: string;
  status: ExamSessionStatus;
  started_at?: string | null;
  deadline_at?: string | null;
  submitted_at?: string | null;
  extra_minutes?: number;
  score?: number | null;
  last_heartbeat_at?: string | null;
  ip_address?: string | null;
  device_fingerprint?: string | null;
  blur_count?: number;
  locked_reason?: string | null;
  student?: {
    id: string;
    full_name: string;
    nis: string;
  };
}

export interface ExamMonitorSessionItem {
  participant_id?: string;
  session_id: string;
  student_id: string;
  student_name: string;
  nis?: string;
  student_nis?: string;
  package_code?: string | null;
  room_id?: string;
  room_name?: string;
  proctor_name?: string;
  status: ExamSessionStatus;
  started_at?: string | null;
  deadline_at?: string | null;
  submitted_at?: string | null;
  extra_minutes?: number;
  progress_percent?: number;
  progress_percentage?: number;
  answered_count?: number;
  answered_questions?: number;
  total_questions: number;
  remaining_seconds: number;
  blur_count: number;
  last_heartbeat_at?: string | null;
  last_heartbeat_diff_seconds?: number;
  is_online?: boolean;
  ip_address?: string;
  violation_count?: number;
  violations_count?: number;
  locked_reason?: string | null;
}

export interface ExamMonitorResponse {
  exam_id: string;
  exam_title?: string;
  duration_min?: number;
  server_time?: string;
  summary?: {
    total_participants: number;
    not_started_count: number;
    in_progress_count: number;
    finished_count: number;
    locked_count: number;
    total_violations: number;
  };
  participants?: ExamMonitorSessionItem[];
  // Backward-compatible legacy aliases
  total_participants?: number;
  active_count?: number;
  submitted_count?: number;
  blocked_count?: number;
  sessions?: ExamMonitorSessionItem[];
}

export interface ExamResultItem {
  session_id: string;
  student_id: string;
  student_name: string;
  nis: string;
  class_name: string;
  status: string;
  started_at?: string;
  submitted_at?: string;
  total_score: number | null;
  passing_grade: number;
  is_passed: boolean;
  grading_status?: 'pending_essay' | 'final';
  ungraded_essays_count?: number;
  answers_count: number;
}

export interface EssaySubmissionItem {
  answer_id: string;
  session_id: string;
  student_id: string;
  student_name: string;
  nis: string;
  question_id: string;
  question_text: string;
  student_answer: any;
  current_score: number | null;
  max_score: number;
  is_graded: boolean;
  graded_by?: string | null;
  answered_at?: string | null;
}

export interface ItemAnalysisDistractor {
  option_id: string;
  label: string;
  is_correct: boolean;
  chosen_count: number;
  percentage: number;
}

export interface ItemAnalysisItem {
  question_id: string;
  stem: string;
  question_type: QuestionType;
  difficulty_index: number;
  difficulty_category: 'Sukar' | 'Sedang' | 'Mudah';
  discrimination_index: number;
  discrimination_category: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Jelek';
  distractor_stats?: ItemAnalysisDistractor[];
}

export interface StudentSessionQuestionOption {
  id: string;
  label: string;
  text: string;
  match_key?: string | null;
}

export interface StudentSessionQuestionItem {
  number: number;
  question_id: string;
  question_type: QuestionType;
  stem: string;
  body?: any;
  options?: StudentSessionQuestionOption[];
  current_answer?: any;
  is_flagged?: boolean;
}

export interface StudentSessionData {
  session_id: string;
  session_lock_token?: string;
  exam?: {
    id: string;
    title: string;
    subject_name: string;
    duration_min: number;
    start_at: string;
    end_at: string;
  };
  student?: {
    id: string;
    name: string;
    nis: string;
  };
  exam_id?: string;
  exam_title?: string;
  student_id?: string;
  student_name?: string;
  status?: string;
  started_at: string;
  deadline_at: string;
  ends_at?: string;
  remaining_seconds: number;
  total_questions?: number;
  answers?: Record<string, any>;
  flagged_question_ids?: string[];
  questions?: StudentSessionQuestionItem[];
  violation_count?: number;
  server_time?: string;
  extra_minutes?: number;
  room_name?: string;
  session_no?: number | string;
}

export interface StudentCatalogExamItem {
  id: string;
  title: string;
  subject_name: string;
  exam_type: ExamType;
  duration_min: number;
  start_at: string;
  end_at: string;
  passing_grade?: number;
  status: ExamStatus;
  can_start: boolean;
  my_session?: {
    id: string;
    status: ExamSessionStatus;
    score?: number | null;
    started_at?: string;
    submitted_at?: string;
  } | null;
}
