'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  FileSpreadsheet, 
  Lock, 
  Unlock, 
  Save, 
  Download, 
  Search, 
  Filter, 
  CheckCircle2, 
  AlertTriangle, 
  Award, 
  Calculator,
  HelpCircle,
  FileCheck,
  QrCode,
  Printer,
  Eye,
  Send,
  Calendar,
  TrendingUp,
  AlertCircle,
  Loader2,
  Clock,
  X
} from 'lucide-react';
import { lmsApi } from '@/lib/api-client';
import { academicApi } from '@/features/academic/academic-api';
import { StudentGradeRow } from '@/types/lms';
import {
  CHARACTER_ASPECTS,
  CHARACTER_RATING_LABELS,
  CharacterRating,
  ProgressReportSnapshot,
  PROGRESS_REPORT_STATUS_LABELS,
} from '@/types/academic';
import { useTeacherClasses, useTeacherSubjects } from '@/lib/use-teacher-data';

type CharacterDraft = {
  scale_data: Record<string, CharacterRating>;
  homeroom_note: string;
};

const buildDefaultCharacterScale = (): Record<string, CharacterRating> => {
  const initial: Record<string, CharacterRating> = {};
  CHARACTER_ASPECTS.forEach((aspect) => {
    initial[aspect.key] = 'baik';
  });
  return initial;
};

const normalizeRatingValue = (raw?: string | null): CharacterRating => {
  if (raw === 'sangat_baik' || raw === 'SAB') return 'sangat_baik';
  if (raw === 'baik' || raw === 'BSH') return 'baik';
  if (raw === 'cukup' || raw === 'SB') return 'cukup';
  if (raw === 'perlu_bimbingan' || raw === 'MB') return 'perlu_bimbingan';
  return 'baik';
};

const DEFAULT_CHARACTER_DRAFT: CharacterDraft = {
  scale_data: buildDefaultCharacterScale(),
  homeroom_note: '',
};

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const formatPeriodMonthLabel = (month?: number | null): string => {
  if (!month || month < 1 || month > 12) return 'Periode Aktif';
  return MONTH_NAMES_ID[month - 1];
};

const extractApiErrorMessage = (err: unknown, fallback: string): string => {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { error?: { message?: string }; message?: string } };
      message?: string;
    };
    return (
      maybeAxios.response?.data?.error?.message ||
      maybeAxios.response?.data?.message ||
      maybeAxios.message ||
      fallback
    );
  }
  return fallback;
};

export default function BukuNilaiPage() {
  const queryClient = useQueryClient();
  const [mainTab, setMainTab] = useState<'akademik' | 'karakter' | 'progress_report'>('akademik');
  const [filterStatus, setFilterStatus] = useState<'all' | 'remedial' | 'tuntas'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [previewStudent, setPreviewStudent] = useState<{
    name: string;
    nis: string;
    reportId?: string | null;
    verifyToken?: string | null;
    statusLabel?: string;
    snapshot: ProgressReportSnapshot;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const { data: teacherClasses = [] } = useTeacherClasses();
  const { data: teacherSubjects = [] } = useTeacherSubjects();

  // Character evaluation state (dikontrol dari backend)
  const [characterScores, setCharacterScores] = useState<Record<string, CharacterDraft>>({});

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const selectedClassName = teacherClasses.find((c) => c.id === selectedClassId)?.name || 'Kelas';
  const selectedSubjectName = teacherSubjects.find((s) => s.id === selectedSubjectId)?.name || 'Mata Pelajaran';

  React.useEffect(() => {
    if (!selectedClassId && teacherClasses.length > 0) {
      setSelectedClassId(teacherClasses[0].id);
    }
  }, [teacherClasses, selectedClassId]);

  React.useEffect(() => {
    if (!selectedSubjectId && teacherSubjects.length > 0) {
      setSelectedSubjectId(teacherSubjects[0].id);
    }
  }, [teacherSubjects, selectedSubjectId]);

  // Periode penilaian terpilih (dinamis dari server, tidak di-hardcode)
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  // Queries
  const { data, isLoading } = useQuery({
    queryKey: ['gradebook-data', selectedClassId, selectedSubjectId, selectedPeriodId],
    queryFn: () => lmsApi.getGradebook(selectedClassId, selectedSubjectId, selectedPeriodId || undefined),
    enabled: Boolean(selectedClassId),
  });

  const period = data?.period;
  const periodOptions = data?.periods || [];
  const components = data?.components || [];
  const initialGrades = data?.grades || [];
  const kktp = components[0]?.kktp ?? period?.kktp ?? 75;
  const activePeriodId = selectedPeriodId || period?.id || '';
  const activePeriodName =
    periodOptions.find((p) => p.id === activePeriodId)?.name || period?.name || 'Periode Aktif';

  // Ikuti periode yang dipilih server pada pemuatan pertama / saat periode tak valid.
  React.useEffect(() => {
    if (periodOptions.length === 0) return;
    const ada = periodOptions.some((p) => p.id === selectedPeriodId);
    if (!ada) {
      const terpilih = periodOptions.find((p) => p.is_selected) ?? periodOptions[0];
      setSelectedPeriodId(terpilih.id);
    }
  }, [periodOptions, selectedPeriodId]);

  // Query Catatan Karakter P5 kelas perwalian (Tab 2)
  const {
    data: characterMatrix,
    isLoading: isLoadingCharacter,
    error: characterError,
  } = useQuery({
    queryKey: ['teacher-character-notes', selectedClassId, activePeriodId],
    queryFn: () =>
      academicApi.getClassCharacterNotes({
        class_id: selectedClassId,
        period_id: activePeriodId,
      }),
    enabled: mainTab === 'karakter' && Boolean(selectedClassId) && Boolean(activePeriodId),
    retry: false,
  });

  React.useEffect(() => {
    if (!characterMatrix?.students) return;
    const hydrated: Record<string, CharacterDraft> = {};
    characterMatrix.students.forEach((row) => {
      const sd = (row.scale_data || {}) as Record<string, string | undefined>;
      const mappedScale: Record<string, CharacterRating> = {};
      CHARACTER_ASPECTS.forEach((aspect) => {
        const legacyAlias =
          aspect.key === 'beriman_bertakwa'
            ? sd.beriman
            : aspect.key === 'gotong_royong'
              ? sd.gotongRoyong
              : aspect.key === 'bernalar_kritis'
                ? sd.bernalarKritis
                : undefined;
        mappedScale[aspect.key] = normalizeRatingValue(sd[aspect.key] ?? legacyAlias);
      });
      hydrated[row.student.id] = {
        scale_data: mappedScale,
        homeroom_note: row.homeroom_note || '',
      };
    });
    setCharacterScores(hydrated);
  }, [characterMatrix]);

  const saveCharacterMutation = useMutation({
    mutationFn: async () => {
      if (!activePeriodId || !characterMatrix?.students?.length) {
        throw new Error('Data siswa dan periode belum siap.');
      }
      const notes = characterMatrix.students.map((row) => {
        const draft = characterScores[row.student.id] ?? DEFAULT_CHARACTER_DRAFT;
        return {
          student_id: row.student.id,
          scale_data: draft.scale_data,
          homeroom_note: draft.homeroom_note.trim() || null,
        };
      });
      return academicApi.bulkStoreCharacterNotes({
        period_id: activePeriodId,
        notes,
      });
    },
    onSuccess: (res) => {
      setErrorToast(null);
      queryClient.invalidateQueries({ queryKey: ['teacher-character-notes'] });
      queryClient.invalidateQueries({ queryKey: ['teacher-progress-status'] });
      setSuccessToast(`Berhasil menyimpan ${res.count} catatan karakter Profil Pelajar Pancasila!`);
      setTimeout(() => setSuccessToast(null), 3500);
    },
    onError: (err: unknown) => {
      setErrorToast(extractApiErrorMessage(err, 'Gagal menyimpan catatan karakter.'));
      setTimeout(() => setErrorToast(null), 5000);
    },
  });

  // Query Status E-Progress Report Bulanan (Tab 3)
  const {
    data: progressStatus,
    isLoading: isLoadingProgress,
    error: progressError,
  } = useQuery({
    queryKey: ['teacher-progress-status', selectedClassId, activePeriodId],
    queryFn: () => academicApi.getClassProgressReportsStatus(selectedClassId, activePeriodId),
    enabled: mainTab === 'progress_report' && Boolean(selectedClassId) && Boolean(activePeriodId),
    retry: false,
  });

  const generateProgressMutation = useMutation({
    mutationFn: async (targetStatus: 'draft' | 'menunggu_acc') => {
      if (!selectedClassId || !activePeriodId) {
        throw new Error('Kelas dan periode penilaian wajib dipilih.');
      }
      return academicApi.generateProgressReports({
        class_id: selectedClassId,
        period_id: activePeriodId,
        status: targetStatus,
      });
    },
    onSuccess: (_, targetStatus) => {
      setErrorToast(null);
      queryClient.invalidateQueries({ queryKey: ['teacher-progress-status'] });
      setSuccessToast(
        targetStatus === 'menunggu_acc'
          ? 'E-Progress Report kelas berhasil digenerate & diajukan ke Kepala Sekolah!'
          : 'Draf E-Progress Report kelas berhasil diperbarui.'
      );
      setTimeout(() => setSuccessToast(null), 4000);
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal memproses E-Progress Report.';
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 5000);
    },
  });

  const approvalStatus: 'draft' | 'menunggu_acc' | 'disetujui' =
    generateProgressMutation.isPending || !progressStatus
      ? 'menunggu_acc'
      : progressStatus.summary.total_students > 0 &&
          progressStatus.summary.disetujui_count + progressStatus.summary.terbit_count >=
            progressStatus.summary.total_students
        ? 'disetujui'
        : progressStatus.summary.total_students > 0 &&
            progressStatus.summary.menunggu_acc_count +
              progressStatus.summary.disetujui_count +
              progressStatus.summary.terbit_count >=
              progressStatus.summary.total_students
          ? 'menunggu_acc'
          : 'draft';

  const handleOpenProgressPreview = async (row: NonNullable<typeof progressStatus>['students'][number]) => {
    if (!activePeriodId) return;
    setPreviewLoadingId(row.student.id);
    setErrorToast(null);
    try {
      const snapshot = await academicApi.previewProgressReport(row.student.id, activePeriodId);
      setPreviewStudent({
        name: row.student.full_name,
        nis: row.student.nis,
        reportId: row.report?.id ?? null,
        verifyToken: row.report?.verify_token ?? null,
        statusLabel: row.report ? (PROGRESS_REPORT_STATUS_LABELS[row.report.status] || row.report.status) : 'Pratinjau Draf',
        snapshot,
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal memuat pratinjau E-Progress Report.';
      setErrorToast(msg);
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleDownloadProgressPdf = async (reportId: string, token?: string | null) => {
    setDownloadingPdfId(reportId);
    setErrorToast(null);
    try {
      const blob = await academicApi.downloadProgressReportPdf(reportId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `e-progress-report-${(token || reportId).slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengunduh PDF E-Progress Report.';
      setErrorToast(msg);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  // Local state for editable grades
  const [localGrades, setLocalGrades] = useState<StudentGradeRow[]>([]);

  React.useEffect(() => {
    // Ganti periode = muat ulang; jangan biarkan nilai periode lain menempel.
    setLocalGrades(initialGrades);
  }, [initialGrades, selectedClassId, selectedSubjectId, selectedPeriodId]);

  // Handle cell score changes with dynamic recalculation
  const handleScoreChange = (studentId: string, componentId: string, valStr: string) => {
    const numVal = valStr === '' ? null : Math.min(100, Math.max(0, Number(valStr)));
    
    setLocalGrades(prev => prev.map(student => {
      if (student.student_id !== studentId) return student;

      const updatedScores = { ...student.scores, [componentId]: numVal };
      
      // Calculate weighted score
      let weightedTotal = 0;
      let totalWeight = 0;

      components.forEach(comp => {
        const score = updatedScores[comp.id];
        if (score !== null && score !== undefined) {
          weightedTotal += (score * comp.weight_percent);
          totalWeight += comp.weight_percent;
        }
      });

      const finalScore = totalWeight > 0 ? Math.round((weightedTotal / totalWeight) * 10) / 10 : 0;
      const isTuntas = finalScore >= kktp;

      return {
        ...student,
        scores: updatedScores,
        final_score: finalScore,
        is_tuntas: isTuntas,
      };
    }));
  };

  // Mutation to save bulk grades
  const saveMutation = useMutation({
    mutationFn: async () => {
      return lmsApi.saveBulkGrades({
        class_id: selectedClassId,
        subject_id: selectedSubjectId,
        period_id: selectedPeriodId || period?.id,
        grades: localGrades.map(s => ({
          student_id: s.student_id,
          scores: s.scores,
        }))
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gradebook-data'] });
      setSuccessToast('Seluruh perubahan nilai berhasil disimpan ke server!');
      setTimeout(() => setSuccessToast(null), 3000);
    }
  });

  // Mutation to lock teacher subject grades via /me/teacher/grades/lock (P0-16)
  const lockMutation = useMutation({
    mutationFn: async () => {
      if (!selectedClassId || !selectedSubjectId) {
        throw new Error('Kelas dan mata pelajaran wajib dipilih sebelum mengunci nilai.');
      }
      return lmsApi.lockTeacherGrades({
        class_id: selectedClassId,
        subject_id: selectedSubjectId,
        period_id: selectedPeriodId || period?.id || undefined,
      });
    },
    onSuccess: (res) => {
      setErrorToast(null);
      queryClient.invalidateQueries({ queryKey: ['gradebook-data'] });
      setSuccessToast(res?.message || 'Buku nilai kelas & mata pelajaran berhasil dikunci!');
      setTimeout(() => setSuccessToast(null), 3000);
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengunci buku nilai.';
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 5000);
    },
  });

  // Compute live statistics
  const totalStudents = localGrades.length;
  const tuntasCount = localGrades.filter(s => s.is_tuntas).length;
  const remedialCount = totalStudents - tuntasCount;
  const classAverage = totalStudents > 0 
    ? (localGrades.reduce((acc, curr) => acc + (curr.final_score ?? 0), 0) / totalStudents).toFixed(1)
    : '0.0';

  // Filtered rows
  const filteredGrades = localGrades.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchQuery.toLowerCase()) || student.nis.includes(searchQuery);
    if (!matchesSearch) return false;
    if (filterStatus === 'remedial') return !student.is_tuntas;
    if (filterStatus === 'tuntas') return student.is_tuntas;
    return true;
  });

  // CSV Export
  const handleExportCSV = () => {
    if (localGrades.length === 0) return;
    const headerCols = ['No', 'NIS', 'Nama Siswa', 'L/P', ...components.map(c => `${c.code} (${c.weight_percent}%)`), 'Nilai Akhir', 'Status KKTP', 'Catatan Remedial'];
    const rows = localGrades.map((s, idx) => [
      idx + 1,
      s.nis,
      `"${s.name}"`,
      s.gender,
      ...components.map(c => s.scores[c.id] ?? '-'),
      s.final_score,
      s.is_tuntas ? 'TUNTAS' : 'REMEDIAL',
      `"${s.notes || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headerCols.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ledger_Nilai_${selectedSubjectName.replace(/\s+/g, '_')}_${selectedClassName.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col gap-3 max-w-full xl:h-[calc(100vh-112px)] xl:overflow-hidden text-slate-900">
      {/* ─── HEADER ─── */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-3.5 shadow-xs shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-900 text-white shadow-2xs">
              Buku Nilai & Asesmen
            </span>
            <span className="text-xs text-slate-500 font-semibold">• {selectedClassName} ({selectedSubjectName})</span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Ledger Buku Nilai Guru & Ketercapaian KKTP
          </h1>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-1 max-w-2xl">
            Input akumulasi nilai formatif & sumatif, kalkulasi otomatis berbobot, dan pantau status KKTP ({kktp}).
          </p>
        </div>

        {/* Controls: Tab Switcher & Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Main Tab Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setMainTab('akademik')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mainTab === 'akademik'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ledger Nilai</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('karakter')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mainTab === 'karakter'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Karakter P5</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('progress_report')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mainTab === 'progress_report'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>E-Progress Report</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-600 text-white font-black uppercase">
                Walas
              </span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            {mainTab === 'akademik' && (
              <>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-300 hover:bg-slate-100 text-slate-700 flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>

                <button
                  type="button"
                  disabled={lockMutation.isPending}
                  onClick={() => lockMutation.mutate()}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-all ${
                    period?.is_locked
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-slate-800 hover:bg-slate-900 text-white'
                  }`}
                >
                  {period?.is_locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{period?.is_locked ? 'Buka Kunci' : 'Kunci'}</span>
                </button>

                <button
                  type="button"
                  disabled={saveMutation.isPending || period?.is_locked}
                  onClick={() => saveMutation.mutate()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-blue-900 hover:bg-blue-950 text-white flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saveMutation.isPending ? 'Menyimpan...' : 'Simpan Nilai'}</span>
                </button>
              </>
            )}

            {mainTab === 'karakter' && (
              <button
                type="button"
                disabled={saveCharacterMutation.isPending || characterMatrix?.is_locked || !characterMatrix?.students?.length}
                onClick={() => saveCharacterMutation.mutate()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-blue-900 hover:bg-blue-950 text-white flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveCharacterMutation.isPending ? 'Menyimpan...' : 'Simpan Catatan'}</span>
              </button>
            )}

            {mainTab === 'progress_report' && (
              <>
                <button
                  type="button"
                  disabled={generateProgressMutation.isPending || !progressStatus}
                  onClick={() => generateProgressMutation.mutate('draft')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-300 hover:bg-slate-100 text-slate-700 flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Perbarui Draf</span>
                </button>
                
                <button
                  type="button"
                  disabled={approvalStatus === 'menunggu_acc' || approvalStatus === 'disetujui'}
                  onClick={() => generateProgressMutation.mutate('menunggu_acc')}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-emerald-800 hover:bg-emerald-900 text-white flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{generateProgressMutation.isPending ? 'Memproses...' : 'Generate & Ajukan ACC'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ─── TOAST ALERT NOTIFICATION ─── */}
      {successToast && (
        <div className="bg-emerald-800 text-white p-4 rounded-xl flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
            <span className="text-xs font-bold">{successToast}</span>
          </div>
        </div>
      )}
      {errorToast && (
        <div className="bg-rose-800 text-white p-4 rounded-xl flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-200 shrink-0" />
            <span className="text-xs font-bold">{errorToast}</span>
          </div>
        </div>
      )}

      {mainTab === 'akademik' && (
        <>
          {/* ─── LOCK STATUS BANNER (IF LOCKED) ─── */}
          {period?.is_locked && (
            <div className="bg-amber-600 text-white p-4 rounded-xl flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-amber-200 shrink-0" />
                <div className="text-xs">
                  <span className="font-black block">Buku Nilai Terkunci</span>
                  <span className="text-amber-100 font-medium">
                    Periode penilaian telah dikunci oleh {period.locked_by || 'Guru Pengampu'}. Nilai tidak dapat diedit sebelum dibuka kembali.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ─── KPI SUMMARY CARDS (SOLID HIGH-CONTRAST WITH BORDER-L-4) ─── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
            {/* Rata-rata Kelas */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-blue-900">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Rata-Rata Kelas</span>
                <Calculator className="w-3.5 h-3.5 text-blue-900" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">{classAverage}</div>
              <p className="text-[10px] text-slate-600 mt-0.5 font-medium">Berdasarkan 5 komponen asesmen</p>
            </div>

            {/* Tuntas KKTP */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-emerald-700">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Tuntas KKTP (≥ {kktp})</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                {tuntasCount} <span className="text-xs font-semibold text-slate-500">/ {totalStudents} Siswa</span>
              </div>
              <p className="text-[10px] text-emerald-800 mt-0.5 font-semibold">
                {totalStudents > 0 ? Math.round((tuntasCount / totalStudents) * 100) : 0}% Tingkat Ketuntasan
              </p>
            </div>

            {/* Perlu Remedial */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-rose-700">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Perlu Remedial (&lt; {kktp})</span>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-700" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                {remedialCount} <span className="text-xs font-semibold text-slate-500">Siswa</span>
              </div>
              <p className="text-[10px] text-rose-700 mt-0.5 font-semibold">Perlu program tindak lanjut / tugas</p>
            </div>

            {/* Ambang Batas KKTP */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs border-l-4 border-l-slate-800">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Kriteria KKTP</span>
                <Award className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">{Number(kktp).toFixed(1)}</div>
              <p className="text-[10px] text-slate-600 mt-0.5 font-medium">KKTP Mapel {selectedSubjectName}</p>
            </div>
          </div>

          {/* ─── CONTROLS & FILTER BAR ─── */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
            {/* Class & Subject Selector */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Kelas:</span>
                <select
                  aria-label="Pilih Kelas"
                  id="select-class-nilai"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="bg-transparent text-xs font-black text-slate-900 focus:outline-none cursor-pointer"
                >
                  {teacherClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.name} ({c.studentCount} Siswa)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Mapel:</span>
                <select
                  aria-label="Pilih Mata Pelajaran"
                  id="select-subject-nilai"
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="bg-transparent text-xs font-black text-slate-900 focus:outline-none cursor-pointer"
                >
                  {teacherSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Pemilih periode — dinamis dari server, berlaku untuk semua komponen & siswa */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Periode:</span>
                <select
                  aria-label="Pilih Periode Penilaian"
                  id="select-period-nilai"
                  value={selectedPeriodId}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="bg-transparent text-xs font-black text-slate-900 focus:outline-none cursor-pointer"
                >
                  {periodOptions.length === 0 && (
                    <option value="">Belum ada periode</option>
                  )}
                  {periodOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}{p.is_locked ? ' (terkunci)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari siswa berdasarkan nama atau NIS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900 font-medium"
              />
            </div>

            {/* Filter Buttons */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filterStatus === 'all'
                    ? 'bg-blue-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Siswa ({localGrades.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('remedial')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filterStatus === 'remedial'
                    ? 'bg-rose-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Remedial ({remedialCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('tuntas')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filterStatus === 'tuntas'
                    ? 'bg-emerald-800 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tuntas ({tuntasCount})
              </button>
            </div>
          </div>

          {/* ─── SPREADSHEET LEDGER TABLE ─── */}
          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs flex-1 min-h-0 flex flex-col">
            <div className="overflow-x-auto overflow-y-auto flex-1 h-full">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 z-20 border-b border-slate-300 shadow-xs">
                  <tr className="text-slate-800 font-extrabold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-3 w-12 text-center sticky left-0 bg-slate-100 z-30">No</th>
                    <th className="py-3 px-3 w-24 sticky left-12 bg-slate-100 z-30">NIS</th>
                    <th className="py-3 px-3 min-w-56 sticky left-36 bg-slate-100 z-30">Nama Siswa</th>
                    <th className="py-3 px-2 w-14 text-center bg-slate-100">L/P</th>
                    
                    {/* Dynamic Component Columns */}
                    {components.map((comp) => (
                      <th key={comp.id} className="py-3 px-2 w-28 text-center border-l border-slate-200">
                        <span className="block font-black text-slate-900">{comp.code}</span>
                        <span className="text-[9px] text-slate-500 font-semibold block truncate">
                          Bobot: {comp.weight_percent}%
                        </span>
                      </th>
                    ))}

                    <th className="py-3 px-3 w-28 text-center border-l border-slate-300 bg-slate-200 text-slate-900">
                      <span className="block font-black">Nilai Akhir</span>
                      <span className="text-[9px] text-slate-600 font-semibold block">Otomatis</span>
                    </th>
                    <th className="py-3 px-3 w-28 text-center border-l border-slate-200">
                      Status KKTP
                    </th>
                    <th className="py-3 px-3 min-w-56 border-l border-slate-200">
                      Catatan Tindak Lanjut / Remedial
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredGrades.map((student, idx) => {
                    const isUnderKKTP = !student.is_tuntas;

                    return (
                      <tr 
                        key={student.student_id} 
                        className={`hover:bg-slate-50 transition-colors ${
                          isUnderKKTP ? 'bg-rose-50/40' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 text-center font-bold text-slate-500 sticky left-0 bg-white">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 sticky left-12 bg-white">
                          {student.nis}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900 sticky left-36 bg-white truncate">
                          <div className="flex items-center gap-2.5">
                            {student.avatar_url ? (
                              <img
                                src={student.avatar_url}
                                alt={student.name}
                                className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {student.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <span className="truncate">{student.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                            student.gender === 'L' ? 'bg-slate-200 text-slate-800' : 'bg-slate-300 text-slate-900'
                          }`}>
                            {student.gender}
                          </span>
                        </td>

                        {/* Interactive Input Cells */}
                        {components.map((comp) => {
                          const scoreVal = student.scores[comp.id];
                          const isLow = scoreVal !== null && scoreVal !== undefined && scoreVal < kktp;

                          return (
                            <td key={comp.id} className="py-1 px-1.5 text-center border-l border-slate-200">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                disabled={period?.is_locked}
                                value={scoreVal ?? ''}
                                onChange={(e) => handleScoreChange(student.student_id, comp.id, e.target.value)}
                                className={`w-16 px-1.5 py-1 text-center font-bold text-xs rounded border transition-all ${
                                  isLow 
                                    ? 'bg-rose-100 border-rose-400 text-rose-900 font-extrabold' 
                                    : 'bg-white border-slate-300 text-slate-900 focus:border-blue-900'
                                } disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed`}
                              />
                            </td>
                          );
                        })}

                        {/* Nilai Akhir (Calculated) */}
                        <td className="py-2.5 px-3 text-center border-l border-slate-300 bg-slate-50 font-black text-sm">
                          <span className={(student.final_score ?? 0) >= kktp ? 'text-emerald-800' : 'text-rose-700'}>
                            {(student.final_score ?? 0).toFixed(1)}
                          </span>
                        </td>

                        {/* Status KKTP Solid Badge */}
                        <td className="py-2.5 px-3 text-center border-l border-slate-200">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                            student.is_tuntas
                              ? 'bg-emerald-800 text-white'
                              : 'bg-rose-800 text-white shadow-xs'
                          }`}>
                            {student.is_tuntas ? 'Tuntas' : 'Remedial'}
                          </span>
                        </td>

                        {/* Catatan / Keterangan */}
                        <td className="py-2 px-3 border-l border-slate-200">
                          <input
                            type="text"
                            disabled={period?.is_locked}
                            placeholder={student.is_tuntas ? 'Memenuhi kriteria' : 'Rencana remedial...'}
                            value={student.notes || ''}
                            onChange={(e) => {
                              const noteVal = e.target.value;
                              setLocalGrades(prev => prev.map(s => s.student_id === student.student_id ? { ...s, notes: noteVal } : s));
                            }}
                            className="w-full px-2 py-1 text-xs bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-900 focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {/* Empty state: periode terpilih belum punya nilai */}
                  {filteredGrades.length === 0 && (
                    <tr>
                      <td colSpan={6 + components.length + 2} className="py-14 text-center">
                        <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <p className="text-sm font-bold text-slate-700">
                          {localGrades.length === 0
                            ? 'Belum ada nilai pada periode ini'
                            : 'Tidak ada siswa yang cocok dengan pencarian'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {localGrades.length === 0
                            ? `Periode: ${period?.name ?? '—'}. Pilih periode lain atau isi nilai siswa di bawah.`
                            : 'Ubah kata kunci pencarian.'}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ─── TAB 2: CATATAN KARAKTER PROFIL PELAJAR PANCASILA (BE-GRD-02) ─── */}
      {mainTab === 'karakter' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex-1 min-h-0 flex flex-col overflow-hidden space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-2.5 shrink-0">
            <div>
              <h2 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                Catatan Karakter Profil Pelajar Pancasila (8 Dimensi)
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Skala capaian: SB (Sangat Baik), B (Baik), C (Cukup), PB (Perlu Bimbingan). Khusus Wali Kelas untuk periode terpilih.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Pilih kelas perwalian"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-50 border border-slate-300 text-slate-800 focus:outline-none focus:border-blue-900"
              >
                {teacherClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih periode karakter"
                value={activePeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-50 border border-slate-300 text-slate-800 focus:outline-none focus:border-blue-900"
              >
                {periodOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-slate-100 border border-slate-200/90 text-slate-700">
                {selectedClassName} • {activePeriodName}
              </span>
            </div>
          </div>

          {isLoadingCharacter ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-blue-900 mb-2" />
              <p className="text-xs font-bold">Memuat matriks karakter siswa...</p>
            </div>
          ) : characterError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-amber-50/70 border border-amber-200 rounded-xl">
              <AlertCircle className="w-9 h-9 text-amber-700 mb-2" />
              <h3 className="text-sm font-black text-slate-900">Catatan Karakter Tidak Dapat Dimuat</h3>
              <p className="text-xs text-slate-600 max-w-md mt-1">
                {extractApiErrorMessage(
                  characterError,
                  'Fitur catatan karakter P5 hanya dapat diakses oleh Wali Kelas pada rombel terkait.'
                )}
              </p>
            </div>
          ) : (
            <div className="border border-slate-200/90 rounded-xl overflow-hidden bg-white shadow-xs flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 z-10 border-b border-slate-300 shadow-xs">
                  <tr className="text-slate-800 font-extrabold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-3 w-12 text-center bg-slate-100">No</th>
                    <th className="py-3 px-3 w-24 bg-slate-100">NIS</th>
                    <th className="py-3 px-3 min-w-44 bg-slate-100">Nama Siswa</th>
                    {CHARACTER_ASPECTS.map((aspect) => (
                      <th key={aspect.key} className="py-3 px-2 w-28 text-center bg-slate-100" title={aspect.description}>
                        {aspect.name.split(' ')[0]}
                      </th>
                    ))}
                    <th className="py-3 px-3 min-w-56 bg-slate-100">Catatan Observasi Wali Kelas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(characterMatrix?.students || []).map((row, idx) => {
                    const studentName = row.student.full_name || row.student.name || 'Siswa';
                    const draft = characterScores[row.student.id] ?? DEFAULT_CHARACTER_DRAFT;
                    const isPeriodLocked = Boolean(characterMatrix?.is_locked);

                    return (
                      <tr key={row.student.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">{row.student.nis}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900 truncate">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {studentName.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <span className="block truncate">{studentName}</span>
                              <span className="text-[10px] font-semibold text-slate-400">
                                {row.completeness_status === 'lengkap'
                                  ? 'Lengkap'
                                  : row.completeness_status === 'belum_lengkap'
                                    ? 'Belum Lengkap'
                                    : 'Belum Diisi'}
                              </span>
                            </div>
                          </div>
                        </td>
                        {CHARACTER_ASPECTS.map((aspect) => (
                          <td key={aspect.key} className="py-1 px-1.5 text-center">
                            <select
                              disabled={isPeriodLocked}
                              value={draft.scale_data[aspect.key] ?? 'baik'}
                              onChange={(e) => {
                                const val = e.target.value as CharacterRating;
                                setCharacterScores((prev) => ({
                                  ...prev,
                                  [row.student.id]: {
                                    ...draft,
                                    scale_data: {
                                      ...draft.scale_data,
                                      [aspect.key]: val,
                                    },
                                  },
                                }));
                              }}
                              className="w-full px-1.5 py-1 rounded text-[11px] font-bold bg-white border border-slate-300 text-slate-800 focus:outline-none focus:border-blue-900 disabled:bg-slate-100 disabled:text-slate-400"
                            >
                              {(Object.keys(CHARACTER_RATING_LABELS) as CharacterRating[]).map((ratingKey) => (
                                <option key={ratingKey} value={ratingKey}>
                                  {CHARACTER_RATING_LABELS[ratingKey]}
                                </option>
                              ))}
                            </select>
                          </td>
                        ))}
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            disabled={isPeriodLocked}
                            placeholder="Observasi pembiasaan dan akhlak..."
                            value={draft.homeroom_note}
                            onChange={(e) => {
                              const noteVal = e.target.value;
                              setCharacterScores((prev) => ({
                                ...prev,
                                [row.student.id]: {
                                  ...draft,
                                  homeroom_note: noteVal,
                                },
                              }));
                            }}
                            className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:border-blue-900 focus:outline-none disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {(characterMatrix?.students || []).length === 0 && (
                    <tr>
                      <td colSpan={4 + CHARACTER_ASPECTS.length} className="py-14 text-center text-slate-500">
                        <Award className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs font-bold text-slate-700">Belum ada siswa aktif pada rombel ini.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 3: E-PROGRESS REPORT BULANAN (BE-GRD-03) ─── */}
      {mainTab === 'progress_report' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 pr-1">
          {isLoadingProgress ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-12 flex flex-col items-center justify-center text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-blue-900 mb-2" />
              <p className="text-xs font-bold">Memuat status E-Progress Report kelas...</p>
            </div>
          ) : progressError ? (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-8 flex flex-col items-center justify-center text-center">
              <AlertCircle className="w-9 h-9 text-amber-700 mb-2" />
              <h3 className="text-sm font-black text-slate-900">E-Progress Report Tidak Dapat Dimuat</h3>
              <p className="text-xs text-slate-600 max-w-md mt-1">
                {extractApiErrorMessage(
                  progressError,
                  'Rekap E-Progress Report bulanan hanya dapat dikelola oleh Wali Kelas pada rombel terkait.'
                )}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <select
                  aria-label="Pilih kelas E-Progress Report"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 text-slate-800"
                >
                  {teacherClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            (() => {
              const summary = progressStatus?.summary;
              const rows = progressStatus?.students || [];
              const classNameLabel = progressStatus?.class.name || selectedClassName;
              const homeroomTeacherLabel = progressStatus?.class.homeroom_teacher || 'Wali Kelas';
              const monthLabel = formatPeriodMonthLabel(progressStatus?.period.month);
              const totalCount = summary?.total_students ?? 0;
              const readyCount = summary?.ready_to_generate_count ?? 0;
              const generatedCount = summary?.generated_count ?? 0;
              const submittedCount = summary?.menunggu_acc_count ?? 0;
              const approvedCount = (summary?.disetujui_count ?? 0) + (summary?.terbit_count ?? 0);
              const publishedCount = summary?.terbit_count ?? 0;

              return (
                <>
                  {/* Status & Lifecycle Banner */}
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3.5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white shadow-xs ${
                              publishedCount > 0 && publishedCount === totalCount
                                ? 'bg-emerald-800'
                                : submittedCount > 0
                                  ? 'bg-blue-900'
                                  : 'bg-slate-700'
                            }`}
                          >
                            {publishedCount > 0 && publishedCount === totalCount
                              ? 'TERBIT RESMI'
                              : approvedCount > 0
                                ? 'DISETUJUI KEPSEK'
                                : submittedCount > 0
                                  ? 'MENUNGGU ACC KEPSEK'
                                  : generatedCount > 0
                                    ? 'DRAF TERSIMPAN'
                                    : 'BELUM DIGENERATE'}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {classNameLabel} • Wali Kelas: {homeroomTeacherLabel}
                          </span>
                        </div>
                        <h2 className="text-lg font-black text-slate-900">
                          E-Progress Report Bulanan ({monthLabel} • {activePeriodName})
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Rekapitulasi nilai kognitif, presensi bulanan, dimensi karakter P5, dan pengesahan QR Kepala Sekolah.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Pilih kelas E-Progress Report"
                          value={selectedClassId}
                          onChange={(e) => setSelectedClassId(e.target.value)}
                          className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none"
                        >
                          {teacherClasses.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.name}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5">
                          <Calendar className="w-4 h-4 text-slate-500" />
                          <select
                            aria-label="Pilih periode E-Progress Report"
                            value={activePeriodId}
                            onChange={(e) => setSelectedPeriodId(e.target.value)}
                            className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                          >
                            {periodOptions.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => generateProgressMutation.mutate('draft')}
                          disabled={generateProgressMutation.isPending || totalCount === 0}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
                        >
                          Simpan / Perbarui Draf
                        </button>
                      </div>
                    </div>

                    {/* Lifecycle Steps Bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-emerald-800 text-white rounded-lg shadow-xs">
                        <span className="font-extrabold block text-emerald-200 text-[10px] uppercase">Langkah 1</span>
                        <span className="font-bold text-white text-xs mt-0.5 block">1. Rekap Nilai &amp; Sikap</span>
                        <span className="text-[10px] text-emerald-100 mt-1 block">
                          Siap: {readyCount}/{totalCount} Siswa
                        </span>
                      </div>
                      <div
                        className={`p-3 rounded-lg shadow-xs ${
                          submittedCount > 0 || approvedCount > 0
                            ? 'bg-blue-900 text-white'
                            : 'bg-slate-100 text-slate-600 border border-slate-200/90'
                        }`}
                      >
                        <span className="font-extrabold block text-[10px] uppercase opacity-80">Langkah 2</span>
                        <span className="font-bold text-xs mt-0.5 block">2. Ajukan ACC Kepsek</span>
                        <span className="text-[10px] mt-1 block opacity-90">
                          {submittedCount} Menunggu • {generatedCount} Berkas
                        </span>
                      </div>
                      <div
                        className={`p-3 rounded-lg shadow-xs ${
                          approvedCount > 0
                            ? 'bg-teal-800 text-white'
                            : 'bg-slate-100 text-slate-600 border border-slate-200/90'
                        }`}
                      >
                        <span className="font-extrabold block text-[10px] uppercase opacity-80">Langkah 3</span>
                        <span className="font-bold text-xs mt-0.5 block">3. Pengesahan Digital</span>
                        <span className="text-[10px] mt-1 block opacity-90">
                          Disahkan: {approvedCount}/{totalCount}
                        </span>
                      </div>
                      <div
                        className={`p-3 rounded-lg shadow-xs ${
                          publishedCount > 0
                            ? 'bg-purple-900 text-white'
                            : 'bg-slate-100 text-slate-600 border border-slate-200/90'
                        }`}
                      >
                        <span className="font-extrabold block text-[10px] uppercase opacity-80">Langkah 4</span>
                        <span className="font-bold text-xs mt-0.5 block">4. Terbit ke Ortu/Siswa</span>
                        <span className="text-[10px] mt-1 block opacity-90">
                          Terbit: {publishedCount}/{totalCount} Berkas
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* KPI Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs border-l-4 border-l-blue-900">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Siswa Rombel</span>
                      <span className="text-2xl font-black text-slate-900 block mt-1">{totalCount} Siswa</span>
                      <span className="text-[10px] font-bold text-emerald-700 mt-0.5 block">
                        {readyCount} Data Siap Generate
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs border-l-4 border-l-emerald-800">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Dokumen Dibuat</span>
                      <span className="text-2xl font-black text-emerald-800 block mt-1">{generatedCount} Berkas</span>
                      <span className="text-[10px] font-bold text-slate-600 mt-0.5 block">
                        Draf: {summary?.draft_count ?? 0} • Belum: {summary?.belum_dibuat_count ?? 0}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs border-l-4 border-l-teal-800">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Menunggu ACC</span>
                      <span className="text-2xl font-black text-teal-800 block mt-1">{submittedCount} Berkas</span>
                      <span className="text-[10px] font-bold text-slate-600 mt-0.5 block">
                        Antrean Kepala Sekolah
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs border-l-4 border-l-purple-900">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Disetujui / Terbit</span>
                      <span className="text-2xl font-black text-purple-900 block mt-1">{approvedCount} Berkas</span>
                      <span className="text-[10px] font-bold text-emerald-700 mt-0.5 block">
                        Terbit Resmi: {publishedCount}
                      </span>
                    </div>
                  </div>

                  {/* Student Progress Report Table */}
                  <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
                    <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-sm text-slate-900">
                          Daftar E-Progress Report Siswa {classNameLabel}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Klik &quot;Pratinjau&quot; untuk memeriksa rekapitulasi siswa atau &quot;Unduh PDF&quot; jika dokumen sudah digenerate.
                        </p>
                      </div>
                      <span className="text-xs font-bold bg-blue-900 text-white px-3 py-1 rounded-md shadow-xs">
                        {generatedCount} / {totalCount} Berkas
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-extrabold uppercase text-[10px] tracking-wider">
                            <th className="py-3 px-3 w-12 text-center">No</th>
                            <th className="py-3 px-3 w-28">NIS</th>
                            <th className="py-3 px-3 min-w-52">Nama Lengkap Siswa</th>
                            <th className="py-3 px-2 w-16 text-center">L/P</th>
                            <th className="py-3 px-3 text-center">Nilai Mapel</th>
                            <th className="py-3 px-3 text-center">Karakter P5</th>
                            <th className="py-3 px-3 text-center">Presensi</th>
                            <th className="py-3 px-3 text-center">Status Dokumen</th>
                            <th className="py-3 px-3 w-48 text-center">Aksi Dokumen</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {rows.map((row, idx) => {
                            const readiness = row.data_readiness;
                            const report = row.report;
                            const statusLabel = report
                              ? PROGRESS_REPORT_STATUS_LABELS[report.status] || report.status
                              : 'Belum Dibuat';

                            return (
                              <tr key={row.student.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2.5 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                                <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">{row.student.nis}</td>
                                <td className="py-2.5 px-3 font-bold text-slate-900">{row.student.full_name}</td>
                                <td className="py-2.5 px-2 text-center">
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                                    {row.student.gender}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                                  {readiness.graded_subjects_count} Mapel
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {readiness.character_note_complete ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800">
                                      Lengkap
                                    </span>
                                  ) : readiness.has_character_note ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800">
                                      Sebagian
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-slate-100 text-slate-600">
                                      Kosong
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                                  {readiness.attendance_days_count} Hari
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black ${
                                      report?.status === 'terbit' || report?.status === 'disetujui'
                                        ? 'bg-emerald-800 text-white'
                                        : report?.status === 'menunggu_acc'
                                          ? 'bg-blue-900 text-white'
                                          : report?.status === 'draft'
                                            ? 'bg-amber-700 text-white'
                                            : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {!report && <Clock className="w-3 h-3" />}
                                    {statusLabel}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={previewLoadingId === row.student.id}
                                      onClick={() => handleOpenProgressPreview(row)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-900 text-white hover:bg-blue-950 shadow-xs cursor-pointer disabled:opacity-50"
                                    >
                                      {previewLoadingId === row.student.id ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Eye className="w-3 h-3" />
                                      )}
                                      <span>Pratinjau</span>
                                    </button>

                                    {report && (
                                      <button
                                        type="button"
                                        disabled={downloadingPdfId === report.id}
                                        onClick={() => handleDownloadProgressPdf(report.id, report.verify_token)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-800 text-white hover:bg-emerald-900 shadow-xs cursor-pointer disabled:opacity-50"
                                      >
                                        {downloadingPdfId === report.id ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Download className="w-3 h-3" />
                                        )}
                                        <span>PDF</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {rows.length === 0 && (
                            <tr>
                              <td colSpan={9} className="py-12 text-center text-slate-500">
                                Belum ada siswa aktif pada rombel ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* ─── MODAL PRATINJAU DOKUMEN E-PROGRESS REPORT NYATA ─── */}
      {previewStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative border-2 border-slate-300 my-6">
            <button
              type="button"
              onClick={() => setPreviewStudent(null)}
              className="absolute top-5 right-5 p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
              <span className="text-[11px] font-black tracking-widest uppercase text-slate-500">
                PRATINJAU RESMI E-PROGRESS REPORT BULANAN
              </span>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {previewStudent.snapshot.school_name || 'SMP LABORATORIUM'}
              </h2>
              <div className="pt-2 flex items-center justify-center gap-2">
                <span className="inline-block px-3 py-1 bg-blue-900 text-white text-xs font-black tracking-wider uppercase rounded">
                  BULAN {formatPeriodMonthLabel(previewStudent.snapshot.period?.month).toUpperCase()} •{' '}
                  {previewStudent.snapshot.period?.academic_year || 'TAHUN AJARAN AKTIF'}
                </span>
                {previewStudent.statusLabel && (
                  <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300">
                    {previewStudent.statusLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="space-y-1.5">
                <p>
                  <span className="text-slate-500 font-bold w-28 inline-block">Nama Siswa:</span>{' '}
                  <strong className="text-slate-900 text-sm">
                    {previewStudent.snapshot.student.full_name || previewStudent.name}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500 font-bold w-28 inline-block">NIS / NISN:</span>{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {previewStudent.snapshot.student.nis || previewStudent.nis}
                    {previewStudent.snapshot.student.nisn ? ` / ${previewStudent.snapshot.student.nisn}` : ''}
                  </span>
                </p>
              </div>
              <div className="space-y-1.5">
                <p>
                  <span className="text-slate-500 font-bold w-28 inline-block">Kelas / Rombel:</span>{' '}
                  <strong className="text-slate-900">
                    {previewStudent.snapshot.student.class_name || selectedClassName}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500 font-bold w-28 inline-block">Semester:</span>{' '}
                  <strong className="text-slate-900">
                    {previewStudent.snapshot.period?.semester_name || activePeriodName}
                  </strong>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">
                I. Capaian Nilai Akademik
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-300">
                  <thead className="bg-slate-100 text-slate-800 font-extrabold uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3 border border-slate-300">Mata Pelajaran</th>
                      <th className="py-2 px-2 text-center border border-slate-300 w-24">Kode</th>
                      <th className="py-2 px-2 text-center border border-slate-300 w-28">Nilai Akhir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewStudent.snapshot.grades.length > 0 ? (
                      previewStudent.snapshot.grades.map((g, idx) => (
                        <tr key={`${g.subject_code}-${idx}`}>
                          <td className="py-2 px-3 border border-slate-300 font-bold">{g.subject_name}</td>
                          <td className="py-2 px-2 text-center border border-slate-300 font-mono text-slate-600">
                            {g.subject_code}
                          </td>
                          <td className="py-2 px-2 text-center border border-slate-300 font-black text-blue-900">
                            {g.final_score}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-500 border border-slate-300">
                          Belum ada nilai akademik tercatat pada periode ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 border border-slate-200 rounded-lg space-y-1 bg-slate-50">
                <h5 className="font-black text-slate-900 uppercase text-[11px]">II. Rekap Presensi Bulanan</h5>
                <p className="text-slate-700">
                  Persentase Kehadiran:{' '}
                  <strong className="text-emerald-800">{previewStudent.snapshot.attendance?.percentage ?? 0}%</strong>
                </p>
                <p className="text-slate-600">
                  Hadir: {previewStudent.snapshot.attendance?.hadir ?? 0} • Sakit:{' '}
                  {previewStudent.snapshot.attendance?.sakit ?? 0} • Izin:{' '}
                  {previewStudent.snapshot.attendance?.izin ?? 0} • Alpa:{' '}
                  {previewStudent.snapshot.attendance?.alpa ?? 0}
                </p>
              </div>

              <div className="p-3 border border-slate-200 rounded-lg space-y-1 bg-slate-50">
                <h5 className="font-black text-slate-900 uppercase text-[11px]">
                  III. Dimensi Karakter Pancasila
                </h5>
                {Object.keys(previewStudent.snapshot.character?.scale_data || {}).length > 0 ? (
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-700">
                    {Object.entries(previewStudent.snapshot.character.scale_data).map(([dim, val]) => (
                      <div key={dim} className="truncate">
                        <span className="capitalize">{dim.replaceAll('_', ' ')}:</span>{' '}
                        <strong className="text-slate-900">
                          {CHARACTER_RATING_LABELS[val as CharacterRating] || val}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">Belum ada penilaian karakter periode ini.</p>
                )}
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs space-y-1">
              <span className="font-bold text-blue-950 uppercase text-[10px] block">Catatan Wali Kelas:</span>
              <p className="text-blue-900 font-medium italic">
                &quot;{previewStudent.snapshot.character?.homeroom_note || 'Belum ada catatan wali kelas.'}&quot;
              </p>
            </div>

            <div className="pt-4 border-t border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-slate-900 text-white rounded-lg flex items-center justify-center p-1.5 shrink-0 shadow-xs">
                  <QrCode className="w-8 h-8 text-white" />
                </div>
                <div className="text-xs">
                  <span className="text-[10px] font-black uppercase text-slate-500 block">
                    Verifikasi Keaslian Dokumen
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-800 block">
                    {previewStudent.verifyToken
                      ? `TOKEN: ${previewStudent.verifyToken}`
                      : 'TOKEN akan dibuat otomatis saat dokumen digenerate'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewStudent(null)}
                  className="px-4 py-2 text-xs font-bold border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  Tutup
                </button>
                {previewStudent.reportId && (
                  <button
                    type="button"
                    disabled={downloadingPdfId === previewStudent.reportId}
                    onClick={() =>
                      handleDownloadProgressPdf(previewStudent.reportId!, previewStudent.verifyToken)
                    }
                    className="px-4 py-2 text-xs font-black bg-blue-900 text-white rounded-lg hover:bg-blue-950 flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PDF Resmi</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
