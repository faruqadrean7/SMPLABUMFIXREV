'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  akademikApi,
  AkademikAssessmentRecord,
  AkademikCalendarEventRecord,
  AkademikClassLookup,
  AkademikCurriculumRecord,
  AkademikLearningOutcomeRecord,
  AkademikLessonModuleRecord,
  AkademikSubjectLookup,
  AkademikSummaryStats,
  AkademikTeacherLookup,
  AkademikTeachingAssignmentRecord,
} from '@/features/akademik/akademik-api';
import {
  AkademikFormState,
  createEmptyAkademikForm,
  extractErrorMessage,
  formatShortDate,
} from '@/features/akademik/akademik-helpers';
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
  Pencil,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  BookOpen,
  Calendar,
  BookMarked,
  FileQuestion,
} from 'lucide-react';

interface PendingDelete {
  id: string;
  label: string;
  kind: 'curriculum' | 'outcome' | 'calendar' | 'module' | 'assessment';
}

const AKADEMIK_WRITE_PERMISSION = [
  'academic.schedule.manage',
  'academic.grade.write',
  'master.subject.manage',
  'master.class.manage',
  'master.academic_year.manage',
];

export function AkademikSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const mod = ECOSYSTEM_MODULES.akademik;
  const submodule = mod.submodules[submoduleSlug] ?? Object.values(mod.submodules)[0];

  const [summary, setSummary] = useState<AkademikSummaryStats | null>(null);
  const [subjects, setSubjects] = useState<AkademikSubjectLookup[]>([]);
  const [teachers, setTeachers] = useState<AkademikTeacherLookup[]>([]);
  const [classes, setClasses] = useState<AkademikClassLookup[]>([]);

  const [curriculumRows, setCurriculumRows] = useState<AkademikCurriculumRecord[]>([]);
  const [assignmentRows, setAssignmentRows] = useState<AkademikTeachingAssignmentRecord[]>([]);
  const [homeroomRows, setHomeroomRows] = useState<AkademikClassLookup[]>([]);
  const [outcomeRows, setOutcomeRows] = useState<AkademikLearningOutcomeRecord[]>([]);
  const [calendarRows, setCalendarRows] = useState<AkademikCalendarEventRecord[]>([]);
  const [moduleRows, setModuleRows] = useState<AkademikLessonModuleRecord[]>([]);
  const [assessmentRows, setAssessmentRows] = useState<AkademikAssessmentRecord[]>([]);

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AkademikFormState>(() => createEmptyAkademikForm());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isHomeroomGroup = ['wali-kelas', 'kenaikan-kelas', 'kelulusan'].includes(submoduleSlug);
  const isWritable = [
    'kurikulum',
    'wali-kelas',
    'capaian-pembelajaran',
    'kalender-akademik',
    'modul-ajar',
    'uts-uas-asesmen',
  ].includes(submoduleSlug);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const term = search.trim() || undefined;
    try {
      const [subList, tchList, clsList, sumData, curList] = await Promise.all([
        akademikApi.listSubjectsLookup(),
        akademikApi.listTeachersLookup().catch(() => []),
        akademikApi.listClassesLookup().catch(() => []),
        akademikApi.getSummary().catch(() => null),
        akademikApi.listCurriculums(submoduleSlug === 'kurikulum' ? term : undefined),
      ]);
      setSubjects(subList);
      setTeachers(tchList);
      setClasses(clsList);
      setCurriculumRows(curList);
      if (sumData) setSummary(sumData);

      setForm((prev) => ({
        ...prev,
        subject_id: prev.subject_id || subList[0]?.id || '',
        teacher_id: prev.teacher_id || tchList[0]?.id || '',
        class_id: prev.class_id || clsList[0]?.id || '',
        curriculum_id: prev.curriculum_id || curList[0]?.id || '',
      }));

      if (submoduleSlug === 'guru-pengampu') {
        setAssignmentRows(await akademikApi.listTeachingAssignments(term));
      } else if (isHomeroomGroup) {
        setHomeroomRows(await akademikApi.listHomerooms(term));
      } else if (submoduleSlug === 'capaian-pembelajaran') {
        setOutcomeRows(await akademikApi.listLearningOutcomes(term));
      } else if (submoduleSlug === 'kalender-akademik') {
        setCalendarRows(await akademikApi.listCalendarEvents(term));
      } else if (submoduleSlug === 'modul-ajar') {
        setModuleRows(await akademikApi.listLessonModules(term));
      } else if (submoduleSlug === 'uts-uas-asesmen') {
        setAssessmentRows(await akademikApi.listAssessments(term));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memuat data Akademik.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, search, isHomeroomGroup]);

  useEffect(() => {
    setShowForm(false);
    setEditingId(null);
    setPendingDelete(null);
    setDeleteError(null);
    setMessage(null);
    setError(null);
    setForm((prev) => ({
      ...createEmptyAkademikForm(),
      subject_id: prev.subject_id || subjects[0]?.id || '',
      teacher_id: prev.teacher_id || teachers[0]?.id || '',
      class_id: prev.class_id || classes[0]?.id || '',
      curriculum_id: prev.curriculum_id || curriculumRows[0]?.id || '',
    }));
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  const openCreateForm = () => {
    setEditingId(null);
    const empty = createEmptyAkademikForm();
    setForm({
      ...empty,
      subject_id: subjects[0]?.id || '',
      teacher_id: teachers[0]?.id || '',
      class_id: classes[0]?.id || '',
      curriculum_id: curriculumRows[0]?.id || '',
    });
    setError(null);
    setMessage(null);
    setShowForm(true);
  };

  const openEditHomeroom = (cls: AkademikClassLookup) => {
    setEditingId(cls.id);
    setForm({
      ...createEmptyAkademikForm(),
      class_id: cls.id,
      teacher_id: cls.homeroom_teacher?.id || '',
    });
    setShowForm(true);
  };

  const openEditCurriculum = (row: AkademikCurriculumRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyAkademikForm(),
      code: row.code,
      name: row.name,
      effective_year: row.effective_year,
      is_active: row.is_active,
      description: row.description || '',
    });
    setShowForm(true);
  };

  const openEditOutcome = (row: AkademikLearningOutcomeRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyAkademikForm(),
      curriculum_id: row.curriculum_id || '',
      subject_id: row.subject_id || '',
      code: row.code,
      phase: row.phase,
      description: row.description,
      outcome_status: row.status,
    });
    setShowForm(true);
  };

  const openEditCalendar = (row: AkademikCalendarEventRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyAkademikForm(),
      title: row.title,
      category: row.category,
      start_date: formatShortDate(row.start_date),
      end_date: row.end_date ? formatShortDate(row.end_date) : '',
      semester_label: row.semester_label || 'Ganjil 2026/2027',
      description: row.description || '',
    });
    setShowForm(true);
  };

  const openEditModule = (row: AkademikLessonModuleRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyAkademikForm(),
      subject_id: row.subject_id || '',
      teacher_id: row.teacher_id || '',
      title: row.title,
      grade_level: row.grade_level || 'Kelas 7',
      semester_label: row.semester_label || 'Ganjil',
      module_status: row.status,
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const openEditAssessment = (row: AkademikAssessmentRecord) => {
    setEditingId(row.id);
    setForm({
      ...createEmptyAkademikForm(),
      subject_id: row.subject_id || '',
      class_id: row.class_id || '',
      title: row.title,
      assessment_type: row.assessment_type,
      assessment_date: formatShortDate(row.assessment_date),
      weight_percent: String(row.weight_percent ?? 30),
      assessment_status: row.status,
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
      if (submoduleSlug === 'wali-kelas') {
        const targetClassId = editingId || form.class_id;
        await akademikApi.assignHomeroom(targetClassId, form.teacher_id || null);
      } else if (submoduleSlug === 'kurikulum') {
        const payload = {
          code: form.code,
          name: form.name,
          effective_year: form.effective_year || '2026/2027',
          is_active: form.is_active,
          description: form.description || undefined,
        };
        if (editingId) await akademikApi.updateCurriculum(editingId, payload);
        else await akademikApi.createCurriculum(payload);
      } else if (submoduleSlug === 'capaian-pembelajaran') {
        const payload = {
          curriculum_id: form.curriculum_id || undefined,
          subject_id: form.subject_id || undefined,
          code: form.code,
          phase: form.phase || 'Fase D',
          description: form.description,
          status: form.outcome_status,
        };
        if (editingId) await akademikApi.updateLearningOutcome(editingId, payload);
        else await akademikApi.createLearningOutcome(payload);
      } else if (submoduleSlug === 'kalender-akademik') {
        const payload = {
          title: form.title,
          category: form.category,
          start_date: form.start_date,
          end_date: form.end_date || undefined,
          semester_label: form.semester_label || 'Ganjil 2026/2027',
          description: form.description || undefined,
        };
        if (editingId) await akademikApi.updateCalendarEvent(editingId, payload);
        else await akademikApi.createCalendarEvent(payload);
      } else if (submoduleSlug === 'modul-ajar') {
        const payload = {
          subject_id: form.subject_id || undefined,
          teacher_id: form.teacher_id || undefined,
          title: form.title,
          grade_level: form.grade_level || 'Kelas 7',
          semester_label: form.semester_label || 'Ganjil',
          status: form.module_status,
          notes: form.notes || undefined,
        };
        if (editingId) await akademikApi.updateLessonModule(editingId, payload);
        else await akademikApi.createLessonModule(payload);
      } else if (submoduleSlug === 'uts-uas-asesmen') {
        const payload = {
          subject_id: form.subject_id || undefined,
          class_id: form.class_id || undefined,
          title: form.title,
          assessment_type: form.assessment_type,
          assessment_date: form.assessment_date,
          weight_percent: Number(form.weight_percent || 30),
          status: form.assessment_status,
        };
        if (editingId) await akademikApi.updateAssessment(editingId, payload);
        else await akademikApi.createAssessment(payload);
      }

      setShowForm(false);
      setEditingId(null);
      setMessage(editingId ? 'Perubahan data akademik berhasil disimpan.' : 'Data akademik berhasil disimpan.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menyimpan data akademik.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickApproveModule = async (row: AkademikLessonModuleRecord) => {
    try {
      await akademikApi.updateLessonModule(row.id, { status: 'disetujui' });
      setMessage(`Modul ajar "${row.title}" telah disetujui.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal menyetujui modul ajar.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { id, kind } = pendingDelete;
      if (kind === 'curriculum') await akademikApi.deleteCurriculum(id);
      else if (kind === 'outcome') await akademikApi.deleteLearningOutcome(id);
      else if (kind === 'calendar') await akademikApi.deleteCalendarEvent(id);
      else if (kind === 'module') await akademikApi.deleteLessonModule(id);
      else if (kind === 'assessment') await akademikApi.deleteAssessment(id);

      setPendingDelete(null);
      setMessage('Data akademik berhasil dihapus.');
      await loadData();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Gagal menghapus data akademik.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-block rounded bg-[#0a3d62] px-2 py-0.5 text-[11px] font-bold text-white">
            MODUL 04 — AKADEMIK &amp; KURIKULUM
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{submodule.title}</h1>
          <p className="text-sm text-slate-600">{submodule.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/academic/schedules">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Jadwal Pelajaran
            </Button>
          </Link>
          <Link href="/admin/academic/report-cards">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Rapor Semester
            </Button>
          </Link>
          {isWritable && (
            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
              <Button onClick={openCreateForm} size="sm" className="gap-1.5 bg-[#0a3d62] hover:bg-[#0c4a78]">
                <Plus className="h-4 w-4" />
                {submoduleSlug === 'wali-kelas' ? 'Tetapkan Wali Kelas' : 'Tambah Data'}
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
                <p className="text-xs font-medium text-slate-500">Kurikulum Aktif</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.active_curriculums}{' '}
                  <span className="text-xs font-normal text-slate-500">/ {summary.total_curriculums}</span>
                </p>
              </div>
              <BookOpen className="h-5 w-5 text-[#0a3d62]" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Wali Kelas Terisi</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.assigned_homerooms}{' '}
                  <span className="text-xs font-normal text-slate-500">/ {summary.homeroom_classes} kelas</span>
                </p>
              </div>
              <Calendar className="h-5 w-5 text-emerald-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Modul Ajar Disetujui</p>
                <p className="text-xl font-bold text-slate-900">
                  {summary.approved_modules_count}{' '}
                  <span className="text-xs font-normal text-amber-600">({summary.draft_modules_count} draft)</span>
                </p>
              </div>
              <BookMarked className="h-5 w-5 text-blue-600" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Asesmen Terjadwal</p>
                <p className="text-xl font-bold text-slate-900">{summary.scheduled_assessments_count}</p>
              </div>
              <FileQuestion className="h-5 w-5 text-amber-600" />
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

      {showForm && isWritable && (
        <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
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
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {submoduleSlug === 'wali-kelas' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Rombongan Belajar / Kelas</label>
                      <select
                        value={form.class_id}
                        disabled={Boolean(editingId)}
                        onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                        required
                      >
                        <option value="">-- Pilih Kelas --</option>
                        {classes.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name} {cls.academic_year?.name ? `(${cls.academic_year.name})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Guru Wali Kelas</label>
                      <select
                        value={form.teacher_id}
                        onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Kosongkan Wali Kelas --</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name} {t.nip ? `(${t.nip})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {submoduleSlug === 'kurikulum' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kode Kurikulum</label>
                      <Input
                        required
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                        placeholder="KM-2026"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Kurikulum</label>
                      <Input
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Kurikulum Merdeka SMP LAB"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tahun Berlaku</label>
                      <Input
                        value={form.effective_year}
                        onChange={(e) => setForm({ ...form, effective_year: e.target.value })}
                        placeholder="2026/2027"
                        className="text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-5">
                      <input
                        id="cur-is-active"
                        type="checkbox"
                        checked={form.is_active}
                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      />
                      <label htmlFor="cur-is-active" className="text-xs text-slate-700">
                        Kurikulum Aktif Digunakan
                      </label>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium">Deskripsi</label>
                      <Input
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Penjelasan struktur fase / alokasi P5"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'capaian-pembelajaran' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Mata Pelajaran</label>
                      <select
                        value={form.subject_id}
                        onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Pilih Mata Pelajaran --</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kurikulum Acuan</label>
                      <select
                        value={form.curriculum_id}
                        onChange={(e) => setForm({ ...form, curriculum_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Pilih Kurikulum (Opsional) --</option>
                        {curriculumRows.map((cur) => (
                          <option key={cur.id} value={cur.id}>
                            {cur.code} - {cur.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kode CP / TP</label>
                      <Input
                        required
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                        placeholder="CP-MTK-D1"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Fase</label>
                      <select
                        value={form.phase}
                        onChange={(e) => setForm({ ...form, phase: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="Fase A">Fase A (Kelas 1-2)</option>
                        <option value="Fase B">Fase B (Kelas 3-4)</option>
                        <option value="Fase C">Fase C (Kelas 5-6)</option>
                        <option value="Fase D">Fase D (SMP Kelas 7-9)</option>
                        <option value="Fase E">Fase E (Kelas 10)</option>
                        <option value="Fase F">Fase F (Kelas 11-12)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium">Deskripsi Capaian Pembelajaran</label>
                      <Input
                        required
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Peserta didik mampu memahami..."
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'kalender-akademik' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Judul Agenda Akademik</label>
                      <Input
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="Penilaian Tengah Semester Ganjil"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kategori</label>
                      <select
                        value={form.category}
                        onChange={(e) =>
                          setForm({ ...form, category: e.target.value as AkademikFormState['category'] })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="efektif">Hari Efektif Belajar</option>
                        <option value="ujian">Ujian / Asesmen (PTS/PAS)</option>
                        <option value="rapor">Pembagian Rapor</option>
                        <option value="libur">Libur Nasional / Semester</option>
                        <option value="kegiatan">Kegiatan Sekolah / P5</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Mulai</label>
                      <Input
                        type="date"
                        required
                        value={form.start_date}
                        onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Selesai (Opsional)</label>
                      <Input
                        type="date"
                        value={form.end_date}
                        onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Semester</label>
                      <Input
                        value={form.semester_label}
                        onChange={(e) => setForm({ ...form, semester_label: e.target.value })}
                        placeholder="Ganjil 2026/2027"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Keterangan</label>
                      <Input
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'modul-ajar' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Judul Modul Ajar / RPP</label>
                      <Input
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="Modul Ajar Aljabar Linear"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Mata Pelajaran</label>
                      <select
                        value={form.subject_id}
                        onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Pilih Mata Pelajaran --</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Guru Penyusun</label>
                      <select
                        value={form.teacher_id}
                        onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Pilih Guru Penyusun --</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tingkat Kelas</label>
                      <Input
                        value={form.grade_level}
                        onChange={(e) => setForm({ ...form, grade_level: e.target.value })}
                        placeholder="Kelas 7"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Semester</label>
                      <select
                        value={form.semester_label}
                        onChange={(e) => setForm({ ...form, semester_label: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Status Verifikasi Kurikulum</label>
                      <select
                        value={form.module_status}
                        onChange={(e) =>
                          setForm({ ...form, module_status: e.target.value as 'draft' | 'disetujui' })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="draft">Draft (Menunggu Review)</option>
                        <option value="disetujui">Disetujui Kurikulum</option>
                      </select>
                    </div>
                  </>
                )}

                {submoduleSlug === 'uts-uas-asesmen' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Nama Asesmen</label>
                      <Input
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="UTS Matematika Ganjil"
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Jenis Asesmen</label>
                      <select
                        value={form.assessment_type}
                        onChange={(e) =>
                          setForm({ ...form, assessment_type: e.target.value as AkademikFormState['assessment_type'] })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="uts">UTS / Sumatif Tengah Semester</option>
                        <option value="uas">UAS / Sumatif Akhir Semester</option>
                        <option value="sumatif">Asesmen Sumatif Lingkup Materi</option>
                        <option value="formatif">Asesmen Formatif</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Mata Pelajaran</label>
                      <select
                        value={form.subject_id}
                        onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">-- Pilih Mata Pelajaran --</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Kelas Target (Opsional)</label>
                      <select
                        value={form.class_id}
                        onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">Semua Kelas / Tingkat</option>
                        {classes.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Tanggal Pelaksanaan</label>
                      <Input
                        type="date"
                        required
                        value={form.assessment_date}
                        onChange={(e) => setForm({ ...form, assessment_date: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Bobot Nilai (%) &amp; Status</label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={form.weight_percent}
                          onChange={(e) => setForm({ ...form, weight_percent: e.target.value })}
                          className="text-xs"
                        />
                        <select
                          value={form.assessment_status}
                          onChange={(e) =>
                            setForm({ ...form, assessment_status: e.target.value as 'terjadwal' | 'selesai' })
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-xs"
                        >
                          <option value="terjadwal">Terjadwal</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </div>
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
                placeholder="Cari data akademik..."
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
            <p className="py-6 text-center text-xs text-slate-500">Memuat data akademik...</p>
          ) : (
            <div className="overflow-x-auto">
              {submoduleSlug === 'kurikulum' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Kode</th>
                      <th className="px-3 py-2">Nama Kurikulum</th>
                      <th className="px-3 py-2">Tahun Berlaku</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {curriculumRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada data kurikulum.
                        </td>
                      </tr>
                    ) : (
                      curriculumRows.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-semibold">{r.code}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {r.name}
                            {r.description && (
                              <span className="block text-[11px] font-normal text-slate-500">{r.description}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">{r.effective_year}</td>
                          <td className="px-3 py-2">
                            <Badge variant={r.is_active ? 'success' : 'outline'}>
                              {r.is_active ? 'Aktif' : 'Nonaktif'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditCurriculum(r)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ id: r.id, label: r.name, kind: 'curriculum' })}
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
              ) : submoduleSlug === 'guru-pengampu' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Mata Pelajaran</th>
                      <th className="px-3 py-2">Kelas</th>
                      <th className="px-3 py-2">Guru Pengampu</th>
                      <th className="px-3 py-2">Jam / Minggu</th>
                      <th className="px-3 py-2">Semester</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {assignmentRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada penugasan guru pengampu.
                        </td>
                      </tr>
                    ) : (
                      assignmentRows.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{a.subject?.name || '-'}</td>
                          <td className="px-3 py-2">{a.class?.name || '-'}</td>
                          <td className="px-3 py-2">{a.teacher?.full_name || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant="info">{a.hours_per_week ?? 2} JP</Badge>
                          </td>
                          <td className="px-3 py-2">{a.semester?.name || a.class?.academic_year?.name || 'Aktif'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : isHomeroomGroup ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Rombel / Kelas</th>
                      <th className="px-3 py-2">Tingkat</th>
                      <th className="px-3 py-2">Wali Kelas</th>
                      <th className="px-3 py-2">Jumlah Siswa</th>
                      <th className="px-3 py-2">Tahun Ajaran</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {homeroomRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada data rombongan belajar.
                        </td>
                      </tr>
                    ) : (
                      homeroomRows.map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900">{c.name}</td>
                          <td className="px-3 py-2">{c.grade_level?.name || '-'}</td>
                          <td className="px-3 py-2">
                            {c.homeroom_teacher?.full_name ? (
                              <span className="font-medium text-slate-800">{c.homeroom_teacher.full_name}</span>
                            ) : (
                              <Badge variant="warning">Belum ditetapkan</Badge>
                            )}
                          </td>
                          <td className="px-3 py-2">{c.active_students_count ?? 0} siswa</td>
                          <td className="px-3 py-2">{c.academic_year?.name || '-'}</td>
                          <td className="px-3 py-2 text-right">
                            {submoduleSlug === 'wali-kelas' ? (
                              <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                                <Button size="sm" variant="ghost" onClick={() => openEditHomeroom(c)}>
                                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                </Button>
                              </PermissionGate>
                            ) : (
                              <Link href="/admin/academic/report-cards">
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs">
                                  Cek Rapor
                                </Button>
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : submoduleSlug === 'capaian-pembelajaran' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Kode CP / TP</th>
                      <th className="px-3 py-2">Mata Pelajaran</th>
                      <th className="px-3 py-2">Fase</th>
                      <th className="px-3 py-2">Deskripsi Capaian</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {outcomeRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada Capaian Pembelajaran (CP &amp; TP).
                        </td>
                      </tr>
                    ) : (
                      outcomeRows.map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-2 font-semibold">{o.code}</td>
                          <td className="px-3 py-2">{o.subject?.name || '-'}</td>
                          <td className="px-3 py-2">
                            <Badge variant="info">{o.phase}</Badge>
                          </td>
                          <td className="max-w-md px-3 py-2 text-slate-700">{o.description}</td>
                          <td className="px-3 py-2">
                            <Badge variant={o.status === 'aktif' ? 'success' : 'outline'}>{o.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditOutcome(o)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ id: o.id, label: o.code, kind: 'outcome' })}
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
              ) : submoduleSlug === 'kalender-akademik' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Agenda Akademik</th>
                      <th className="px-3 py-2">Kategori</th>
                      <th className="px-3 py-2">Semester</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {calendarRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada agenda kalender akademik.
                        </td>
                      </tr>
                    ) : (
                      calendarRows.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatShortDate(ev.start_date)}
                            {ev.end_date ? ` s.d. ${formatShortDate(ev.end_date)}` : ''}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{ev.title}</td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                ev.category === 'ujian'
                                  ? 'warning'
                                  : ev.category === 'libur'
                                    ? 'danger'
                                    : ev.category === 'rapor'
                                      ? 'success'
                                      : 'info'
                              }
                            >
                              {ev.category}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">{ev.semester_label || '-'}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditCalendar(ev)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ id: ev.id, label: ev.title, kind: 'calendar' })}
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
              ) : submoduleSlug === 'modul-ajar' ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Judul Modul Ajar</th>
                      <th className="px-3 py-2">Mata Pelajaran</th>
                      <th className="px-3 py-2">Penyusun</th>
                      <th className="px-3 py-2">Tingkat / Semester</th>
                      <th className="px-3 py-2">Status Verifikasi</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {moduleRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada modul ajar.
                        </td>
                      </tr>
                    ) : (
                      moduleRows.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{m.title}</td>
                          <td className="px-3 py-2">{m.subject?.name || '-'}</td>
                          <td className="px-3 py-2">{m.teacher?.full_name || '-'}</td>
                          <td className="px-3 py-2">
                            {[m.grade_level, m.semester_label].filter(Boolean).join(' • ') || '-'}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={m.status === 'disetujui' ? 'success' : 'warning'}>{m.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                              {m.status === 'draft' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="mr-1 h-7 px-2 text-xs"
                                  onClick={() => handleQuickApproveModule(m)}
                                >
                                  Setujui
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => openEditModule(m)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ id: m.id, label: m.title, kind: 'module' })}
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
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Nama Asesmen</th>
                      <th className="px-3 py-2">Jenis &amp; Mapel</th>
                      <th className="px-3 py-2">Tanggal Pelaksanaan</th>
                      <th className="px-3 py-2">Bobot Nilai</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {assessmentRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Belum ada jadwal asesmen.
                        </td>
                      </tr>
                    ) : (
                      assessmentRows.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {a.title}
                            {a.school_class?.name && (
                              <span className="block text-[11px] font-normal text-slate-500">
                                Kelas {a.school_class.name}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-semibold uppercase">{a.assessment_type}</span>
                            {a.subject?.name ? ` • ${a.subject.name}` : ''}
                          </td>
                          <td className="px-3 py-2">{formatShortDate(a.assessment_date)}</td>
                          <td className="px-3 py-2 font-semibold">{a.weight_percent}%</td>
                          <td className="px-3 py-2">
                            <Badge variant={a.status === 'selesai' ? 'success' : 'info'}>{a.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={AKADEMIK_WRITE_PERMISSION}>
                              <Button size="sm" variant="ghost" onClick={() => openEditAssessment(a)}>
                                <Pencil className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ id: a.id, label: a.title, kind: 'assessment' })}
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
        title="Konfirmasi Hapus Data Akademik"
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
