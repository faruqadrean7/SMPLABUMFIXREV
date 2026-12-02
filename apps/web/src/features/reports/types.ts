export interface CbtLiveMetrics {
  active_students_count: number;
  ongoing_exams_count: number;
  active_rooms_count: number;
}

export interface AttendanceDetail {
  total_recorded: number;
  total_expected?: number;
  unrecorded_count?: number;
  recording_completeness?: number;
  attendance_rate?: number;
  hadir: number;
  izin: number;
  sakit?: number;
  alpa?: number;
  terlambat: number;
  rate: number;
}

export interface AttendanceTodayMetrics {
  date: string;
  students: AttendanceDetail;
  staff: AttendanceDetail;
}

export interface SyllabusCompletionMetrics {
  total_schedules: number;
  active_with_journals: number;
  completion_rate: number;
}

export interface TeacherGradingMetrics {
  total_components: number;
  completed_components: number;
  completion_rate: number;
}

export interface GradeLevelAverage {
  grade_level_id: string;
  level_name: string;
  sort_order: number;
  average_score: number;
  grades_count: number;
  students_count?: number;
}

export interface StudentAffairsMetrics {
  active_counseling_cases: number;
  recent_violations_count: number;
}

export interface InfrastructureMetrics {
  critical_tickets_count: number;
  heavily_damaged_assets: number;
}

export interface MasterSummaryMetrics {
  total_students: number;
  total_teachers: number;
  total_classes: number;
  pending_verifications: {
    achievements: number;
    facility_bookings: number;
    total: number;
  };
}

export interface PendingApprovalsSummary {
  leave_requests: number;
  facility_bookings: number;
  report_cards: number;
  total: number;
}

export interface PpdbExecutiveSummary {
  target_quota: number;
  total_applicants: number;
  verified_count: number;
  accepted_count: number;
  enrolled_count: number;
}

export interface ExecutiveIncidentItem {
  id: string;
  title: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: string;
}

export interface ExecutiveDashboardData {
  cbt_live: CbtLiveMetrics;
  pending_approvals?: PendingApprovalsSummary;
  attendance_today: AttendanceTodayMetrics;
  syllabus_completion: SyllabusCompletionMetrics;
  teacher_grading_completion: TeacherGradingMetrics;
  grades_by_grade_level: GradeLevelAverage[];
  student_affairs_follow_up: StudentAffairsMetrics;
  infrastructure_status: InfrastructureMetrics;
  master_summary?: MasterSummaryMetrics;
  ppdb_summary?: PpdbExecutiveSummary;
  recent_incidents?: ExecutiveIncidentItem[];
  cached_at: string;
}

export type ReportType =
  | 'attendance'
  | 'grades'
  | 'ppdb'
  | 'student_points'
  | 'tickets'
  | 'loans';

export interface ReportFilterParams {
  start_date?: string;
  end_date?: string;
  status?: string;
  class_id?: string;
  page?: number;
  per_page?: number;
}

export interface ReportResponse<T = Record<string, unknown>> {
  type: ReportType;
  summary: Record<string, unknown>;
  data: T[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
}

// =====================================================================
// BATCH 9 — Executive command center (kontrak API nyata)
// =====================================================================

export interface ExecutiveFilterOptions {
  schools: Array<{ id: string; name: string }>;
  academic_years: Array<{
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    is_active: boolean;
  }>;
  semesters: Array<{
    id: string;
    academic_year_id: string;
    name: string;
    is_active: boolean;
  }>;
  active: {
    school_id: string | null;
    academic_year_id: string | null;
    semester_id: string | null;
  };
  can_switch_school: boolean;
}

export interface AttendanceTrendPoint {
  date: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  terlambat: number;
  recorded: number;
  rate: number | null;
}

export interface ApprovalTrendPoint {
  date: string;
  leaves: number;
  bookings: number;
  total: number;
}

export interface AcademicTrendPoint {
  date: string;
  average: number | null;
  count: number;
}

export interface JournalTrendPoint {
  date: string;
  journals: number;
}

export interface ClassDistributionPoint {
  class_id: string;
  class_name: string;
  total_students: number;
}

export interface ExecutiveTrends {
  range: { from: string; to: string; days: number };
  attendance_daily: AttendanceTrendPoint[];
  approvals_daily: ApprovalTrendPoint[];
  grades_daily: AcademicTrendPoint[];
  journals_daily: JournalTrendPoint[];
  student_distribution: ClassDistributionPoint[];
  generated_at: string;
}

export interface ApprovalQueueItem {
  id: string;
  code: string;
  category: string;
  title: string;
  requesterName: string;
  requesterRole: string;
  details: string;
  submittedAt: string;
  status: string;
}

export interface ApprovalQueue {
  counts: {
    achievements: number;
    facility_bookings: number;
    leave_requests: number;
    report_cards: number;
    total: number;
  };
  achievements: number;
  facility_bookings: number;
  leave_requests: number;
  report_cards: number;
  total: number;
  items: ApprovalQueueItem[];
  can_manage: boolean;
  cached_at: string;
}

export interface OperationalAlertItem {
  id: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  link: string;
  created_at: string;
  count: number;
}

export interface AlertCenterData {
  student_affairs_follow_up: StudentAffairsMetrics;
  infrastructure_status: InfrastructureMetrics;
  items: OperationalAlertItem[];
  total: number;
  generated_at: string;
}

export interface ActivityFeedItem {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  actor_role: string | null;
  actor_name: string;
  created_at: string | null;
}

export interface ActivityFeedData {
  items: ActivityFeedItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface DashboardFilterParams {
  school_id?: string;
  academic_year_id?: string;
  semester_id?: string;
}

export type DrilldownMetric =
  | 'students'
  | 'attendance-unrecorded'
  | 'syllabus-incomplete'
  | 'grading-incomplete'
  | 'pending-approvals';

export interface DrilldownColumn {
  key: string;
  label: string;
}

export interface DrilldownResponse {
  metric: DrilldownMetric;
  title: string;
  columns: DrilldownColumn[];
  rows: Array<Record<string, string | number | null>>;
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
  context: {
    school_id: string | null;
    academic_year_id: string | null;
    semester_id: string | null;
  };
  generated_at: string;
}
