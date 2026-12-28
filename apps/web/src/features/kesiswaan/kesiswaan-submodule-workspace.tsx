'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  kesiswaanApi,
  KesiswaanAcademicYear,
  KesiswaanAlumniRecord,
  KesiswaanClassHistory,
  KesiswaanClassLookup,
  KesiswaanGuardianSummary,
  KesiswaanMutationRecord,
  KesiswaanOrganizationRecord,
  KesiswaanScholarshipRecord,
  KesiswaanStudentSummary,
  KesiswaanSummaryStats,
  PromotionPreviewResponse,
} from '@/features/kesiswaan/kesiswaan-api';
import {
  createEmptyKesiswaanForm,
  extractErrorMessage,
  formatIdr,
  formatShortDate,
  KesiswaanFormState,
} from '@/features/kesiswaan/kesiswaan-helpers';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PermissionGate } from '@/components/shared/permission-gate';
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  Users,
  Award,
  Coins,
  GraduationCap,
  CreditCard,
  TrendingUp,
} from 'lucide-react';

interface PendingDelete {
  id: string;
  studentId?: string;
  label: string;
  kind: 'family' | 'mutation' | 'scholarship' | 'organization' | 'alumni';
}

const KESISWAAN_WRITE_PERMISSION = ['student.point.write', 'master.student.write'];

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

export function KesiswaanSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const mod = ECOSYSTEM_MODULES.kesiswaan;
  const submodule = mod.submodules[submoduleSlug] ?? Object.values(mod.submodules)[0];

  const [students, setStudents] = useState<KesiswaanStudentSummary[]>([]);
  const [classes, setClasses] = useState<KesiswaanClassLookup[]>([]);
  const [academicYears, setAcademicYears] = useState<KesiswaanAcademicYear[]>([]);
  const [summary, setSummary] = useState<KesiswaanSummaryStats | null>(null);

  const [familyRows, setFamilyRows] = useState<KesiswaanStudentSummary[]>([]);
  const [historyRows, setHistoryRows] = useState<KesiswaanClassHistory[]>([]);
  const [mutationRows, setMutationRows] = useState<KesiswaanMutationRecord[]>([]);
  const [scholarshipRows, setScholarshipRows] = useState<KesiswaanScholarshipRecord[]>([]);
  const [organizationRows, setOrganizationRows] = useState<KesiswaanOrganizationRecord[]>([]);
  const [alumniRows, setAlumniRows] = useState<KesiswaanAlumniRecord[]>([]);

  const [showMassPromotion, setShowMassPromotion] = useState(false);
  const [massYearId, setMassYearId] = useState('');
  const [massSourceClassId, setMassSourceClassId] = useState('');
  const [massTargetClassId, setMassTargetClassId] = useState('');
  const [massEffectiveDate, setMassEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [massPreview, setMassPreview] = useState<PromotionPreviewResponse | null>(null);
  const [massLoading, setMassLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingParentStudentId, setEditingParentStudentId] = useState<string | null>(null);
  const [form, setForm] = useState<KesiswaanFormState>(() => createEmptyKesiswaanForm());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isProfileEditSubmodule =
    submoduleSlug === 'alamat-kontak-darurat' || submoduleSlug === 'riwayat-pendidikan';
  const isWritable = [
    'data-keluarga',
    'alamat-kontak-darurat',
    'riwayat-pendidikan',
    'mutasi-siswa',
    'kenaikan-kelas',
    'kelulusan',
    'beasiswa',
    'organisasi-siswa',
    'alumni',
  ].includes(submoduleSlug);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const term = search.trim() || undefined;
    try {
      const [stuList, clsList, yearList, summaryData] = await Promise.all([
        kesiswaanApi.listStudentsLookup(term),
        kesiswaanApi.listClassesLookup(),
        kesiswaanApi.listAcademicYearsLookup().catch(() => []),
        kesiswaanApi.getSummary().catch(() => null),
      ]);
      setStudents(stuList);
      setClasses(clsList);
      setAcademicYears(yearList);
      if (summaryData) setSummary(summaryData);

      setForm((prev) => ({
        ...prev,
        student_id: prev.student_id || stuList[0]?.id || '',
        target_class_id: prev.target_class_id || clsList[0]?.id || '',
      }));
      if (!massYearId && yearList.length > 0) setMassYearId(yearList[0].id);

      if (submoduleSlug === 'data-keluarga') {
        setFamilyRows(await kesiswaanApi.listFamilies(term));
      } else if (submoduleSlug === 'riwayat-kelas' || submoduleSlug === 'kenaikan-kelas') {
        setHistoryRows(await kesiswaanApi.listClassHistories(term));
      } else if (submoduleSlug === 'mutasi-siswa') {
        setMutationRows(await kesiswaanApi.listMutations(term));
      } else if (submoduleSlug === 'beasiswa') {
        setScholarshipRows(await kesiswaanApi.listScholarships(term));
      } else if (submoduleSlug === 'organisasi-siswa') {
        setOrganizationRows(await kesiswaanApi.listOrganizations(term));
      } else if (submoduleSlug === 'kelulusan' || submoduleSlug === 'alumni') {
        setAlumniRows(await kesiswaanApi.listAlumni(term));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memuat data Kesiswaan.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, search, massYearId]);

  useEffect(() => {
    setShowForm(false);
    setEditingId(null);
    setEditingParentStudentId(null);
    setShowMassPromotion(false);
    setMassPreview(null);
    setPendingDelete(null);
    setDeleteError(null);
    setMessage(null);
    setError(null);
    setForm((prev) => ({
      ...createEmptyKesiswaanForm(),
      student_id: prev.student_id || students[0]?.id || '',
      target_class_id: prev.target_class_id || classes[0]?.id || '',
    }));
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  const fillProfileForm = (stu: KesiswaanStudentSummary, base?: KesiswaanFormState): KesiswaanFormState => ({
    ...(base ?? createEmptyKesiswaanForm()),
    student_id: stu.id,
    address: stu.address || '',
    rt_rw: stu.rt_rw || '',
    village: stu.village || '',
    district: stu.district || '',
    city: stu.city || '',
    phone: stu.phone || '',
    whatsapp_number: stu.whatsapp_number || '',
    living_with: stu.living_with || 'Orang Tua',
    distance_km: stu.distance_km !== null && stu.distance_km !== undefined ? String(stu.distance_km) : '',
    transportation_mode: stu.transportation_mode || '',
    origin_school_name: stu.origin_school_name || '',
    origin_school_npsn: stu.origin_school_npsn || '',
    ijazah_number: stu.ijazah_number || '',
    skhun_number: stu.skhun_number || '',
    sd_study_duration_years: stu.sd_study_duration_years ? String(stu.sd_study_duration_years) : '6',
  });

  const openCreateForm = () => {
    setEditingId(null);
    setEditingParentStudentId(null);
    const empty = createEmptyKesiswaanForm();
    const firstStu = students[0];
    setForm(
      firstStu && isProfileEditSubmodule
        ? fillProfileForm(firstStu, empty)
        : {
            ...empty,
            student_id: firstStu?.id || '',
            target_class_id: classes[0]?.id || '',
          }
    );
    setError(null);
    setMessage(null);
    setShowForm(true);
  };

  const openEditProfile = (stu: KesiswaanStudentSummary) => {
    setEditingId(stu.id);
    setForm(fillProfileForm(stu));
    setShowForm(true);
  };

  const openEditGuardian = (stu: KesiswaanStudentSummary, g: KesiswaanGuardianSummary) => {
    setEditingId(g.id);
    setEditingParentStudentId(stu.id);
    setForm({
      ...createEmptyKesiswaanForm(),
      student_id: stu.id,
      guardian_name: g.full_name,
      relationship: (g.pivot?.relationship as 'ayah' | 'ibu' | 'wali') || 'ayah',
      guardian_phone: g.whatsapp_number || g.phone || '',
      occupation: g.occupation || '',
      is_primary: Boolean(g.pivot?.is_primary),
      child_order: stu.child_order ? String(stu.child_order) : '',
      siblings_count: stu.siblings_count !== null && stu.siblings_count !== undefined ? String(stu.siblings_count) : '',
      living_with: stu.living_with || 'Orang Tua',
    });
    setShowForm(true);
  };

  const openEditMutation = (row: KesiswaanMutationRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKesiswaanForm(),
      student_id: row.student_id,
      mutation_type: row.mutation_type,
      mutation_date: formatShortDate(row.mutation_date),
      origin_or_target_school: row.origin_or_target_school,
      sk_number: row.sk_number || '',
      mutation_status: row.status,
      reason: row.reason || '',
    });
    setShowForm(true);
  };

  const openEditScholarship = (row: KesiswaanScholarshipRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKesiswaanForm(),
      student_id: row.student_id,
      program_name: row.program_name,
      provider: row.provider || '',
      academic_year_label: row.academic_year_label || '2026/2027',
      amount: String(Number(row.amount ?? 0)),
      scholarship_status: row.status,
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditOrganization = (row: KesiswaanOrganizationRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKesiswaanForm(),
      student_id: row.student_id,
      organization_name: row.organization_name,
      position: row.position,
      period_label: row.period_label || '2026/2027',
      organization_status: row.status,
    });
    setShowForm(true);
  };

  const openEditAlumni = (row: KesiswaanAlumniRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyKesiswaanForm(),
      student_id: row.student_id,
      graduation_year: String(row.graduation_year),
      next_institution: row.next_institution || '',
      study_program: row.study_program || '',
      alumni_status: row.current_status || 'lanjut_studi',
      alumni_phone: row.phone || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const stuId = form.student_id || students[0]?.id;
    if (!stuId && !editingId) {
      setError('Pilih siswa terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      if (submoduleSlug === 'data-keluarga') {
        const payload = {
          student_id: stuId,
          guardian_name: form.guardian_name,
          relationship: form.relationship,
          phone: form.guardian_phone || undefined,
          whatsapp_number: form.guardian_phone || undefined,
          occupation: form.occupation || undefined,
          is_primary: form.is_primary,
          child_order: form.child_order ? Number(form.child_order) : undefined,
          siblings_count: form.siblings_count ? Number(form.siblings_count) : undefined,
          living_with: form.living_with || undefined,
        };
        if (editingId && editingParentStudentId) {
          await kesiswaanApi.updateFamilyGuardian(editingParentStudentId, editingId, payload);
        } else {
          await kesiswaanApi.createFamily(payload);
        }
      } else if (isProfileEditSubmodule) {
        const targetStuId = editingId || stuId;
        await kesiswaanApi.updateStudentProfile(
          targetStuId,
          submoduleSlug === 'alamat-kontak-darurat'
            ? {
                address: form.address || undefined,
                rt_rw: form.rt_rw || undefined,
                village: form.village || undefined,
                district: form.district || undefined,
                city: form.city || undefined,
                phone: form.phone || undefined,
                whatsapp_number: form.whatsapp_number || undefined,
                living_with: form.living_with || undefined,
                distance_km: form.distance_km ? Number(form.distance_km) : undefined,
                transportation_mode: form.transportation_mode || undefined,
              }
            : {
                origin_school_name: form.origin_school_name || undefined,
                origin_school_npsn: form.origin_school_npsn || undefined,
                ijazah_number: form.ijazah_number || undefined,
                skhun_number: form.skhun_number || undefined,
                sd_study_duration_years: form.sd_study_duration_years
                  ? Number(form.sd_study_duration_years)
                  : undefined,
              }
        );
      } else if (submoduleSlug === 'kenaikan-kelas') {
        await kesiswaanApi.promoteStudent({
          student_id: stuId,
          target_class_id: form.target_class_id,
          joined_at: form.joined_at,
        });
      } else if (submoduleSlug === 'mutasi-siswa') {
        const payload = {
          student_id: stuId,
          mutation_type: form.mutation_type,
          mutation_date: form.mutation_date,
          origin_or_target_school: form.origin_or_target_school,
          sk_number: form.sk_number || undefined,
          reason: form.reason || undefined,
          status: form.mutation_status,
        };
        if (editingId) {
          await kesiswaanApi.updateMutation(editingId, payload);
        } else {
          await kesiswaanApi.createMutation(payload);
        }
      } else if (submoduleSlug === 'beasiswa') {
        const payload = {
          student_id: stuId,
          program_name: form.program_name,
          provider: form.provider || undefined,
          academic_year_label: form.academic_year_label || '2026/2027',
          amount: Number(form.amount || 0),
          status: form.scholarship_status,
          notes: form.notes || undefined,
        };
        if (editingId) {
          await kesiswaanApi.updateScholarship(editingId, payload);
        } else {
          await kesiswaanApi.createScholarship(payload);
        }
      } else if (submoduleSlug === 'organisasi-siswa') {
        const payload = {
          student_id: stuId,
          organization_name: form.organization_name || 'OSIS',
          position: form.position,
          period_label: form.period_label || '2026/2027',
          status: form.organization_status,
        };
        if (editingId) {
          await kesiswaanApi.updateOrganization(editingId, payload);
        } else {
          await kesiswaanApi.createOrganization(payload);
        }
      } else if (submoduleSlug === 'kelulusan' || submoduleSlug === 'alumni') {
        if (editingId) {
          await kesiswaanApi.updateAlumni(editingId, {
            graduation_year: Number(form.graduation_year || new Date().getFullYear()),
            next_institution: form.next_institution || undefined,
            study_program: form.study_program || undefined,
            current_status: form.alumni_status || 'lanjut_studi',
            phone: form.alumni_phone || undefined,
          });
        } else {
          await kesiswaanApi.graduateStudent({
            student_id: stuId,
            graduation_year: Number(form.graduation_year || new Date().getFullYear()),
            next_institution: form.next_institution || undefined,
            study_program: form.study_program || undefined,
            ijazah_number: form.ijazah_number || undefined,
            current_status: form.alumni_status || 'lanjut_studi',
          });
        }
      }

      setShowForm(false);
      setEditingId(null);
      setEditingParentStudentId(null);
      setMessage(editingId ? 'Perubahan data kesiswaan berhasil disimpan.' : 'Data kesiswaan berhasil disimpan.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menyimpan data kesiswaan.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { id, studentId, kind } = pendingDelete;
      if (kind === 'family' && studentId) await kesiswaanApi.deleteFamilyGuardian(studentId, id);
      else if (kind === 'mutation') await kesiswaanApi.deleteMutation(id);
      else if (kind === 'scholarship') await kesiswaanApi.deleteScholarship(id);
      else if (kind === 'organization') await kesiswaanApi.deleteOrganization(id);
      else if (kind === 'alumni') await kesiswaanApi.deleteAlumni(id);

      setPendingDelete(null);
      setMessage('Data kesiswaan berhasil dihapus.');
      await loadData();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Gagal menghapus data kesiswaan.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadCardPdf = async (stu: KesiswaanStudentSummary) => {
    if (downloadingId) return;
    setDownloadingId(stu.id);
    setError(null);
    try {
      const blob = await kesiswaanApi.downloadStudentCardPdf(stu.id);
      const safeNis = (stu.nis || stu.full_name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerPdfDownload(blob, `kartu-pelajar-${safeNis}.pdf`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal mengunduh PDF kartu pelajar.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePreviewMassPromotion = async () => {
    if (!massYearId || massLoading) return;
    setMassLoading(true);
    setError(null);
    try {
      const preview = await kesiswaanApi.previewMassPromotion({
        source_academic_year_id: massYearId,
        source_class_id: massSourceClassId || undefined,
        default_target_class_id: massTargetClassId || undefined,
      });
      setMassPreview(preview);
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal membuat pratinjau kenaikan kelas massal.'));
    } finally {
      setMassLoading(false);
    }
  };

  const handleExecuteMassPromotion = async () => {
    if (!massPreview || !massYearId || massLoading) return;
    setMassLoading(true);
    setError(null);
    try {
      await kesiswaanApi.executeMassPromotion({
        source_academic_year_id: massYearId,
        effective_date: massEffectiveDate,
        promotions: massPreview.items.map((item) => ({
          student_id: item.student_id,
          action: item.action,
          target_class_id: item.target_class_id ?? undefined,
        })),
      });
      setMassPreview(null);
      setShowMassPromotion(false);
      setMessage(`Eksekusi kenaikan/kelulusan massal (${massPreview.items.length} siswa) berhasil.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal mengeksekusi kenaikan kelas massal.'));
    } finally {
      setMassLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-block rounded bg-[#0a3d62] px-2 py-0.5 text-[11px] font-bold text-white">
            MODUL 03 — KESISWAAN
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{submodule.title}</h1>
          <p className="text-sm text-slate-600">{submodule.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/master/students">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Biodata Siswa
            </Button>
          </Link>
          <Link href="/admin/student-affairs">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Poin &amp; Prestasi
            </Button>
          </Link>
          {submoduleSlug === 'kenaikan-kelas' && (
            <PermissionGate permission={['master.promotion.manage', ...KESISWAAN_WRITE_PERMISSION]}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowMassPromotion((v) => !v)}
                className="gap-1.5"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {showMassPromotion ? 'Tutup Panel Massal' : 'Kenaikan Massal'}
              </Button>
            </PermissionGate>
          )}
          {isWritable && (
            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
              <Button onClick={openCreateForm} size="sm" className="gap-1.5 bg-[#0a3d62] hover:bg-[#0c4a78]">
                <Plus className="h-4 w-4" />
                {isProfileEditSubmodule ? 'Perbarui Data Siswa' : 'Tambah / Proses'}
              </Button>
            </PermissionGate>
          )}
        </div>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Siswa Aktif</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.active_students}{' '}
                  <span className="text-xs font-normal text-slate-500">/ {summary.total_students}</span>
                </p>
              </div>
              <Users className="h-5 w-5 text-[#0a3d62]" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Beasiswa Aktif</p>
                <p className="text-xl font-bold text-slate-900">{summary.active_scholarships}</p>
              </div>
              <Coins className="h-5 w-5 text-amber-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Pengurus OSIS / Org</p>
                <p className="text-xl font-bold text-slate-900">{summary.active_organizations}</p>
              </div>
              <Award className="h-5 w-5 text-blue-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Direktori Alumni</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.alumni_count}{' '}
                  <span className="text-xs font-normal text-slate-500">({summary.mutated_students} mutasi)</span>
                </p>
              </div>
              <GraduationCap className="h-5 w-5 text-emerald-600" />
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
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {submoduleSlug === 'kenaikan-kelas' && showMassPromotion && (
        <PermissionGate permission={['master.promotion.manage', ...KESISWAAN_WRITE_PERMISSION]}>
          <Card className="border-blue-200 bg-blue-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-[#0a3d62]">
                Pratinjau &amp; Eksekusi Kenaikan Kelas / Kelulusan Massal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Tahun Ajaran Asal</label>
                  <select
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                    value={massYearId}
                    onChange={(e) => setMassYearId(e.target.value)}
                  >
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        {ay.name} {ay.is_active ? '(Aktif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Kelas Asal (Opsional)</label>
                  <select
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                    value={massSourceClassId}
                    onChange={(e) => setMassSourceClassId(e.target.value)}
                  >
                    <option value="">Semua Kelas pada Tahun Ajaran</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Kelas Tujuan Default</label>
                  <select
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                    value={massTargetClassId}
                    onChange={(e) => setMassTargetClassId(e.target.value)}
                  >
                    <option value="">Otomatis / Pilih Tujuan</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Tanggal Efektif</label>
                  <Input
                    type="date"
                    value={massEffectiveDate}
                    onChange={(e) => setMassEffectiveDate(e.target.value)}
                    className="bg-white text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" disabled={massLoading || !massYearId} onClick={handlePreviewMassPromotion}>
                  {massLoading ? 'Memproses...' : 'Buat Pratinjau'}
                </Button>
                {massPreview && massPreview.items.length > 0 && (
                  <Button
                    size="sm"
                    disabled={massLoading}
                    onClick={handleExecuteMassPromotion}
                    className="bg-[#0a3d62] hover:bg-[#0c4a78]"
                  >
                    Eksekusi ({massPreview.items.length} Siswa)
                  </Button>
                )}
              </div>
              {massPreview && (
                <div className="rounded border border-slate-200 bg-white p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    Ringkasan Pratinjau: {massPreview.summary.total_students} siswa (Naik:{' '}
                    {massPreview.summary.promote_count}, Lulus: {massPreview.summary.graduate_count}, Tinggal:{' '}
                    {massPreview.summary.retain_count})
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {showForm && isWritable && (
        <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
          <Card className="border-slate-300 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold">
                {editingId ? `Ubah Data ${submodule.title}` : `Input ${submodule.title}`}
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setEditingParentStudentId(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {(!editingId || isProfileEditSubmodule) && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Pilih Siswa</label>
                    <select
                      value={form.student_id}
                      disabled={Boolean(editingId && isProfileEditSubmodule)}
                      onChange={(e) => {
                        const stu = students.find((item) => item.id === e.target.value);
                        if (stu && isProfileEditSubmodule) {
                          setForm(fillProfileForm(stu));
                        } else {
                          setForm((prev) => ({ ...prev, student_id: e.target.value }));
                        }
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      required
                    >
                      <option value="">
                        {students.length === 0 ? '-- Belum ada data siswa --' : '-- Pilih Siswa --'}
                      </option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name} (NIS: {s.nis || '-'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {submoduleSlug === 'data-keluarga' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Orang Tua / Wali</label>
                      <Input
                        required
                        value={form.guardian_name}
                        onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                        placeholder="Contoh: Hendra Wijaya"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Hubungan Keluarga</label>
                      <select
                        value={form.relationship}
                        onChange={(e) =>
                          setForm({ ...form, relationship: e.target.value as 'ayah' | 'ibu' | 'wali' })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="ayah">Ayah</option>
                        <option value="ibu">Ibu</option>
                        <option value="wali">Wali</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">No. HP / WhatsApp</label>
                      <Input
                        value={form.guardian_phone}
                        onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
                        placeholder="08..."
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Pekerjaan</label>
                      <Input
                        value={form.occupation}
                        onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                        placeholder="Karyawan Swasta / Wiraswasta"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Anak Ke- / Jumlah Saudara</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min={1}
                          value={form.child_order}
                          onChange={(e) => setForm({ ...form, child_order: e.target.value })}
                          placeholder="Anak ke-"
                          className="text-xs"
                        />
                        <Input
                          type="number"
                          min={0}
                          value={form.siblings_count}
                          onChange={(e) => setForm({ ...form, siblings_count: e.target.value })}
                          placeholder="Jml saudara"
                          className="text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-5 sm:col-span-2">
                      <input
                        id="is-primary-guardian"
                        type="checkbox"
                        checked={form.is_primary}
                        onChange={(e) => setForm({ ...form, is_primary: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                      <label htmlFor="is-primary-guardian" className="text-xs text-slate-700">
                        Jadikan sebagai Wali Utama (penerima tagihan &amp; notifikasi)
                      </label>
                    </div>
                  </>
                )}

                {submoduleSlug === 'alamat-kontak-darurat' && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium">Alamat Domisili Lengkap</label>
                      <Input
                        required
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="Jl. Semarang No. 5"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">RT / RW</label>
                      <Input
                        value={form.rt_rw}
                        onChange={(e) => setForm({ ...form, rt_rw: e.target.value })}
                        placeholder="002/004"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kelurahan / Kecamatan</label>
                      <Input
                        value={form.village}
                        onChange={(e) => setForm({ ...form, village: e.target.value })}
                        placeholder="Sumbersari, Lowokwaru"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kota / Kabupaten</label>
                      <Input
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        placeholder="Kota Malang"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">No. HP / Kontak Darurat</label>
                      <Input
                        value={form.whatsapp_number}
                        onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value, phone: e.target.value })}
                        placeholder="0812..."
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tinggal Bersama</label>
                      <Input
                        value={form.living_with}
                        onChange={(e) => setForm({ ...form, living_with: e.target.value })}
                        placeholder="Orang Tua / Wali / Kos"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'riwayat-pendidikan' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Sekolah Asal (SD / MI)</label>
                      <Input
                        required
                        value={form.origin_school_name}
                        onChange={(e) => setForm({ ...form, origin_school_name: e.target.value })}
                        placeholder="SDN Percobaan 1 Malang"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">NPSN Sekolah Asal</label>
                      <Input
                        value={form.origin_school_npsn}
                        onChange={(e) => setForm({ ...form, origin_school_npsn: e.target.value })}
                        placeholder="20533..."
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nomor Ijazah SD / MI</label>
                      <Input
                        value={form.ijazah_number}
                        onChange={(e) => setForm({ ...form, ijazah_number: e.target.value })}
                        placeholder="DN-05-SD-..."
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Lama Belajar SD (Tahun)</label>
                      <Input
                        type="number"
                        min={1}
                        max={12}
                        value={form.sd_study_duration_years}
                        onChange={(e) => setForm({ ...form, sd_study_duration_years: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'kenaikan-kelas' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kelas Tujuan</label>
                      <select
                        value={form.target_class_id}
                        onChange={(e) => setForm({ ...form, target_class_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                        required
                      >
                        <option value="">
                          {classes.length === 0 ? '-- Belum ada data kelas --' : '-- Pilih Kelas Tujuan --'}
                        </option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.academic_year?.name ? `(${c.academic_year.name})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Efektif</label>
                      <Input
                        type="date"
                        required
                        value={form.joined_at}
                        onChange={(e) => setForm({ ...form, joined_at: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'mutasi-siswa' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Jenis Mutasi</label>
                      <select
                        value={form.mutation_type}
                        onChange={(e) => setForm({ ...form, mutation_type: e.target.value as 'masuk' | 'keluar' })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="keluar">Mutasi Keluar (Pindah Sekolah)</option>
                        <option value="masuk">Mutasi Masuk (Pindahan)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Sekolah Asal / Tujuan</label>
                      <Input
                        required
                        value={form.origin_or_target_school}
                        onChange={(e) => setForm({ ...form, origin_or_target_school: e.target.value })}
                        placeholder="SMPN 3 Malang"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Mutasi</label>
                      <Input
                        type="date"
                        required
                        value={form.mutation_date}
                        onChange={(e) => setForm({ ...form, mutation_date: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nomor SK Mutasi</label>
                      <Input
                        value={form.sk_number}
                        onChange={(e) => setForm({ ...form, sk_number: e.target.value })}
                        placeholder="422/102/SK-MUT/2026"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Status Proses</label>
                      <select
                        value={form.mutation_status}
                        onChange={(e) =>
                          setForm({ ...form, mutation_status: e.target.value as 'diproses' | 'selesai' })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="selesai">Selesai (Sinkronkan Status Siswa)</option>
                        <option value="diproses">Diproses</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Alasan Mutasi</label>
                      <Input
                        value={form.reason}
                        onChange={(e) => setForm({ ...form, reason: e.target.value })}
                        placeholder="Kepindahan domisili orang tua"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'beasiswa' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Program Beasiswa</label>
                      <Input
                        required
                        value={form.program_name}
                        onChange={(e) => setForm({ ...form, program_name: e.target.value })}
                        placeholder="PIP Kemendikdasmen / Beasiswa Prestasi"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Pemberi Beasiswa</label>
                      <Input
                        value={form.provider}
                        onChange={(e) => setForm({ ...form, provider: e.target.value })}
                        placeholder="Kemendikdasmen / P2LP UM"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nominal (Rp)</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.amount}
                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Periode &amp; Status</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={form.academic_year_label}
                          onChange={(e) => setForm({ ...form, academic_year_label: e.target.value })}
                          placeholder="2026/2027"
                          className="text-xs"
                        />
                        <select
                          value={form.scholarship_status}
                          onChange={(e) =>
                            setForm({ ...form, scholarship_status: e.target.value as 'aktif' | 'selesai' })
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-xs"
                        >
                          <option value="aktif">Aktif</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {submoduleSlug === 'organisasi-siswa' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Organisasi</label>
                      <select
                        value={form.organization_name}
                        onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="OSIS">OSIS</option>
                        <option value="MPK">MPK</option>
                        <option value="Pramuka">Dewan Galang / Pramuka</option>
                        <option value="PMR">PMR</option>
                        <option value="Paskibra">Paskibra</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Jabatan</label>
                      <Input
                        required
                        value={form.position}
                        onChange={(e) => setForm({ ...form, position: e.target.value })}
                        placeholder="Ketua OSIS / Sekretaris / Koordinator Sekbid"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Masa Bakti / Periode</label>
                      <Input
                        value={form.period_label}
                        onChange={(e) => setForm({ ...form, period_label: e.target.value })}
                        placeholder="2026/2027"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Status Kepengurusan</label>
                      <select
                        value={form.organization_status}
                        onChange={(e) =>
                          setForm({ ...form, organization_status: e.target.value as 'aktif' | 'purna' })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="aktif">Aktif</option>
                        <option value="purna">Purna</option>
                      </select>
                    </div>
                  </>
                )}

                {(submoduleSlug === 'kelulusan' || submoduleSlug === 'alumni') && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tahun Lulus</label>
                      <Input
                        type="number"
                        required
                        value={form.graduation_year}
                        onChange={(e) => setForm({ ...form, graduation_year: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Sekolah Lanjutan (SMA / SMK / MA)</label>
                      <Input
                        value={form.next_institution}
                        onChange={(e) => setForm({ ...form, next_institution: e.target.value })}
                        placeholder="SMA Negeri 1 Malang"
                        className="text-xs"
                      />
                    </div>
                    {!editingId ? (
                      <div>
                        <label className="mb-1 block text-xs font-medium">Nomor Ijazah SMP (Opsional)</label>
                        <Input
                          value={form.ijazah_number}
                          onChange={(e) => setForm({ ...form, ijazah_number: e.target.value })}
                          placeholder="DN-05-SMP-..."
                          className="text-xs"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1 block text-xs font-medium">Kontak Alumni (HP / WA)</label>
                        <Input
                          value={form.alumni_phone}
                          onChange={(e) => setForm({ ...form, alumni_phone: e.target.value })}
                          placeholder="08..."
                          className="text-xs"
                        />
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs font-medium">Status Penelusuran</label>
                      <select
                        value={form.alumni_status}
                        onChange={(e) => setForm({ ...form, alumni_status: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="lanjut_studi">Lanjut Studi (SMA/SMK/MA)</option>
                        <option value="bekerja">Bekerja</option>
                        <option value="wirausaha">Wirausaha</option>
                        <option value="lainnya">Lainnya / Belum terdata</option>
                      </select>
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                      setEditingParentStudentId(null);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="bg-[#0a3d62] hover:bg-[#0c4a78]">
                    {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-sm font-semibold">Daftar {submodule.title}</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari nama siswa / NIS / sekolah..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadData} className="text-xs">
              Cari
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data kesiswaan...</p>
          ) : (
            <div className="overflow-x-auto">
              {submoduleSlug === 'data-keluarga' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Info Keluarga</th>
                      <th className="px-3 py-2">Orang Tua / Wali</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {familyRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-500">
                          Belum ada data keluarga siswa.
                        </td>
                      </tr>
                    ) : (
                      familyRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{r.full_name}</div>
                            <div className="text-[11px] font-normal text-slate-500">
                              NIS: {r.nis || '-'}
                              {r.active_classes?.[0]?.name ? ` • ${r.active_classes[0].name}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            <div>
                              {r.child_order ? `Anak ke-${r.child_order}` : 'Anak ke- (-)'}
                              {r.siblings_count !== null && r.siblings_count !== undefined
                                ? ` • ${r.siblings_count} saudara`
                                : ''}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {r.living_with ? `Tinggal: ${r.living_with}` : 'Tinggal bersama orang tua'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {Array.isArray(r.guardians) && r.guardians.length > 0 ? (
                              <div className="space-y-1">
                                {r.guardians.map((g) => (
                                  <div
                                    key={g.id}
                                    className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1"
                                  >
                                    <div>
                                      <span className="font-medium capitalize text-slate-800">
                                        {g.pivot?.relationship || 'wali'}: {g.full_name}
                                      </span>
                                      {g.pivot?.is_primary && (
                                        <Badge variant="success" className="ml-1.5 text-[10px]">
                                          Utama
                                        </Badge>
                                      )}
                                      <div className="text-[11px] text-slate-500">
                                        {g.whatsapp_number || g.phone || '-'}
                                        {g.occupation ? ` • ${g.occupation}` : ''}
                                      </div>
                                    </div>
                                    <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                                      <div className="flex items-center gap-1">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 px-1.5 text-slate-600"
                                          onClick={() => openEditGuardian(r, g)}
                                          title="Edit wali"
                                        >
                                          <Pencil className="h-3 w-3" />
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 px-1.5 text-rose-600"
                                          onClick={() =>
                                            setPendingDelete({
                                              id: g.id,
                                              studentId: r.id,
                                              label: `${g.full_name} (Wali ${r.full_name})`,
                                              kind: 'family',
                                            })
                                          }
                                          title="Lepas relasi wali"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    </PermissionGate>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400">Belum ada data orang tua/wali</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={Array.isArray(r.guardians) && r.guardians.length > 0 ? 'success' : 'outline'}>
                              {Array.isArray(r.guardians) && r.guardians.length > 0 ? 'Tercatat' : 'Belum Lengkap'}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'alamat-kontak-darurat' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">NIS / Nama Siswa</th>
                      <th className="px-3 py-2">Alamat Domisili</th>
                      <th className="px-3 py-2">Kontak / WA</th>
                      <th className="px-3 py-2">Tinggal Bersama</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada data siswa.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {s.full_name}
                            <span className="block text-[11px] font-normal text-slate-500">NIS {s.nis}</span>
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {s.address || '-'}
                            {(s.rt_rw || s.city) && (
                              <span className="block text-[11px] text-slate-500">
                                {[s.rt_rw ? `RT/RW ${s.rt_rw}` : null, s.village, s.city].filter(Boolean).join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">{s.whatsapp_number || s.phone || '-'}</td>
                          <td className="px-3 py-2">{s.living_with || '-'}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditProfile(s)}>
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
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">NIS / Nama Siswa</th>
                      <th className="px-3 py-2">Sekolah Asal (SD/MI)</th>
                      <th className="px-3 py-2">No. Ijazah SD</th>
                      <th className="px-3 py-2">Tanggal Masuk</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada data siswa.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {s.full_name}
                            <span className="block text-[11px] font-normal text-slate-500">NIS {s.nis}</span>
                          </td>
                          <td className="px-3 py-2">
                            {s.origin_school_name || '-'}
                            {s.origin_school_npsn && (
                              <span className="block text-[11px] text-slate-500">NPSN {s.origin_school_npsn}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">{s.ijazah_number || '-'}</td>
                          <td className="px-3 py-2">{formatShortDate(s.entry_date)}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditProfile(s)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'riwayat-kelas' || submoduleSlug === 'kenaikan-kelas' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">NIS / Nama Siswa</th>
                      <th className="px-3 py-2">Tahun Ajaran</th>
                      <th className="px-3 py-2">Rombel / Kelas</th>
                      <th className="px-3 py-2">Wali Kelas</th>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {historyRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada riwayat penempatan kelas.
                        </td>
                      </tr>
                    ) : (
                      historyRows.map((h) => (
                        <tr key={h.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {h.student?.full_name || '-'}
                            <span className="block text-[11px] font-normal text-slate-500">
                              NIS {h.student?.nis || '-'}
                            </span>
                          </td>
                          <td className="px-3 py-2">{h.class?.academic_year?.name || '-'}</td>
                          <td className="px-3 py-2 font-medium">{h.class?.name || '-'}</td>
                          <td className="px-3 py-2">{h.class?.homeroom_teacher?.full_name || '-'}</td>
                          <td className="px-3 py-2">
                            {formatShortDate(h.joined_at)} s.d. {h.left_at ? formatShortDate(h.left_at) : 'Sekarang'}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={h.left_at ? 'outline' : 'success'}>
                              {h.left_at ? 'Selesai / Naik' : 'Aktif'}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'mutasi-siswa' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Jenis Mutasi</th>
                      <th className="px-3 py-2">Sekolah Asal / Tujuan</th>
                      <th className="px-3 py-2">No. SK</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {mutationRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada data mutasi siswa.
                        </td>
                      </tr>
                    ) : (
                      mutationRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2">{formatShortDate(r.mutation_date)}</td>
                          <td className="px-3 py-2 font-medium">{r.student?.full_name || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={r.mutation_type === 'keluar' ? 'warning' : 'info'}>
                              Mutasi {r.mutation_type}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">{r.origin_or_target_school}</td>
                          <td className="px-3 py-2">{r.sk_number || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={r.status === 'selesai' ? 'success' : 'outline'}>{r.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditMutation(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: `Mutasi ${r.mutation_type} - ${r.student?.full_name || ''}`,
                                    kind: 'mutation',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'beasiswa' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Program Beasiswa</th>
                      <th className="px-3 py-2">Pemberi</th>
                      <th className="px-3 py-2">Nominal</th>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {scholarshipRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada data beasiswa.
                        </td>
                      </tr>
                    ) : (
                      scholarshipRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-medium">{r.student?.full_name || '-'}</td>
                          <td className="px-3 py-2">{r.program_name}</td>
                          <td className="px-3 py-2">{r.provider || '-'}</td>
                          <td className="px-3 py-2 font-semibold">{formatIdr(r.amount)}</td>
                          <td className="px-3 py-2">{r.academic_year_label || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={r.status === 'aktif' ? 'success' : 'outline'}>{r.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditScholarship(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: `${r.program_name} - ${r.student?.full_name || ''}`,
                                    kind: 'scholarship',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'organisasi-siswa' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Kelas</th>
                      <th className="px-3 py-2">Organisasi</th>
                      <th className="px-3 py-2">Jabatan</th>
                      <th className="px-3 py-2">Masa Bakti</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {organizationRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          Belum ada data pengurus organisasi siswa.
                        </td>
                      </tr>
                    ) : (
                      organizationRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-medium">{r.student?.full_name || '-'}</td>
                          <td className="px-3 py-2">{r.student?.active_classes?.[0]?.name || '-'}</td>
                          <td className="px-3 py-2">{r.organization_name}</td>
                          <td className="px-3 py-2">{r.position}</td>
                          <td className="px-3 py-2">{r.period_label || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={r.status === 'aktif' ? 'success' : 'outline'}>{r.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditOrganization(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: r.id,
                                    label: `${r.organization_name} (${r.position})`,
                                    kind: 'organization',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'kartu-pelajar' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">NIS / NISN</th>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Kelas Aktif</th>
                      <th className="px-3 py-2">Status Foto</th>
                      <th className="px-3 py-2">Status Siswa</th>
                      <th className="px-3 py-2 text-right">Kartu Pelajar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada data siswa.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2">
                            <div className="font-medium">{s.nis}</div>
                            <div className="text-[11px] text-slate-500">NISN: {s.nisn}</div>
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{s.full_name}</td>
                          <td className="px-3 py-2">{s.active_classes?.[0]?.name || 'Belum terplotting'}</td>
                          <td className="px-3 py-2">
                            <Badge variant={s.photo_file_id ? 'success' : 'warning'}>
                              {s.photo_file_id ? 'Foto Tersedia' : 'Inisial (Belum Foto)'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={s.status === 'aktif' ? 'success' : 'outline'}>{s.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={downloadingId === s.id}
                              onClick={() => handleDownloadCardPdf(s)}
                              className="h-7 gap-1 px-2 text-xs"
                            >
                              <CreditCard className="h-3 w-3" />
                              <Download className="h-3 w-3" />
                              Cetak Kartu PDF
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Angkatan</th>
                      <th className="px-3 py-2">NIS / Nama Alumni</th>
                      <th className="px-3 py-2">No. Ijazah</th>
                      <th className="px-3 py-2">Sekolah Lanjutan</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {alumniRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada data kelulusan / alumni.
                        </td>
                      </tr>
                    ) : (
                      alumniRows.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-semibold">{a.graduation_year}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {a.student?.full_name || '-'}
                            <span className="block text-[11px] font-normal text-slate-500">
                              NIS {a.student?.nis || '-'}
                            </span>
                          </td>
                          <td className="px-3 py-2">{a.student?.ijazah_number || '-'}</td>
                          <td className="px-3 py-2">{a.next_institution || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant="info">{a.current_status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={KESISWAAN_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditAlumni(a)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPendingDelete({
                                    id: a.id,
                                    label: `Alumni ${a.student?.full_name || ''} (${a.graduation_year})`,
                                    kind: 'alumni',
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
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
        title="Konfirmasi Hapus Data Kesiswaan"
        description="Data yang dihapus akan dicatat dalam log audit sistem."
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
