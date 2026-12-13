'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  hrmApi,
  HrmAssignmentRecord,
  HrmCareerRecord,
  HrmCertificationRecord,
  HrmContractRecord,
  HrmEducationRecord,
  HrmEmployeeSummary,
  HrmFamilyMember,
  HrmFamilyProfile,
  HrmOffboardingRecord,
  HrmPayrollRecord,
  HrmPerformanceReviewRecord,
  HrmSummaryStats,
  HrmWorkloadRecapItem,
} from '@/features/hrm/hrm-api';
import {
  computeAutoPredicate,
  createEmptyHrmForm,
  daysUntil,
  extractErrorMessage,
  formatIdr,
  formatShortDate,
  HRM_FALLBACK_EQUIVALENCE_PRESETS,
  HrmFormState,
} from '@/features/hrm/hrm-helpers';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PermissionGate } from '@/components/shared/permission-gate';
import {
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  X,
  Pencil,
  Download,
  ExternalLink,
  AlertTriangle,
  Users,
  Award,
  BarChart3,
  Coins,
} from 'lucide-react';

interface PendingDelete {
  id: string;
  label: string;
  kind:
    | 'family'
    | 'education'
    | 'career'
    | 'certification'
    | 'contract'
    | 'assignment'
    | 'review'
    | 'payroll'
    | 'offboarding';
}

const HRM_PERMISSION = ['kepegawaian.manage', 'master.teacher.manage'];

function triggerPdfDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HrmSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const mod = ECOSYSTEM_MODULES.kepegawaian;
  const submodule = mod.submodules[submoduleSlug] ?? Object.values(mod.submodules)[0];

  const [employees, setEmployees] = useState<HrmEmployeeSummary[]>([]);
  const [summary, setSummary] = useState<HrmSummaryStats | null>(null);
  const [workloadRecap, setWorkloadRecap] = useState<HrmWorkloadRecapItem[]>([]);
  const [showWorkloadRecap, setShowWorkloadRecap] = useState(false);

  const [familyRows, setFamilyRows] = useState<HrmFamilyProfile[]>([]);
  const [educationRows, setEducationRows] = useState<HrmEducationRecord[]>([]);
  const [careerRows, setCareerRows] = useState<HrmCareerRecord[]>([]);
  const [certificationRows, setCertificationRows] = useState<HrmCertificationRecord[]>([]);
  const [contractRows, setContractRows] = useState<HrmContractRecord[]>([]);
  const [assignmentRows, setAssignmentRows] = useState<HrmAssignmentRecord[]>([]);
  const [reviewRows, setReviewRows] = useState<HrmPerformanceReviewRecord[]>([]);
  const [payrollRows, setPayrollRows] = useState<HrmPayrollRecord[]>([]);
  const [offboardingRows, setOffboardingRows] = useState<HrmOffboardingRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<HrmFormState>(() => createEmptyHrmForm());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const term = search.trim() || undefined;
    try {
      const [empList, summaryData] = await Promise.all([
        hrmApi.listEmployeesLookup(term),
        hrmApi.getSummary().catch(() => null),
      ]);
      setEmployees(empList);
      if (summaryData) setSummary(summaryData);

      setForm((prev) => ({
        ...prev,
        employee_profile_id: prev.employee_profile_id || empList[0]?.id || '',
      }));

      if (submoduleSlug === 'identitas-keluarga') {
        setFamilyRows(await hrmApi.listFamilies(term));
      } else if (submoduleSlug === 'riwayat-pendidikan') {
        setEducationRows(await hrmApi.listEducations(term));
      } else if (submoduleSlug === 'riwayat-pekerjaan') {
        setCareerRows(await hrmApi.listCareers(term));
      } else if (submoduleSlug === 'sertifikasi-pelatihan') {
        setCertificationRows(await hrmApi.listCertifications(term));
      } else if (submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') {
        const typeFilter = submoduleSlug === 'sk-pengangkatan' ? 'sk_pengangkatan' : 'kontrak';
        setContractRows(await hrmApi.listContracts(typeFilter, term));
      } else if (submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') {
        const [assignments, recap] = await Promise.all([
          hrmApi.listAssignments(term),
          submoduleSlug === 'beban-kerja' ? hrmApi.getWorkloadRecap().catch(() => null) : Promise.resolve(null),
        ]);
        setAssignmentRows(assignments);
        if (recap) setWorkloadRecap(recap.items);
      } else if (submoduleSlug === 'penilaian-kinerja') {
        setReviewRows(await hrmApi.listPerformanceReviews(term));
      } else if (submoduleSlug === 'penggajian-tunjangan') {
        setPayrollRows(await hrmApi.listPayrolls(term));
      } else if (submoduleSlug === 'pensiun-pemberhentian') {
        setOffboardingRows(await hrmApi.listOffboardings(term));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memuat data kepegawaian.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, search]);

  useEffect(() => {
    setShowForm(false);
    setEditingId(null);
    setShowWorkloadRecap(false);
    setPendingDelete(null);
    setDeleteError(null);
    setMessage(null);
    setError(null);
    setForm((prev) => ({
      ...createEmptyHrmForm(),
      employee_profile_id: prev.employee_profile_id || employees[0]?.id || '',
    }));
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  const equivalencePresets = useMemo(() => {
    if (summary?.equivalence_presets?.length) {
      return [
        { code: 'custom', label: 'Pilih preset tugas ekuivalensi (opsional)', hours: 0 },
        ...summary.equivalence_presets,
      ];
    }
    return HRM_FALLBACK_EQUIVALENCE_PRESETS;
  }, [summary]);

  const isStatusSubmodule = submoduleSlug === 'jabatan-struktur' || submoduleSlug === 'status-kepegawaian';

  const openCreateForm = () => {
    setEditingId(null);
    const empty = createEmptyHrmForm();
    const firstEmp = employees[0];
    setForm({
      ...empty,
      employee_profile_id: firstEmp?.id || '',
      job_title: firstEmp?.job_title || '',
      employee_category: (firstEmp?.employee_category as HrmFormState['employee_category']) || 'guru_kepsek',
      status_upt: firstEmp?.status_upt || 'GT/PT',
      status_dapodik: firstEmp?.status_dapodik || 'GTY/PTY',
      rank_grade: firstEmp?.rank_grade || '',
      tmt_entry: formatShortDate(firstEmp?.tmt_entry) === '-' ? '' : formatShortDate(firstEmp?.tmt_entry),
      is_certified: Boolean(firstEmp?.is_certified),
      is_active: firstEmp?.is_active ?? true,
    });
    setError(null);
    setMessage(null);
    setShowForm(true);
  };

  const openEditEmployeeStatus = (emp: HrmEmployeeSummary) => {
    setEditingId(emp.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: emp.id,
      job_title: emp.job_title || '',
      employee_category: (emp.employee_category as HrmFormState['employee_category']) || 'guru_kepsek',
      status_upt: emp.status_upt || 'GT/PT',
      status_dapodik: emp.status_dapodik || '',
      rank_grade: emp.rank_grade || '',
      tmt_entry: emp.tmt_entry ? String(emp.tmt_entry).slice(0, 10) : '',
      is_certified: Boolean(emp.is_certified),
      is_active: emp.is_active ?? true,
    });
    setShowForm(true);
  };

  const openEditEducation = (row: HrmEducationRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      level: row.level,
      institution_name: row.institution_name,
      entry_year: row.entry_year ? String(row.entry_year) : '',
      graduation_year: row.graduation_year ? String(row.graduation_year) : '',
      front_title: row.front_title || '',
      back_title: row.back_title || '',
    });
    setShowForm(true);
  };

  const openEditCareer = (row: HrmCareerRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      tier_order: String(row.tier_order ?? 1),
      tier_name: row.tier_name,
      sk_number: row.sk_number || '',
      sk_date: row.sk_date ? String(row.sk_date).slice(0, 10) : '',
      issuing_institution: row.issuing_institution || '',
      approving_official: row.approving_official || '',
      is_active_tier: Boolean(row.is_active_tier),
    });
    setShowForm(true);
  };

  const openEditCertification = (row: HrmCertificationRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      certification_type: row.certification_type,
      study_field: row.study_field || '',
      certificate_number: row.certificate_number || '',
      nrg: row.nrg || '',
      participant_number: row.participant_number || '',
      issuing_institution: row.issuing_institution || '',
      valid_from: row.valid_from ? String(row.valid_from).slice(0, 10) : '',
      valid_until: row.valid_until ? String(row.valid_until).slice(0, 10) : '',
      qualification: row.qualification || '',
    });
    setShowForm(true);
  };

  const openEditContract = (row: HrmContractRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      number: row.number,
      title: row.title,
      start_date: String(row.start_date).slice(0, 10),
      end_date: row.end_date ? String(row.end_date).slice(0, 10) : '',
      issuer: row.issuer || '',
      contract_status: row.status,
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditAssignment = (row: HrmAssignmentRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      academic_year_label: row.academic_year_label || '2026/2027',
      role_or_subject: row.role_or_subject,
      weekly_hours: String(row.weekly_hours ?? 0),
      equivalence_hours: String(row.equivalence_hours ?? 0),
      assignment_status: row.status,
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditReview = (row: HrmPerformanceReviewRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      period_label: row.period_label,
      score: String(row.score ?? 85),
      predicate: row.predicate || '',
      reviewer_name: row.reviewer_name || 'Kepala Sekolah',
      reviewed_at: row.reviewed_at ? String(row.reviewed_at).slice(0, 10) : '',
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditPayroll = (row: HrmPayrollRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      period_month: row.period_month,
      base_salary: String(Number(row.base_salary ?? 0)),
      allowances: String(Number(row.allowances ?? 0)),
      deductions: String(Number(row.deductions ?? 0)),
      payroll_status: row.status,
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditOffboarding = (row: HrmOffboardingRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: row.employee_profile_id,
      offboarding_type: row.offboarding_type,
      effective_date: String(row.effective_date).slice(0, 10),
      sk_number: row.sk_number || '',
      reason: row.reason || '',
      offboarding_status: row.status,
    });
    setShowForm(true);
  };

  const openEditFamilyMember = (member: HrmFamilyMember, maritalStatus?: string | null) => {
    setEditingId(member.id);
    setForm({
      ...createEmptyHrmForm(),
      employee_profile_id: member.employee_profile_id,
      full_name: member.full_name,
      relationship: member.relationship,
      child_order: member.child_order ? String(member.child_order) : '',
      gender: member.gender || 'L',
      birth_place: member.birth_place || '',
      birth_date: member.birth_date ? String(member.birth_date).slice(0, 10) : '',
      education_level: member.education_level || '',
      occupation: member.occupation || '',
      marital_status: maritalStatus || 'Kawin',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const empId = form.employee_profile_id || employees[0]?.id;
      if (!empId && !editingId) {
        setError('Pilih pegawai terlebih dahulu.');
        setSubmitting(false);
        return;
      }

      if (submoduleSlug === 'identitas-keluarga') {
        const payload = {
          employee_profile_id: empId,
          full_name: form.full_name,
          relationship: form.relationship,
          child_order: form.child_order ? Number(form.child_order) : undefined,
          gender: form.gender,
          birth_place: form.birth_place || undefined,
          birth_date: form.birth_date || undefined,
          education_level: form.education_level || undefined,
          occupation: form.occupation || undefined,
          marital_status: form.marital_status || undefined,
        };
        if (editingId) {
          await hrmApi.updateFamilyMember(editingId, payload);
        } else {
          await hrmApi.createFamilyMember(payload);
        }
      } else if (isStatusSubmodule) {
        await hrmApi.updateEmployeeStatus(editingId || empId, {
          job_title: form.job_title || undefined,
          employee_category: form.employee_category,
          status_upt: form.status_upt || undefined,
          status_dapodik: form.status_dapodik || undefined,
          rank_grade: form.rank_grade || undefined,
          tmt_entry: form.tmt_entry || undefined,
          is_certified: form.is_certified,
          is_active: form.is_active,
        });
      } else if (submoduleSlug === 'riwayat-pendidikan') {
        const payload = {
          employee_profile_id: empId,
          level: form.level,
          institution_name: form.institution_name,
          entry_year: form.entry_year ? Number(form.entry_year) : undefined,
          graduation_year: form.graduation_year ? Number(form.graduation_year) : undefined,
          front_title: form.front_title || undefined,
          back_title: form.back_title || undefined,
        };
        if (editingId) {
          await hrmApi.updateEducation(editingId, payload);
        } else {
          await hrmApi.createEducation(payload);
        }
      } else if (submoduleSlug === 'riwayat-pekerjaan') {
        const payload = {
          employee_profile_id: empId,
          tier_order: form.tier_order ? Number(form.tier_order) : undefined,
          tier_name: form.tier_name,
          sk_number: form.sk_number || undefined,
          sk_date: form.sk_date || undefined,
          issuing_institution: form.issuing_institution || undefined,
          approving_official: form.approving_official || undefined,
          is_active_tier: form.is_active_tier,
        };
        if (editingId) {
          await hrmApi.updateCareer(editingId, payload);
        } else {
          await hrmApi.createCareer(payload);
        }
      } else if (submoduleSlug === 'sertifikasi-pelatihan') {
        const payload = {
          employee_profile_id: empId,
          certification_type: form.certification_type,
          study_field: form.study_field || undefined,
          certificate_number: form.certificate_number || undefined,
          nrg: form.nrg || undefined,
          participant_number: form.participant_number || undefined,
          issuing_institution: form.issuing_institution || undefined,
          valid_from: form.valid_from || undefined,
          valid_until: form.valid_until || undefined,
          qualification: form.qualification || undefined,
        };
        if (editingId) {
          await hrmApi.updateCertification(editingId, payload);
        } else {
          await hrmApi.createCertification(payload);
        }
      } else if (submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') {
        const payload = {
          employee_profile_id: empId,
          record_type: (submoduleSlug === 'sk-pengangkatan' ? 'sk_pengangkatan' : 'kontrak') as
            | 'kontrak'
            | 'sk_pengangkatan',
          number: form.number,
          title: form.title,
          start_date: form.start_date,
          end_date: form.end_date || undefined,
          issuer: form.issuer || undefined,
          status: form.contract_status,
          notes: form.notes || undefined,
        };
        if (editingId) {
          await hrmApi.updateContract(editingId, payload);
        } else {
          await hrmApi.createContract(payload);
        }
      } else if (submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') {
        const payload = {
          employee_profile_id: empId,
          academic_year_label: form.academic_year_label || '2026/2027',
          role_or_subject: form.role_or_subject,
          weekly_hours: Number(form.weekly_hours || 0),
          equivalence_hours: Number(form.equivalence_hours || 0),
          status: form.assignment_status,
          notes: form.notes || undefined,
        };
        if (editingId) {
          await hrmApi.updateAssignment(editingId, payload);
        } else {
          await hrmApi.createAssignment(payload);
        }
      } else if (submoduleSlug === 'penilaian-kinerja') {
        const payload = {
          employee_profile_id: empId,
          period_label: form.period_label,
          score: Number(form.score || 0),
          predicate: form.predicate || undefined,
          reviewer_name: form.reviewer_name || 'Kepala Sekolah',
          reviewed_at: form.reviewed_at || undefined,
          notes: form.notes || undefined,
        };
        if (editingId) {
          await hrmApi.updatePerformanceReview(editingId, payload);
        } else {
          await hrmApi.createPerformanceReview(payload);
        }
      } else if (submoduleSlug === 'penggajian-tunjangan') {
        const payload = {
          employee_profile_id: empId,
          period_month: form.period_month,
          base_salary: Number(form.base_salary || 0),
          allowances: Number(form.allowances || 0),
          deductions: Number(form.deductions || 0),
          status: form.payroll_status,
          notes: form.notes || undefined,
        };
        if (editingId) {
          await hrmApi.updatePayroll(editingId, payload);
        } else {
          await hrmApi.createPayroll(payload);
        }
      } else if (submoduleSlug === 'pensiun-pemberhentian') {
        const payload = {
          employee_profile_id: empId,
          offboarding_type: form.offboarding_type,
          effective_date: form.effective_date,
          sk_number: form.sk_number || undefined,
          reason: form.reason || undefined,
          status: form.offboarding_status,
        };
        if (editingId) {
          await hrmApi.updateOffboarding(editingId, payload);
        } else {
          await hrmApi.createOffboarding(payload);
        }
      }

      setShowForm(false);
      setEditingId(null);
      setMessage(editingId ? 'Perubahan data kepegawaian berhasil disimpan.' : 'Data kepegawaian berhasil disimpan.');
      await fetchData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menyimpan data kepegawaian.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { id, kind } = pendingDelete;
      if (kind === 'family') await hrmApi.deleteFamilyMember(id);
      else if (kind === 'education') await hrmApi.deleteEducation(id);
      else if (kind === 'career') await hrmApi.deleteCareer(id);
      else if (kind === 'certification') await hrmApi.deleteCertification(id);
      else if (kind === 'contract') await hrmApi.deleteContract(id);
      else if (kind === 'assignment') await hrmApi.deleteAssignment(id);
      else if (kind === 'review') await hrmApi.deletePerformanceReview(id);
      else if (kind === 'payroll') await hrmApi.deletePayroll(id);
      else if (kind === 'offboarding') await hrmApi.deleteOffboarding(id);

      setPendingDelete(null);
      setMessage('Data kepegawaian berhasil dihapus.');
      await fetchData();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Gagal menghapus data kepegawaian.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadSlipPdf = async (row: HrmPayrollRecord) => {
    if (downloadingId) return;
    setDownloadingId(row.id);
    setError(null);
    try {
      const blob = await hrmApi.downloadPayrollPdf(row.id);
      const safeName = (row.employee?.full_name || 'pegawai').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerPdfDownload(blob, `slip-gaji-${row.period_month}-${safeName}.pdf`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal mengunduh PDF slip gaji.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const renderJtmBadge = (totalJp: number) => {
    if (totalJp > 40) {
      return <Badge variant="info">{totalJp} JP (&gt; 40 JP)</Badge>;
    }
    if (totalJp >= 24) {
      return <Badge variant="success">{totalJp} JP (Memenuhi JTM)</Badge>;
    }
    return <Badge variant="warning">{totalJp} JP (Kurang 24 JP)</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="rounded bg-[#0a3d62] px-2 py-0.5 text-[11px] font-bold text-white">
              MODUL 02 — KEPEGAWAIAN (HRM)
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{submodule.title}</h1>
          <p className="text-sm text-slate-600">{submodule.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/master/employees">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Buku Induk Pegawai
            </Button>
          </Link>
          <PermissionGate permission={HRM_PERMISSION}>
            <Button onClick={openCreateForm} size="sm" className="gap-1.5 bg-[#0a3d62] hover:bg-[#0c4a78]">
              <Plus className="h-4 w-4" />
              {isStatusSubmodule ? 'Perbarui Jabatan / Status' : 'Tambah Data'}
            </Button>
          </PermissionGate>
        </div>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Pegawai Aktif</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.active_employees} <span className="text-xs font-normal text-slate-500">/ {summary.total_employees}</span>
                </p>
              </div>
              <Users className="h-5 w-5 text-[#0a3d62]" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Tersertifikasi (Serdik)</p>
                <p className="text-xl font-bold text-slate-900">{summary.certified_employees}</p>
              </div>
              <Award className="h-5 w-5 text-emerald-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Beban Kerja &ge; 24 JP</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.jtm_compliant_teachers}{' '}
                  <span className="text-xs font-normal text-amber-600">
                    ({summary.jtm_non_compliant_teachers} kurang JP)
                  </span>
                </p>
              </div>
              <BarChart3 className="h-5 w-5 text-blue-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Payroll {summary.latest_payroll_period || 'Terbaru'}
                </p>
                <p className="text-lg font-bold text-slate-900">{formatIdr(summary.total_monthly_payroll)}</p>
              </div>
              <Coins className="h-5 w-5 text-amber-600" />
            </CardContent>
          </Card>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <PermissionGate permission={HRM_PERMISSION}>
        {showForm && (
          <Card className="border-slate-300 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
              <CardTitle className="text-base">
                {editingId ? `Ubah Data ${submodule.title}` : `Input ${submodule.title}`}
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
                {!editingId || isStatusSubmodule ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Pilih Pegawai</label>
                    <select
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      value={form.employee_profile_id}
                      disabled={Boolean(editingId && isStatusSubmodule)}
                      onChange={(e) => {
                        const emp = employees.find((item) => item.id === e.target.value);
                        setForm((prev) => ({
                          ...prev,
                          employee_profile_id: e.target.value,
                          ...(isStatusSubmodule && emp
                            ? {
                                job_title: emp.job_title || '',
                                employee_category:
                                  (emp.employee_category as HrmFormState['employee_category']) || 'guru_kepsek',
                                status_upt: emp.status_upt || 'GT/PT',
                                status_dapodik: emp.status_dapodik || '',
                                rank_grade: emp.rank_grade || '',
                                tmt_entry: emp.tmt_entry ? String(emp.tmt_entry).slice(0, 10) : '',
                                is_certified: Boolean(emp.is_certified),
                                is_active: emp.is_active ?? true,
                              }
                            : {}),
                        }));
                      }}
                      required
                    >
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name} {emp.nip ? `(${emp.nip})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {isStatusSubmodule && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jabatan / Tugas Struktural</label>
                      <Input
                        value={form.job_title}
                        onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                        placeholder="Waka Kurikulum / Guru Matematika / Staf TU"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori Unit SDM</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.employee_category}
                        onChange={(e) =>
                          setForm({ ...form, employee_category: e.target.value as HrmFormState['employee_category'] })
                        }
                      >
                        <option value="guru_kepsek">Guru &amp; Kepala Sekolah</option>
                        <option value="ktu">Kepala Tata Usaha (KTU)</option>
                        <option value="tendik">Tenaga Kependidikan (Tendik)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Kepegawaian UPT</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.status_upt}
                        onChange={(e) => setForm({ ...form, status_upt: e.target.value })}
                      >
                        <option value="GT/PT">GT/PT (Guru/Pegawai Tetap)</option>
                        <option value="GTT/PTT">GTT/PTT (Guru/Pegawai Tidak Tetap)</option>
                        <option value="CGT/CPT">CGT/CPT (Calon Tetap)</option>
                        <option value="CGTT/CPTT">CGTT/CPTT</option>
                        <option value="Kontrak">Kontrak</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Dapodik</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.status_dapodik}
                        onChange={(e) => setForm({ ...form, status_dapodik: e.target.value })}
                      >
                        <option value="">- Pilih Status Dapodik -</option>
                        <option value="PNS">PNS</option>
                        <option value="PPPK">PPPK</option>
                        <option value="GTY/PTY">GTY/PTY</option>
                        <option value="Guru Honor Sekolah">Guru Honor Sekolah</option>
                        <option value="Tenaga Honor Sekolah">Tenaga Honor Sekolah</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pangkat / Golongan</label>
                      <Input
                        value={form.rank_grade}
                        onChange={(e) => setForm({ ...form, rank_grade: e.target.value })}
                        placeholder="Contoh: Penata Muda Tk. I / III-b"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">TMT Masuk</label>
                      <Input
                        type="date"
                        value={form.tmt_entry}
                        onChange={(e) => setForm({ ...form, tmt_entry: e.target.value })}
                      />
                    </div>
                    <div className="flex items-center gap-6 pt-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.is_active}
                          onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                        />
                        Status Aktif Mengajar/Bekerja
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.is_certified}
                          onChange={(e) => setForm({ ...form, is_certified: e.target.checked })}
                        />
                        Sudah Serdik
                      </label>
                    </div>
                  </>
                )}

                {submoduleSlug === 'identitas-keluarga' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap Anggota Keluarga</label>
                      <Input
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        placeholder="Nama lengkap sesuai KK"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Hubungan Keluarga</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.relationship}
                        onChange={(e) =>
                          setForm({ ...form, relationship: e.target.value as HrmFormState['relationship'] })
                        }
                      >
                        <option value="pasangan">Pasangan (Suami / Istri)</option>
                        <option value="anak">Anak</option>
                        <option value="orang_tua">Orang Tua</option>
                        <option value="wali">Wali / Tanggungan Lain</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.gender}
                        onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Nikah Pegawai</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.marital_status}
                        onChange={(e) => setForm({ ...form, marital_status: e.target.value })}
                      >
                        <option value="Kawin">Kawin</option>
                        <option value="Belum Kawin">Belum Kawin</option>
                        <option value="Cerai Hidup">Cerai Hidup</option>
                        <option value="Cerai Mati">Cerai Mati</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pendidikan / Pekerjaan</label>
                      <Input
                        value={form.occupation}
                        onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                        placeholder="Pelajar / Wiraswasta / ASN"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'riwayat-pendidikan' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jenjang Pendidikan</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.level}
                        onChange={(e) => setForm({ ...form, level: e.target.value })}
                      >
                        <option value="SMA/SMK">SMA / SMK</option>
                        <option value="D3">D3</option>
                        <option value="D4">D4</option>
                        <option value="S1">S1</option>
                        <option value="S2">S2</option>
                        <option value="S3">S3</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Perguruan Tinggi / Sekolah</label>
                      <Input
                        value={form.institution_name}
                        onChange={(e) => setForm({ ...form, institution_name: e.target.value })}
                        placeholder="Universitas Negeri Malang"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tahun Masuk</label>
                      <Input
                        type="number"
                        value={form.entry_year}
                        onChange={(e) => setForm({ ...form, entry_year: e.target.value })}
                        placeholder="2014"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tahun Lulus</label>
                      <Input
                        type="number"
                        value={form.graduation_year}
                        onChange={(e) => setForm({ ...form, graduation_year: e.target.value })}
                        placeholder="2018"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Gelar Depan</label>
                      <Input
                        value={form.front_title}
                        onChange={(e) => setForm({ ...form, front_title: e.target.value })}
                        placeholder="Drs. / H."
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Gelar Belakang</label>
                      <Input
                        value={form.back_title}
                        onChange={(e) => setForm({ ...form, back_title: e.target.value })}
                        placeholder="S.Pd., M.Pd."
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'riwayat-pekerjaan' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jenjang / Pangkat / Jabatan</label>
                      <Input
                        value={form.tier_name}
                        onChange={(e) => setForm({ ...form, tier_name: e.target.value })}
                        placeholder="Penata Muda / III-a atau Guru Ahli Pertama"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Urutan Jenjang</label>
                      <Input
                        type="number"
                        min={1}
                        value={form.tier_order}
                        onChange={(e) => setForm({ ...form, tier_order: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor SK</label>
                      <Input
                        value={form.sk_number}
                        onChange={(e) => setForm({ ...form, sk_number: e.target.value })}
                        placeholder="012/SK-YYS/2026"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal SK</label>
                      <Input
                        type="date"
                        value={form.sk_date}
                        onChange={(e) => setForm({ ...form, sk_date: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Instansi Penerbit</label>
                      <Input
                        value={form.issuing_institution}
                        onChange={(e) => setForm({ ...form, issuing_institution: e.target.value })}
                        placeholder="P2LP Universitas Negeri Malang"
                      />
                    </div>
                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.is_active_tier}
                          onChange={(e) => setForm({ ...form, is_active_tier: e.target.checked })}
                        />
                        Tandai sebagai Pangkat / Jabatan Aktif Saat Ini
                      </label>
                    </div>
                  </>
                )}

                {submoduleSlug === 'sertifikasi-pelatihan' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Sertifikasi / Pelatihan</label>
                      <Input
                        value={form.certification_type}
                        onChange={(e) => setForm({ ...form, certification_type: e.target.value })}
                        placeholder="Sertifikat Pendidik (PPG) / Diklat Kepala Lab"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Bidang Studi / Kompetensi</label>
                      <Input
                        value={form.study_field}
                        onChange={(e) => setForm({ ...form, study_field: e.target.value })}
                        placeholder="Matematika / Kurikulum Merdeka"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor Sertifikat</label>
                      <Input
                        value={form.certificate_number}
                        onChange={(e) => setForm({ ...form, certificate_number: e.target.value })}
                        placeholder="SERDIK-2026-001"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">NRG (Nomor Registrasi Guru)</label>
                      <Input
                        value={form.nrg}
                        onChange={(e) => setForm({ ...form, nrg: e.target.value })}
                        placeholder="Opsional untuk Serdik"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Lembaga Penyelenggara</label>
                      <Input
                        value={form.issuing_institution}
                        onChange={(e) => setForm({ ...form, issuing_institution: e.target.value })}
                        placeholder="LPTK / Kemendikdasmen"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Terbit</label>
                      <Input
                        type="date"
                        value={form.valid_from}
                        onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                      />
                    </div>
                  </>
                )}

                {(submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor Dokumen</label>
                      <Input
                        value={form.number}
                        onChange={(e) => setForm({ ...form, number: e.target.value })}
                        placeholder="001/SK/2026"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Judul / Perihal</label>
                      <Input
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="SK Pengangkatan GTY / Kontrak Kerja"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Mulai</label>
                      <Input
                        type="date"
                        value={form.start_date}
                        onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Berakhir (Opsional)</label>
                      <Input
                        type="date"
                        value={form.end_date}
                        onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pejabat Penerbit</label>
                      <Input
                        value={form.issuer}
                        onChange={(e) => setForm({ ...form, issuer: e.target.value })}
                        placeholder="Kepala Sekolah / Ketua P2LP"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.contract_status}
                        onChange={(e) =>
                          setForm({ ...form, contract_status: e.target.value as HrmFormState['contract_status'] })
                        }
                      >
                        <option value="aktif">Aktif</option>
                        <option value="diperpanjang">Diperpanjang</option>
                        <option value="berakhir">Berakhir</option>
                        <option value="nonaktif">Nonaktif</option>
                      </select>
                    </div>
                  </>
                )}

                {(submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Mata Pelajaran / Tugas Utama</label>
                      <Input
                        value={form.role_or_subject}
                        onChange={(e) => setForm({ ...form, role_or_subject: e.target.value })}
                        placeholder="Matematika Kelas 7 & 8 + Wali Kelas"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tahun Ajaran</label>
                      <Input
                        value={form.academic_year_label}
                        onChange={(e) => setForm({ ...form, academic_year_label: e.target.value })}
                        placeholder="2026/2027"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">JTM Tatap Muka / Minggu</label>
                      <Input
                        type="number"
                        min={0}
                        max={80}
                        value={form.weekly_hours}
                        onChange={(e) => setForm({ ...form, weekly_hours: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Preset Ekuivalensi Dapodik</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        defaultValue="custom"
                        onChange={(e) => {
                          const found = equivalencePresets.find((p) => p.code === e.target.value);
                          if (found && found.hours > 0) {
                            setForm((prev) => ({
                              ...prev,
                              equivalence_hours: String(found.hours),
                              notes: prev.notes || found.label,
                            }));
                          }
                        }}
                      >
                        {equivalencePresets.map((preset) => (
                          <option key={preset.code} value={preset.code}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jam Ekuivalensi Tugas Tambahan</label>
                      <Input
                        type="number"
                        min={0}
                        max={80}
                        value={form.equivalence_hours}
                        onChange={(e) => setForm({ ...form, equivalence_hours: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Penugasan</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.assignment_status}
                        onChange={(e) =>
                          setForm({ ...form, assignment_status: e.target.value as 'aktif' | 'selesai' })
                        }
                      >
                        <option value="aktif">Aktif</option>
                        <option value="selesai">Selesai</option>
                      </select>
                    </div>
                  </>
                )}

                {submoduleSlug === 'penilaian-kinerja' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Periode Penilaian</label>
                      <Input
                        value={form.period_label}
                        onChange={(e) => setForm({ ...form, period_label: e.target.value })}
                        placeholder="2026 Semester 1"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nilai Kinerja (0 - 100)</label>
                      <Input
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        value={form.score}
                        onChange={(e) => setForm({ ...form, score: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Predikat (Otomatis: {computeAutoPredicate(form.score)})
                      </label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.predicate}
                        onChange={(e) => setForm({ ...form, predicate: e.target.value })}
                      >
                        <option value="">Otomatis berdasarkan skor ({computeAutoPredicate(form.score)})</option>
                        <option value="Amat Baik">Amat Baik (&ge; 91)</option>
                        <option value="Baik">Baik (76 - 90)</option>
                        <option value="Cukup">Cukup (61 - 75)</option>
                        <option value="Kurang">Kurang (&lt; 61)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pejabat Penilai</label>
                      <Input
                        value={form.reviewer_name}
                        onChange={(e) => setForm({ ...form, reviewer_name: e.target.value })}
                        placeholder="Kepala Sekolah"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'penggajian-tunjangan' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Periode Bulan (YYYY-MM)</label>
                      <Input
                        value={form.period_month}
                        onChange={(e) => setForm({ ...form, period_month: e.target.value })}
                        placeholder="2026-12"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Gaji Pokok (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.base_salary}
                        onChange={(e) => setForm({ ...form, base_salary: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tunjangan (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.allowances}
                        onChange={(e) => setForm({ ...form, allowances: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Potongan (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.deductions}
                        onChange={(e) => setForm({ ...form, deductions: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Pencairan</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.payroll_status}
                        onChange={(e) =>
                          setForm({ ...form, payroll_status: e.target.value as HrmFormState['payroll_status'] })
                        }
                      >
                        <option value="draft">Draft</option>
                        <option value="disetujui">Disetujui</option>
                        <option value="dibayar">Sudah Dibayar</option>
                      </select>
                    </div>
                    <div className="flex items-end pb-2 text-xs font-semibold text-[#0a3d62]">
                      Estimasi Gaji Bersih:{' '}
                      {formatIdr(
                        Math.max(
                          0,
                          Number(form.base_salary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0)
                        )
                      )}
                    </div>
                  </>
                )}

                {submoduleSlug === 'pensiun-pemberhentian' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Pemberhentian</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.offboarding_type}
                        onChange={(e) =>
                          setForm({ ...form, offboarding_type: e.target.value as HrmFormState['offboarding_type'] })
                        }
                      >
                        <option value="pensiun">Pensiun / Purna Tugas</option>
                        <option value="mutasi">Mutasi Keluar</option>
                        <option value="berhenti">Berhenti / Mengundurkan Diri</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Efektif</label>
                      <Input
                        type="date"
                        value={form.effective_date}
                        onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor SK</label>
                      <Input
                        value={form.sk_number}
                        onChange={(e) => setForm({ ...form, sk_number: e.target.value })}
                        placeholder="099/SK-PENSIUN/2026"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Status Proses</label>
                      <select
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        value={form.offboarding_status}
                        onChange={(e) =>
                          setForm({ ...form, offboarding_status: e.target.value as 'diproses' | 'selesai' })
                        }
                      >
                        <option value="diproses">Diproses</option>
                        <option value="selesai">Selesai (Nonaktifkan Pegawai &amp; Akun)</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Keterangan / Alasan</label>
                      <Input
                        value={form.reason}
                        onChange={(e) => setForm({ ...form, reason: e.target.value })}
                        placeholder="Batas usia pensiun / Mutasi ke instansi lain"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 md:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={submitting} className="bg-[#0a3d62] hover:bg-[#0c4a78]">
                    {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Data'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </PermissionGate>

      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Daftar {submodule.title}</CardTitle>
            {submoduleSlug === 'beban-kerja' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowWorkloadRecap((v) => !v)}
              >
                {showWorkloadRecap ? 'Lihat Daftar Penugasan' : 'Rekap JTM per Guru (24 JP)'}
              </Button>
            )}
          </div>
          <div className="flex w-full gap-2 sm:w-80">
            <Input
              placeholder="Cari nama pegawai / NIP / nomor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData()}
            />
            <Button variant="outline" size="sm" onClick={fetchData} aria-label="Cari data kepegawaian">
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Memuat data kepegawaian...</p>
          ) : (
            <div className="overflow-x-auto">
              {submoduleSlug === 'identitas-keluarga' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Pegawai</th>
                      <th className="px-4 py-3">Status Nikah</th>
                      <th className="px-4 py-3">Tanggungan Anak</th>
                      <th className="px-4 py-3">Anggota Keluarga Terdaftar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {familyRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data pegawai.
                        </td>
                      </tr>
                    ) : (
                      familyRows.map((emp) => (
                        <tr key={emp.id}>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {emp.full_name}
                            {emp.nip && <span className="block text-xs text-slate-500">NIP {emp.nip}</span>}
                          </td>
                          <td className="px-4 py-3">{emp.marital_status || '-'}</td>
                          <td className="px-4 py-3">{emp.children_count ?? 0} anak</td>
                          <td className="px-4 py-3">
                            {(emp.family_members || []).length === 0 ? (
                              <span className="text-xs text-slate-400">Belum diinput</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {emp.family_members!.map((fm) => (
                                  <span
                                    key={fm.id}
                                    className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs"
                                  >
                                    {fm.full_name} ({fm.relationship})
                                    <PermissionGate permission={HRM_PERMISSION}>
                                      <button
                                        type="button"
                                        onClick={() => openEditFamilyMember(fm, emp.marital_status)}
                                        className="ml-1 text-slate-600 hover:text-slate-900"
                                        title="Edit anggota keluarga"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingDelete({ id: fm.id, label: fm.full_name, kind: 'family' })
                                        }
                                        className="text-red-500 hover:text-red-700"
                                        title="Hapus anggota keluarga"
                                      >
                                        ×
                                      </button>
                                    </PermissionGate>
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : isStatusSubmodule ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nama Pegawai</th>
                      <th className="px-4 py-3">Jabatan</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Status UPT / Dapodik</th>
                      <th className="px-4 py-3">Golongan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data pegawai.
                        </td>
                      </tr>
                    ) : (
                      employees.map((emp) => (
                        <tr key={emp.id}>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {emp.full_name}
                            {emp.nip && <span className="block text-xs text-slate-500">NIP {emp.nip}</span>}
                          </td>
                          <td className="px-4 py-3">{emp.job_title || '-'}</td>
                          <td className="px-4 py-3">{emp.employee_category || '-'}</td>
                          <td className="px-4 py-3">
                            {[emp.status_upt, emp.status_dapodik].filter(Boolean).join(' / ') || '-'}
                          </td>
                          <td className="px-4 py-3">{emp.rank_grade || '-'}</td>
                          <td className="px-4 py-3">
                            <Badge variant={emp.is_active ? 'success' : 'outline'}>
                              {emp.is_active ? 'Aktif' : 'Nonaktif'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditEmployeeStatus(emp)}
                                title="Ubah jabatan / status"
                              >
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'riwayat-pendidikan' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nama Pegawai</th>
                      <th className="px-4 py-3">Jenjang</th>
                      <th className="px-4 py-3">Institusi</th>
                      <th className="px-4 py-3">Gelar</th>
                      <th className="px-4 py-3">Tahun Lulus</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {educationRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada riwayat pendidikan.
                        </td>
                      </tr>
                    ) : (
                      educationRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee_profile?.full_name || '-'}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{r.level}</Badge>
                          </td>
                          <td className="px-4 py-3">{r.institution_name}</td>
                          <td className="px-4 py-3">{[r.front_title, r.back_title].filter(Boolean).join(' ') || '-'}</td>
                          <td className="px-4 py-3">{r.graduation_year || '-'}</td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditEducation(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: `${r.level} ${r.institution_name}`,
                                    kind: 'education',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'riwayat-pekerjaan' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nama Pegawai</th>
                      <th className="px-4 py-3">Jenjang / Pangkat</th>
                      <th className="px-4 py-3">No. SK</th>
                      <th className="px-4 py-3">Tanggal SK</th>
                      <th className="px-4 py-3">Instansi Penerbit</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {careerRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-xs text-slate-500">
                          Belum ada riwayat kepangkatan / karier.
                        </td>
                      </tr>
                    ) : (
                      careerRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee_profile?.full_name || '-'}</td>
                          <td className="px-4 py-3">{r.tier_name}</td>
                          <td className="px-4 py-3">{r.sk_number || '-'}</td>
                          <td className="px-4 py-3">{formatShortDate(r.sk_date)}</td>
                          <td className="px-4 py-3">{r.issuing_institution || '-'}</td>
                          <td className="px-4 py-3">
                            {r.is_active_tier ? (
                              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Aktif</Badge>
                            ) : (
                              <Badge variant="outline">Riwayat</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditCareer(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({ id: r.id, label: r.tier_name, kind: 'career' })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'sertifikasi-pelatihan' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nama Pegawai</th>
                      <th className="px-4 py-3">Jenis Sertifikasi</th>
                      <th className="px-4 py-3">Bidang Studi</th>
                      <th className="px-4 py-3">No. Sertifikat / NRG</th>
                      <th className="px-4 py-3">Penyelenggara</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {certificationRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data sertifikasi / pelatihan.
                        </td>
                      </tr>
                    ) : (
                      certificationRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee_profile?.full_name || '-'}</td>
                          <td className="px-4 py-3">{r.certification_type}</td>
                          <td className="px-4 py-3">{r.study_field || '-'}</td>
                          <td className="px-4 py-3">
                            {r.certificate_number || '-'}
                            {r.nrg && <span className="block text-xs text-slate-500">NRG: {r.nrg}</span>}
                          </td>
                          <td className="px-4 py-3">{r.issuing_institution || '-'}</td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditCertification(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: r.certification_type,
                                    kind: 'certification',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nomor Dokumen</th>
                      <th className="px-4 py-3">Pegawai</th>
                      <th className="px-4 py-3">Judul</th>
                      <th className="px-4 py-3">Masa Berlaku</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contractRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data {submodule.title}.
                        </td>
                      </tr>
                    ) : (
                      contractRows.map((r) => {
                        const remDays = daysUntil(r.end_date);
                        const isExpiring = remDays !== null && remDays >= 0 && remDays <= 30 && r.status === 'aktif';
                        return (
                          <tr key={r.id}>
                            <td className="px-4 py-3 font-medium">{r.number}</td>
                            <td className="px-4 py-3">{r.employee?.full_name || '-'}</td>
                            <td className="px-4 py-3">{r.title}</td>
                            <td className="px-4 py-3">
                              {formatShortDate(r.start_date)} s.d. {r.end_date ? formatShortDate(r.end_date) : 'Tetap'}
                              {isExpiring && (
                                <span className="mt-0.5 block text-[11px] font-semibold text-amber-700">
                                  Segera berakhir ({remDays} hari lagi)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={r.status === 'aktif' ? 'success' : r.status === 'diperpanjang' ? 'info' : 'outline'}>
                                {r.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <PermissionGate permission={HRM_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditContract(r)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingDelete({ id: r.id, label: `${r.number} - ${r.title}`, kind: 'contract' })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </PermissionGate>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'beban-kerja' && showWorkloadRecap ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nama Guru</th>
                      <th className="px-4 py-3">Jumlah Tugas</th>
                      <th className="px-4 py-3">JTM Tatap Muka</th>
                      <th className="px-4 py-3">Ekuivalensi</th>
                      <th className="px-4 py-3">Total Beban (Standar 24 JP)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {workloadRecap.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                          Belum ada rekap beban kerja aktif.
                        </td>
                      </tr>
                    ) : (
                      workloadRecap.map((item) => (
                        <tr key={item.employee_profile_id}>
                          <td className="px-4 py-3 font-medium">{item.employee?.full_name || '-'}</td>
                          <td className="px-4 py-3">{item.assignments_count} penugasan</td>
                          <td className="px-4 py-3">{item.total_weekly_hours} JP</td>
                          <td className="px-4 py-3">{item.total_equivalence_hours} JP</td>
                          <td className="px-4 py-3">{renderJtmBadge(item.total_jp)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Guru</th>
                      <th className="px-4 py-3">Tugas / Mapel</th>
                      <th className="px-4 py-3">JTM / Minggu</th>
                      <th className="px-4 py-3">Ekuivalensi</th>
                      <th className="px-4 py-3">Total JP Pegawai</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignmentRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data penugasan / beban kerja.
                        </td>
                      </tr>
                    ) : (
                      assignmentRows.map((r) => {
                        const totalJp = r.employee_total_jp ?? Number(r.weekly_hours) + Number(r.equivalence_hours);
                        return (
                          <tr key={r.id}>
                            <td className="px-4 py-3 font-medium">{r.employee?.full_name || '-'}</td>
                            <td className="px-4 py-3">
                              {r.role_or_subject}
                              {r.academic_year_label && (
                                <span className="block text-xs text-slate-500">TA {r.academic_year_label}</span>
                              )}
                            </td>
                            <td className="px-4 py-3">{r.weekly_hours} JP</td>
                            <td className="px-4 py-3">{r.equivalence_hours} JP</td>
                            <td className="px-4 py-3">{renderJtmBadge(totalJp)}</td>
                            <td className="px-4 py-3 text-right">
                              <PermissionGate permission={HRM_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditAssignment(r)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingDelete({
                                      id: r.id,
                                      label: r.role_or_subject,
                                      kind: 'assignment',
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </PermissionGate>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'penilaian-kinerja' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Pegawai</th>
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3">Nilai</th>
                      <th className="px-4 py-3">Predikat</th>
                      <th className="px-4 py-3">Penilai</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviewRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada penilaian kinerja.
                        </td>
                      </tr>
                    ) : (
                      reviewRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee?.full_name || '-'}</td>
                          <td className="px-4 py-3">{r.period_label}</td>
                          <td className="px-4 py-3 font-semibold">{r.score}</td>
                          <td className="px-4 py-3">
                            <Badge variant={r.predicate === 'Amat Baik' || r.predicate === 'Baik' ? 'success' : r.predicate === 'Kurang' ? 'danger' : 'warning'}>
                              {r.predicate}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">{r.reviewer_name || '-'}</td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditReview(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({ id: r.id, label: `PKG ${r.period_label}`, kind: 'review' })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'penggajian-tunjangan' ? (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Pegawai</th>
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3">Gaji Pokok</th>
                      <th className="px-4 py-3">Tunjangan</th>
                      <th className="px-4 py-3">Potongan</th>
                      <th className="px-4 py-3">Gaji Bersih</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payrollRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data penggajian.
                        </td>
                      </tr>
                    ) : (
                      payrollRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee?.full_name || '-'}</td>
                          <td className="px-4 py-3">{r.period_month}</td>
                          <td className="px-4 py-3">{formatIdr(r.base_salary)}</td>
                          <td className="px-4 py-3">{formatIdr(r.allowances)}</td>
                          <td className="px-4 py-3 text-red-600">{formatIdr(r.deductions)}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{formatIdr(r.net_salary)}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                r.status === 'dibayar'
                                  ? 'success'
                                  : r.status === 'disetujui'
                                    ? 'info'
                                    : 'outline'
                              }
                            >
                              {r.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1 px-2 text-xs"
                                disabled={downloadingId === r.id}
                                onClick={() => handleDownloadSlipPdf(r)}
                                title="Unduh Slip Gaji PDF"
                              >
                                <Download className="h-3 w-3" />
                                Slip PDF
                              </Button>
                              <PermissionGate permission={HRM_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditPayroll(r)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingDelete({
                                      id: r.id,
                                      label: `Slip ${r.period_month} - ${r.employee?.full_name || ''}`,
                                      kind: 'payroll',
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </PermissionGate>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Pegawai</th>
                      <th className="px-4 py-3">Jenis</th>
                      <th className="px-4 py-3">Tanggal Efektif</th>
                      <th className="px-4 py-3">No. SK</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {offboardingRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data pensiun / pemberhentian.
                        </td>
                      </tr>
                    ) : (
                      offboardingRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium">{r.employee?.full_name || '-'}</td>
                          <td className="px-4 py-3 capitalize">{r.offboarding_type}</td>
                          <td className="px-4 py-3">{formatShortDate(r.effective_date)}</td>
                          <td className="px-4 py-3">{r.sk_number || '-'}</td>
                          <td className="px-4 py-3">
                            <Badge variant={r.status === 'selesai' ? 'default' : 'warning'}>{r.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <PermissionGate permission={HRM_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditOffboarding(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: `${r.offboarding_type} - ${r.employee?.full_name || ''}`,
                                    kind: 'offboarding',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Konfirmasi Hapus Data Kepegawaian"
        description="Data yang dihapus tidak dapat dikembalikan dan akan dicatat dalam log audit."
        affectedItemName={pendingDelete?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        error={deleteError}
      />
    </div>
  );
}
