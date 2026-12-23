'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  BookOpen,
  Clock,
  Upload,
  FileText,
  Link as LinkIcon,
  CheckCircle2,
  Download,
  Award,
  Camera,
  FolderArchive,
  ListChecks,
  Lock,
  Save,
  Send,
  Paperclip,
} from 'lucide-react';
import {
  StudentTaskItem,
  useStudentTasks,
  useSubmitTask,
  useTeachingMaterials,
  TeachingMaterialItem,
} from '@/lib/use-student-data';
import { apiClient } from '@/lib/api/api-client';
import { academicApi } from '@/features/academic/academic-api';
import { TaskListSkeleton } from '@/components/ui/student-skeletons';
import { EmptyState } from '@/components/ui/empty-state';
import { StudentError } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';
import { Confetti } from '@/features/portal/mascot/confetti';

type TaskStatusFilter = 'all' | 'aktif' | 'draf' | 'dikumpulkan' | 'dinilai' | 'terlambat';
type SubmissionMethod = 'file' | 'text' | 'link' | 'photo' | 'quiz' | 'project';

const STATUS_FILTERS: Array<{ id: TaskStatusFilter; label: string }> = [
  { id: 'all', label: 'Semua Tugas' },
  { id: 'aktif', label: 'Belum dikerjakan' },
  { id: 'draf', label: 'Sedang dikerjakan' },
  { id: 'dikumpulkan', label: 'Sudah dikumpulkan' },
  { id: 'dinilai', label: 'Sudah dinilai' },
  { id: 'terlambat', label: 'Terlambat' },
];

const SUBMISSION_METHODS: Array<{ id: SubmissionMethod; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'file', label: 'Upload File', hint: 'PDF, DOCX, PPTX, Gambar (maks. 10 MB)', icon: Paperclip },
  { id: 'text', label: 'Jawaban Teks', hint: 'Menulis jawaban langsung di editor', icon: FileText },
  { id: 'link', label: 'Link URL', hint: 'URL Google Drive, Canva, atau video', icon: LinkIcon },
  { id: 'photo', label: 'Foto Pekerjaan', hint: 'Foto hasil tulisan di buku tulis', icon: Camera },
  { id: 'quiz', label: 'Pilihan Ganda', hint: 'Jawab kuis singkat langsung', icon: ListChecks },
  { id: 'project', label: 'Proyek Multi-file', hint: 'Beberapa file dalam satu pengumpulan', icon: FolderArchive },
];

function statusPillMeta(status: string): { label: string; pillClass: string } {
  switch (status) {
    case 'draf':
      return { label: 'Sedang dikerjakan', pillClass: 'siswa-pill-doing' };
    case 'dikumpulkan':
      return { label: 'Sudah dikumpulkan', pillClass: 'siswa-pill-submitted' };
    case 'dinilai':
      return { label: 'Sudah dinilai', pillClass: 'siswa-pill-graded' };
    case 'terlambat':
      return { label: 'Terlambat', pillClass: 'siswa-pill-late' };
    default:
      return { label: 'Belum dikerjakan', pillClass: 'siswa-pill-todo' };
  }
}

export default function StudentTugasPage() {
  const [activeTab, setActiveTab] = useState<'tugas' | 'modul'>('tugas');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const mobileDetailRef = useRef<HTMLDivElement>(null);
  const taskListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mobileDetailOpen && window.matchMedia('(max-width: 1023px)').matches) {
      mobileDetailRef.current?.focus();
    }
  }, [mobileDetailOpen]);

  const [method, setMethod] = useState<SubmissionMethod>('file');
  const [textAnswer, setTextAnswer] = useState('');
  const [driveLink, setDriveLink] = useState('');
  const [quizAnswer, setQuizAnswer] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [projectFiles, setProjectFiles] = useState<File[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [downloadingMaterialId, setDownloadingMaterialId] = useState<string | null>(null);

  const { data: apiTasks, isLoading, isError, refetch } = useStudentTasks();
  const {
    data: apiMaterials,
    isLoading: isMaterialsLoading,
    isError: isMaterialsError,
    refetch: refetchMaterials,
  } = useTeachingMaterials();
  const submitTaskMutation = useSubmitTask();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const tab = sp.get('tab');
    const status = sp.get('status') as TaskStatusFilter | null;
    const task = sp.get('task');
    const q = sp.get('q');
    if (tab === 'modul' || tab === 'tugas') setActiveTab(tab);
    if (status && STATUS_FILTERS.some((f) => f.id === status)) setStatusFilter(status);
    if (task) { setSelectedTaskId(task); setMobileDetailOpen(true); }
    if (q) setSearchQuery(q);
  }, []);

  const allTasks: StudentTaskItem[] = useMemo(() => apiTasks ?? [], [apiTasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t) => {
      const matchStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.subjectName.toLowerCase().includes(q) ||
        t.teacherName.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [allTasks, statusFilter, searchQuery]);

  const selectedTask = useMemo(() => {
    return (
      allTasks.find((t) => t.id === selectedTaskId) ||
      filteredTasks[0] ||
      allTasks[0] ||
      null
    );
  }, [allTasks, filteredTasks, selectedTaskId]);

  const lastInitializedTaskIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedTask || lastInitializedTaskIdRef.current === selectedTask.id) return;
    lastInitializedTaskIdRef.current = selectedTask.id;
    const allowed = selectedTask.allowedMethods?.length
      ? selectedTask.allowedMethods
      : (['file', 'text', 'link', 'photo', 'quiz', 'project'] as SubmissionMethod[]);
    const nextMethod = (selectedTask.draft?.method as SubmissionMethod) || selectedTask.defaultMethod || allowed[0] || 'file';
    setMethod(allowed.includes(nextMethod) ? nextMethod : allowed[0]);
    setTextAnswer(selectedTask.draft?.method === 'text' ? selectedTask.draft.content : '');
    setDriveLink(selectedTask.draft?.method === 'link' ? selectedTask.draft.content : '');
    setQuizAnswer(selectedTask.draft?.method === 'quiz' ? selectedTask.draft.content : '');
    setStudentNote('');
    setSelectedFile(null);
    setProjectFiles([]);
    setShowSubmitConfirm(false);
    setSubmitError(null);
  }, [selectedTask]);

  const handleDownloadMaterial = async (mat: TeachingMaterialItem) => {
    if (mat.file?.url) {
      window.open(mat.file.url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!mat.file?.id) {
      toast.info(`Materi "${mat.title}" belum memiliki berkas PDF terlampir.`, 'Informasi Berkas');
      return;
    }
    setDownloadingMaterialId(mat.id);
    try {
      const res = await academicApi.getFileUrl(mat.file.id);
      if (res?.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer');
      } else {
        toast.error('Tautan unduhan modul ajar tidak tersedia.', 'Gagal Mengunduh');
      }
    } catch {
      toast.error('Gagal mengambil tautan unduhan modul ajar.', 'Gagal Mengunduh');
    } finally {
      setDownloadingMaterialId(null);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedTask) return;
    const content =
      method === 'text'
        ? textAnswer
        : method === 'link'
        ? driveLink
        : method === 'quiz'
        ? quizAnswer
        : selectedFile?.name || projectFiles.map((f) => f.name).join(', ');

    setIsSavingDraft(true);
    try {
      await apiClient.post(`/me/tasks/${selectedTask.id}/draft`, {
        method,
        content,
        notes: studentNote || undefined,
      });
      await refetch();
      toast.success('Draf tugas berhasil disimpan!', 'Draf Tersimpan');
    } catch {
      toast.error('Gagal menyimpan draf tugas.', 'Kesalahan');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    setSubmitError(null);

    if (method === 'text' && !textAnswer.trim()) {
      setSubmitError('Tuliskan jawaban teks terlebih dahulu sebelum mengumpulkan.');
      return;
    }
    if (method === 'link' && !driveLink.trim()) {
      setSubmitError('Masukkan tautan URL karya/tugas terlebih dahulu.');
      return;
    }
    if (method === 'quiz' && !quizAnswer.trim()) {
      setSubmitError('Isi jawaban kuis singkat terlebih dahulu.');
      return;
    }
    if (method === 'photo' && !selectedFile) {
      setSubmitError('Pilih foto hasil pekerjaan untuk diunggah.');
      return;
    }
    if (method === 'project' && projectFiles.length === 0 && !selectedFile) {
      setSubmitError('Unggah minimal satu berkas proyek.');
      return;
    }

    try {
      await submitTaskMutation.mutateAsync({
        taskId: selectedTask.id,
        method,
        notes: studentNote || 'Tugas dikumpulkan melalui Portal Siswa',
        text_answer: method === 'text' ? textAnswer.trim() : undefined,
        quiz_answer: method === 'quiz' ? quizAnswer.trim() : undefined,
        drive_link: method === 'link' ? driveLink.trim() : undefined,
        file_name: selectedFile?.name || projectFiles[0]?.name || 'dokumen_tugas.pdf',
        file: selectedFile,
        files: projectFiles,
      });
      setShowSubmitConfirm(false);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2400);
      toast.success('Tugas berhasil dikumpulkan dan snapshot bukti tersimpan permanen!', 'Tugas Terkumpul');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string }; message?: string } }; message?: string };
      const msg =
        apiErr?.response?.data?.error?.message ||
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Gagal mengumpulkan tugas ke server. Silakan coba lagi.';
      setSubmitError(msg);
      setShowConfetti(false);
      toast.error(msg, 'Pengumpulan Gagal');
    }
  };

  const allowedMethods: SubmissionMethod[] = selectedTask?.allowedMethods?.length
    ? selectedTask.allowedMethods
    : ['file', 'text', 'link', 'photo', 'quiz', 'project'];

  const hasSubmissions = Boolean(
    selectedTask &&
      ((selectedTask.submissions && selectedTask.submissions.length > 0) || selectedTask.submission)
  );
  const isSubmissionLocked = Boolean(
    selectedTask?.is_locked || (hasSubmissions && selectedTask?.allowResubmit === false)
  );

  return (
    <div data-mobile-detail={mobileDetailOpen} className="student-task-page space-y-4 text-slate-900 portal-fade-up">
      <Confetti show={showConfetti} />

      {/* Header & Tab Switcher */}
      <div className="student-task-header portal-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="hidden lg:flex items-center gap-2 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white">
              LMS Portal Siswa
            </span>
            <span className="text-xs text-slate-500 font-semibold">&middot; Tugas &amp; Modul Ajar</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            <span className="lg:hidden">{mobileDetailOpen ? 'Detail tugas' : 'Tugas saya'}</span><span className="hidden lg:inline">Tugas Saya &amp; Repositori Modul Ajar</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Lihat tenggat, lanjutkan draf, dan kumpulkan tugasmu di sini.
          </p>
        </div>

        <div className="student-task-tabs flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('tugas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'tugas' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tugas &amp; Proyek ({allTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('modul')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'modul' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Modul Ajar ({apiMaterials?.length || 0})
          </button>
        </div>
      </div>

      {/* TAB 1: TUGAS MASTER-DETAIL */}
      {activeTab === 'tugas' && (
        <div className="space-y-4">
          {/* 6 Filter Status + Pencarian */}
          <div className="student-task-filters flex flex-wrap items-center justify-between gap-2.5">
            <div className="student-task-statuses flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari tugas berdasarkan judul atau mata pelajaran"
              placeholder="Cari judul atau mapel..."
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium w-full sm:w-56 focus:outline-none focus:border-indigo-400"
            />
          </div>

          {isLoading && <TaskListSkeleton count={4} />}

          {isError && (
            <StudentError
              message="Gagal memuat daftar tugas. Coba lagi ya."
              onRetry={() => refetch()}
            />
          )}

          {!isLoading && !isError && allTasks.length === 0 && (
            <EmptyState
              icon={CheckSquare}
              title="Belum Ada Tugas pada Kategori Ini"
              description="Belum ada penugasan baru dari guru mata pelajaran."
            />
          )}

          {!isLoading && !isError && allTasks.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Daftar Tugas (Kiri) */}
              <div ref={taskListRef} tabIndex={-1} className={`lg:col-span-5 space-y-2.5 ${mobileDetailOpen ? 'hidden lg:block' : ''}`}>
                {filteredTasks.length === 0 ? (
                  <div className="portal-card p-5 text-center text-xs text-slate-500">
                    Tidak ada tugas pada filter ini.
                  </div>
                ) : (
                  filteredTasks.map((t) => {
                    const meta = statusPillMeta(t.status);
                    const isSelected = selectedTask?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => { setSelectedTaskId(t.id); setMobileDetailOpen(true); }}
                        className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-50/40 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-indigo-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.pillClass}`}>
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">{t.dueGroup || t.dueDate}</span>
                        </div>
                        <p className="font-extrabold text-sm text-slate-900 leading-snug">{t.title}</p>
                        <p className="text-xs text-slate-600 mt-1">
                          {t.subjectName} &middot; {t.teacherName}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Tenggat: {t.dueDate} {t.dueTime}
                        </p>
                        {t.status === 'dinilai' && t.score !== null && (
                          <p className="text-xs font-extrabold text-emerald-700 mt-1.5">
                            Nilai: {t.score}/{t.maxScore}
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Detail & Area Pengumpulan (Kanan) */}
              {selectedTask && (
                <div ref={mobileDetailRef} tabIndex={-1} aria-label="Detail pengumpulan tugas" className={`student-task-detail lg:col-span-7 portal-card p-5 space-y-4 ${mobileDetailOpen ? '' : 'hidden lg:block'}`}>
                  <button type="button" className="lg:hidden inline-flex items-center gap-2 text-sm font-semibold text-indigo-700" onClick={() => { setMobileDetailOpen(false); requestAnimationFrame(() => taskListRef.current?.focus()); }}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Kembali ke daftar tugas</button>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusPillMeta(selectedTask.status).pillClass}`}>
                        {statusPillMeta(selectedTask.status).label}
                      </span>
                      <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">{selectedTask.title}</h2>
                      <p className="text-xs text-slate-500">
                        {selectedTask.subjectName} &middot; {selectedTask.teacherName} &middot; Maks. {selectedTask.maxScore}
                        {selectedTask.weight ? ` (${selectedTask.weight})` : ''}
                      </p>
                    </div>
                    <div className="text-left sm:text-right text-xs text-slate-600">
                      {selectedTask.assignedDate && (
                        <div>Diberikan: <strong>{selectedTask.assignedDate}</strong></div>
                      )}
                      <div>
                        Deadline:{' '}
                        <strong className={selectedTask.status === 'terlambat' ? 'text-rose-600' : 'text-slate-900'}>
                          {selectedTask.dueDate} {selectedTask.dueTime}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Tujuan & Instruksi */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                    {selectedTask.learningGoal && (
                      <div>
                        <p className="text-xs font-extrabold text-indigo-700">Tujuan Pembelajaran</p>
                        <p className="text-xs sm:text-sm text-slate-700 mt-0.5">{selectedTask.learningGoal}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-extrabold text-slate-800">Instruksi Lengkap</p>
                      <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                        {selectedTask.description || 'Kerjakan tugas sesuai arahan guru mata pelajaran.'}
                      </p>
                    </div>
                    {selectedTask.attachments && selectedTask.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {selectedTask.attachments.map((att, idx) => (
                          <button
                            key={att.id ?? idx}
                            type="button"
                            onClick={async () => {
                              if (att.url) {
                                window.open(att.url, '_blank', 'noopener,noreferrer');
                              } else if (att.id) {
                                try {
                                  const res = await academicApi.getFileUrl(att.id);
                                  if (res?.url) window.open(res.url, '_blank', 'noopener,noreferrer');
                                } catch {
                                  toast.error('Gagal mengunduh lampiran tugas.', 'Error');
                                }
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>{att.name}{att.size ? ` (${att.size})` : ''}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Rubrik Penilaian */}
                  {selectedTask.rubric && selectedTask.rubric.length > 0 && (
                    <div>
                      <p className="text-xs font-extrabold text-slate-800 mb-2">Rubrik Penilaian</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {selectedTask.rubric.map((r, i) => (
                          <div key={i} className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
                            <div className="font-bold text-slate-900">{r.aspect}</div>
                            <div className="text-indigo-700 font-extrabold mt-0.5">Bobot {r.weight}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Nilai & Feedback Guru */}
                  {selectedTask.status === 'dinilai' && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                      <Award className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <p className="font-extrabold text-emerald-900 text-sm">
                          Nilai Diterima: {selectedTask.score ?? '-'} / {selectedTask.maxScore}
                        </p>
                        {selectedTask.teacherFeedback && (
                          <p className="text-emerald-800">
                            <strong>Catatan Guru:</strong> &ldquo;{selectedTask.teacherFeedback}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Riwayat & Snapshot Pengumpulan Permanen */}
                  {(selectedTask.submissions?.length || selectedTask.submission) && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 space-y-2">
                      <p className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Riwayat &amp; Snapshot Pengumpulan Permanen</span>
                      </p>
                      {selectedTask.submissions && selectedTask.submissions.length > 0 ? (
                        selectedTask.submissions.map((sub) => (
                          <div
                            key={sub.id}
                            className="text-xs pt-2 border-t border-dashed border-sky-200 space-y-0.5 text-slate-700"
                          >
                            <div>
                              <strong>Versi {sub.version}</strong> &middot; Bukti:{' '}
                              <code className="px-1.5 py-0.5 rounded bg-white border border-sky-200 text-[11px]">
                                {sub.receiptId}
                              </code>{' '}
                              &middot; {sub.submittedAt}
                            </div>
                            <div className="text-slate-600">
                              Metode: {sub.method} — <em>{sub.summary}</em>
                            </div>
                          </div>
                        ))
                      ) : selectedTask.submission ? (
                        <div className="text-xs pt-2 border-t border-dashed border-sky-200 text-slate-700">
                          <div>
                            <strong>{selectedTask.submission.file_name}</strong> &middot; Dikirim{' '}
                            {selectedTask.submission.submitted_at}
                          </div>
                          {selectedTask.submission.notes && (
                            <div className="text-slate-600 mt-0.5">Catatan: {selectedTask.submission.notes}</div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {/* Area Pengumpulan Jawaban */}
                  {isSubmissionLocked ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>
                        Tugas sudah dikumpulkan atau dikunci oleh aturan guru (snapshot tersimpan permanen).
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={handleConfirmSubmit} className="border-t border-slate-200 pt-4 space-y-3.5">
                      <p className="text-sm font-extrabold text-slate-900">Area Pengumpulan Jawaban</p>

                      {submitError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                          {submitError}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {SUBMISSION_METHODS.filter((m) => allowedMethods.includes(m.id)).map((m) => {
                          const Icon = m.icon;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setMethod(m.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                method === m.id
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {method === 'text' && (
                        <div className="space-y-1">
                          <label htmlFor="sub-text" className="text-xs font-bold text-slate-700 block">
                            Tulis Jawaban Langsung
                          </label>
                          <textarea
                            id="sub-text"
                            rows={5}
                            value={textAnswer}
                            onChange={(e) => setTextAnswer(e.target.value)}
                            placeholder="Ketik jawabanmu dengan rapi di sini..."
                            className="w-full rounded-xl border border-slate-200 p-3 text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                      )}

                      {method === 'link' && (
                        <div className="space-y-1">
                          <label htmlFor="sub-link" className="text-xs font-bold text-slate-700 block">
                            Tautan Google Drive / Video / Proyek
                          </label>
                          <input
                            id="sub-link"
                            type="url"
                            value={driveLink}
                            onChange={(e) => setDriveLink(e.target.value)}
                            placeholder="https://drive.google.com/file/d/..."
                            className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                      )}

                      {method === 'quiz' && (
                        <div className="space-y-1">
                          <label htmlFor="sub-quiz" className="text-xs font-bold text-slate-700 block">
                            Jawaban Kuis Singkat
                          </label>
                          <input
                            id="sub-quiz"
                            type="text"
                            value={quizAnswer}
                            onChange={(e) => setQuizAnswer(e.target.value)}
                            placeholder="Masukkan pilihan atau jawaban singkat..."
                            className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                      )}

                      {(method === 'file' || method === 'photo' || method === 'project') && (
                        <div className="space-y-1.5">
                          <label htmlFor="sub-file" className="text-xs font-bold text-slate-700 block">
                            {method === 'photo'
                              ? 'Unggah Foto Hasil Pekerjaan (JPG/PNG)'
                              : method === 'project'
                              ? 'Unggah Beberapa File Proyek (PDF/PNG/ZIP)'
                              : 'Unggah File Tugas (PDF/DOCX/PPTX/Gambar, maks. 10 MB)'}
                          </label>
                          <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 text-center hover:bg-slate-50 transition-colors">
                            <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                            <input
                              id="sub-file"
                              type="file"
                              multiple={method === 'project'}
                              accept={method === 'photo' ? 'image/*' : '.pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.zip'}
                              onChange={(e) => {
                                const fileList = Array.from(e.target.files || []);
                                if (method === 'project') {
                                  setProjectFiles(fileList);
                                  setSelectedFile(fileList[0] ?? null);
                                } else {
                                  setSelectedFile(fileList[0] ?? null);
                                  setProjectFiles([]);
                                }
                              }}
                              className="text-xs text-slate-600 cursor-pointer"
                            />
                            <p className="text-[11px] text-slate-500 mt-1">
                              {projectFiles.length > 0
                                ? `${projectFiles.length} berkas dipilih`
                                : selectedFile
                                ? `Berkas terpilih: ${selectedFile.name}`
                                : 'Validasi format & ukuran file berjalan sebelum unggah.'}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1">
                        <label htmlFor="sub-note" className="text-xs font-bold text-slate-700 block">
                          Catatan untuk Guru (Opsional)
                        </label>
                        <input
                          id="sub-note"
                          type="text"
                          value={studentNote}
                          onChange={(e) => setStudentNote(e.target.value)}
                          placeholder="Tambahkan keterangan singkat bila diperlukan..."
                          className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs focus:outline-none focus:border-indigo-400"
                        />
                      </div>

                      {selectedTask.draft && (
                        <p className="text-[11px] font-bold text-amber-700">
                          Draf terakhir tersimpan: {selectedTask.draft.savedAt}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSavingDraft}
                          onClick={handleSaveDraft}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingDraft ? 'Menyimpan...' : 'Simpan Draft'}</span>
                        </button>
                        {!showSubmitConfirm && (
                          <button
                            type="button"
                            disabled={submitTaskMutation.isPending}
                            onClick={() => {
                              setSubmitError(null);
                              setShowSubmitConfirm(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Kumpulkan Tugas</span>
                          </button>
                        )}
                      </div>

                      {showSubmitConfirm && (
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
                          <p className="text-xs font-bold text-indigo-950">
                            Konfirmasi Pengumpulan: {selectedTask.title}
                          </p>
                          {method === 'file' && !selectedFile && (
                            <p className="text-[11px] text-amber-800">
                              Belum ada file dipilih — jika dilanjutkan, sistem mencatat konfirmasi pengiriman tugas beserta catatan Anda.
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="submit"
                              disabled={submitTaskMutation.isPending}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{submitTaskMutation.isPending ? 'Mengirim...' : 'Kirim Tugas Sekarang'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowSubmitConfirm(false)}
                              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          Sistem menyimpan snapshot jawaban &amp; stempel waktu secara permanen saat dikumpulkan.
                        </span>
                      </p>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPOSITORI MODUL AJAR (Dipelihara untuk kompatibilitas kontrak & test) */}
      {activeTab === 'modul' && (
        <div className="space-y-4">
          {isMaterialsLoading && <TaskListSkeleton count={3} />}

          {isMaterialsError && (
            <StudentError
              message="Gagal memuat modul ajar. Coba lagi ya."
              onRetry={() => refetchMaterials()}
            />
          )}

          {!isMaterialsLoading && !isMaterialsError && (!apiMaterials || apiMaterials.length === 0) && (
            <EmptyState
              icon={BookOpen}
              title="Belum Ada Modul Ajar"
              description="Materi ajar digital belum dipublikasikan oleh guru mata pelajaran."
            />
          )}

          {!isMaterialsLoading && !isMaterialsError && apiMaterials && apiMaterials.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {apiMaterials.map((mat) => (
                <div
                  key={mat.id}
                  className="portal-card p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200">
                        {mat.subject?.name || mat.material_type || 'Materi'}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        v{mat.version || 1}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-sm text-slate-900 leading-snug">{mat.title}</h3>
                    <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                      {mat.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium truncate max-w-36">
                      {mat.file?.object_key
                        ? mat.file.object_key.split('/').pop()
                        : mat.file?.url
                        ? mat.file.url.split('/').pop()
                        : 'Dokumen PDF'}
                    </span>

                    <button
                      type="button"
                      disabled={downloadingMaterialId === mat.id}
                      onClick={() => handleDownloadMaterial(mat)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{downloadingMaterialId === mat.id ? 'Menyiapkan...' : 'Unduh PDF'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
