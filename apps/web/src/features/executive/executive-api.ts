import { apiClient } from '@/lib/api/api-client';
import { ExecutiveKpiMetrics, ApprovalItem, ReviewApprovalPayload } from './types';

function mapGradeLevels(raw: Record<string, any>): ExecutiveKpiMetrics['gradeLevelAverages'] {
  if (Array.isArray(raw.grades_by_grade_level)) {
    return raw.grades_by_grade_level.map((g: Record<string, any>) => ({
      level: String(g.level_name || `Tingkat ${g.sort_order || ''}`),
      averageScore: Number(g.average_score || 0),
      totalStudents: Number(g.students_count ?? g.grades_count ?? 0),
    }));
  }
  if (Array.isArray(raw.gradeLevelAverages)) {
    return raw.gradeLevelAverages;
  }
  return [];
}

export function mapExecutiveDashboardPayload(raw: Record<string, any>): ExecutiveKpiMetrics {
  const incidents = Array.isArray(raw.recent_incidents)
    ? raw.recent_incidents
    : Array.isArray(raw.recentIncidents)
      ? raw.recentIncidents
      : [];

  return {
    studentAttendanceRate: Number(raw.attendance_today?.students?.rate ?? raw.studentAttendanceRate ?? 0),
    teacherAttendanceRate: Number(raw.attendance_today?.staff?.rate ?? raw.teacherAttendanceRate ?? 0),
    totalStudents: Number(raw.master_summary?.total_students ?? raw.totalStudents ?? 0),
    totalTeachers: Number(raw.master_summary?.total_teachers ?? raw.totalTeachers ?? 0),
    totalClasses: Number(raw.master_summary?.total_classes ?? 0),
    activeEarlyWarningsCount: Number(raw.student_affairs_follow_up?.active_counseling_cases ?? raw.activeEarlyWarningsCount ?? 0),
    recentViolationsCount: Number(raw.student_affairs_follow_up?.recent_violations_count ?? 0),
    openTicketsCount: Number(raw.infrastructure_status?.critical_tickets_count ?? raw.openTicketsCount ?? 0),
    heavilyDamagedAssets: Number(raw.infrastructure_status?.heavily_damaged_assets ?? 0),
    ppdbEnrolledCount: Number(raw.ppdb_summary?.enrolled_count ?? raw.ppdb_enrolled_count ?? raw.ppdbEnrolledCount ?? 0),
    ppdbAcceptedCount: Number(raw.ppdb_summary?.accepted_count ?? 0),
    ppdbTotalApplicants: Number(raw.ppdb_summary?.total_applicants ?? 0),
    ppdbTargetQuota: raw.ppdb_summary?.target_quota ?? raw.ppdb_target_quota ?? raw.ppdbTargetQuota ?? null,
    pendingApprovalsCount: Number(raw.pending_approvals?.total ?? raw.pendingApprovalsCount ?? 0),
    pendingApprovalsBreakdown: raw.pending_approvals
      ? {
          leaveRequests: Number(raw.pending_approvals.leave_requests ?? 0),
          facilityBookings: Number(raw.pending_approvals.facility_bookings ?? 0),
          reportCards: Number(raw.pending_approvals.report_cards ?? 0),
        }
      : undefined,
    cbtLive: raw.cbt_live
      ? {
          activeStudentsCount: Number(raw.cbt_live.active_students_count ?? 0),
          ongoingExamsCount: Number(raw.cbt_live.ongoing_exams_count ?? 0),
          activeRoomsCount: Number(raw.cbt_live.active_rooms_count ?? 0),
        }
      : undefined,
    syllabusCompletion: raw.syllabus_completion
      ? {
          totalSchedules: Number(raw.syllabus_completion.total_schedules ?? 0),
          activeWithJournals: Number(raw.syllabus_completion.active_with_journals ?? 0),
          completionRate: Number(raw.syllabus_completion.completion_rate ?? 0),
        }
      : undefined,
    teacherGradingCompletion: raw.teacher_grading_completion
      ? {
          totalComponents: Number(raw.teacher_grading_completion.total_components ?? 0),
          completedComponents: Number(raw.teacher_grading_completion.completed_components ?? 0),
          completionRate: Number(raw.teacher_grading_completion.completion_rate ?? 0),
        }
      : undefined,
    gradeLevelAverages: mapGradeLevels(raw),
    recentIncidents: incidents,
  };
}

export const executiveApi = {
  // === OVERVIEW METRICS DASHBOARD EKSEKUTIF ===
  async getOverviewMetrics(): Promise<ExecutiveKpiMetrics> {
    const res = await apiClient.get<{ data: Record<string, any> }>('/dashboard/executive');
    const raw = (res.data as any)?.data ?? res.data;
    if (!raw) {
      throw new Error('Data eksekutif kosong.');
    }
    return mapExecutiveDashboardPayload(raw);
  },

  // === ANTREAN PERSETUJUAN KEPALA SEKOLAH / WAKASEK ===
  async getApprovals(): Promise<ApprovalItem[]> {
    const res = await apiClient.get<{ data: ApprovalItem[] }>('/approvals/pending');
    if (res.data?.data && Array.isArray(res.data.data)) {
      return res.data.data;
    }
    return [];
  },

  async reviewApproval(
    id: string,
    payload: ReviewApprovalPayload
  ): Promise<{ success: boolean; message: string; reviewedAt: string }> {
    if (payload.action === 'reject' && !payload.rejectionReason?.trim()) {
      throw new Error('Alasan penolakan wajib diisi.');
    }

    const res = await apiClient.post<Record<string, any>>(
      `/approvals/${id}/review`,
      {
        action: payload.action,
        notes: payload.notes || payload.rejectionReason,
      }
    );
    const body = res.data ?? {};
    return {
      success: Boolean(body.success ?? body.data?.success ?? true),
      message: String(body.message ?? body.data?.message ?? 'Keputusan persetujuan berhasil disimpan.'),
      reviewedAt: String(
        body.reviewedAt ?? body.reviewed_at ?? body.data?.reviewedAt ?? new Date().toISOString()
      ),
    };
  },
};
