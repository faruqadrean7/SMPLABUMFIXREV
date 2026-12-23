'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTeacherExams, guruApi, TeacherQuestionBankItem } from '@/features/portal/guru';
import { useTeacherSubjects } from '@/lib/use-teacher-data';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Monitor,
  ArrowLeft,
  Clock,
  CheckCircle2,
  ShieldAlert,
  UserCheck,
  Calendar,
  AlertCircle,
  Eye,
  Plus,
  BookOpen,
  FolderPlus,
  FileQuestion,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';

export default function TeacherExamsPage() {
  const { data: exams = [], isLoading: isLoadingExams } = useTeacherExams();
  const [activeTab, setActiveTab] = useState<'jadwal' | 'bank_soal' | 'monitor' | 'analisis'>('jadwal');
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [monitorData, setMonitorData] = useState<any>(null);
  const [questionReports, setQuestionReports] = useState<any[]>([]);
  const [itemAnalysis, setItemAnalysis] = useState<any[]>([]);
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);

  // Bank Soal States
  const [banks, setBanks] = useState<TeacherQuestionBankItem[]>([]);
  const [isLoadingBanks, setIsLoadingBanks] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);

  // Mata pelajaran yang diampu guru (untuk scope bank soal).
  const { data: teacherSubjects = [] } = useTeacherSubjects();

  // Form Bank Soal Baru
  const [bankName, setBankName] = useState('');
  const [bankSubjectId, setBankSubjectId] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Soal Baru
  const [questionType, setQuestionType] = useState('pg');
  const [questionText, setQuestionText] = useState('');
  const [cognitiveLevel, setCognitiveLevel] = useState('C2');
  const [difficulty, setDifficulty] = useState(2);

  // FIX-GURU-06: opsi jawaban & kunci untuk soal berbasis pilihan.
  type QuestionOptionInput = { label: string; body: string; is_correct: boolean };
  const defaultOptionsFor = (type: string): QuestionOptionInput[] => {
    if (type === 'bs') {
      return [
        { label: 'B', body: 'Benar', is_correct: false },
        { label: 'S', body: 'Salah', is_correct: false },
      ];
    }
    return ['A', 'B', 'C', 'D'].map((label) => ({ label, body: '', is_correct: false }));
  };
  const [options, setOptions] = useState<QuestionOptionInput[]>(() => defaultOptionsFor('pg'));
  const [shortAnswer, setShortAnswer] = useState('');

  // FIX-GURU-05: guard anti klik-ganda (cegah soal duplikat).
  const [isSubmittingQuestion, setIsSubmittingQuestion] = useState(false);
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  const needsOptions = ['pg', 'pg_kompleks', 'bs'].includes(questionType);
  const isSingleChoice = questionType === 'pg' || questionType === 'bs';
  const canAddOptions = questionType === 'pg' || questionType === 'pg_kompleks';

  const handleTypeChange = (type: string) => {
    setQuestionType(type);
    setOptions(defaultOptionsFor(type));
    setShortAnswer('');
  };

  const toggleCorrect = (idx: number) => {
    setOptions((prev) =>
      prev.map((o, i) => {
        if (i === idx) return { ...o, is_correct: !o.is_correct };
        return isSingleChoice ? { ...o, is_correct: false } : o;
      }),
    );
  };

  const updateOptionBody = (idx: number, body: string) =>
    setOptions((prev) => prev.map((o, i) => (i === idx ? { ...o, body } : o)));

  const addOption = () =>
    setOptions((prev) => [
      ...prev,
      { label: String.fromCharCode(65 + prev.length), body: '', is_correct: false },
    ]);

  const removeOption = (idx: number) =>
    setOptions((prev) =>
      prev.filter((_, i) => i !== idx).map((o, i) => ({ ...o, label: String.fromCharCode(65 + i) })),
    );

  const fetchBanks = async () => {
    setIsLoadingBanks(true);
    try {
      const data = await guruApi.getQuestionBanks();
      setBanks(data);
    } catch {
      // Fallback
    } finally {
      setIsLoadingBanks(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'bank_soal') {
      fetchBanks();
    }
  }, [activeTab]);

  // Default ke mapel pertama yang diampu guru.
  useEffect(() => {
    if (!bankSubjectId && teacherSubjects.length > 0) {
      setBankSubjectId(teacherSubjects[0].id);
    }
  }, [teacherSubjects, bankSubjectId]);

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingBank) return; // FIX-GURU-05: cegah submit ganda.
    if (!bankName.trim()) return;
    if (!bankSubjectId) {
      setErrorMsg('Mata pelajaran belum dipilih. Pastikan Anda memiliki penugasan mengajar.');
      return;
    }
    setErrorMsg(null);
    setIsSubmittingBank(true);
    try {
      const newBank = await guruApi.createQuestionBank({
        name: bankName,
        subject_id: bankSubjectId,
      });
      setBanks((prev) => [newBank, ...prev]);
      setBankName('');
      setIsBankModalOpen(false);
      setFeedbackMsg('Bank soal baru berhasil ditambahkan.');
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal membuat bank soal.');
    } finally {
      setIsSubmittingBank(false);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingQuestion) return; // FIX-GURU-05: cegah soal duplikat dari klik berulang.
    if (!selectedBankId || !questionText.trim()) return;

    // FIX-GURU-06: validasi & rakit opsi jawaban + kunci.
    let payloadOptions: Array<{ label: string; body: string; is_correct: boolean }> | undefined;
    let answerKey: string | undefined;

    if (needsOptions) {
      const filled = options.filter((o) => o.body.trim());
      if (filled.length < 2) {
        setErrorMsg('Minimal 2 opsi jawaban harus diisi.');
        return;
      }
      const correctCount = filled.filter((o) => o.is_correct).length;
      if (isSingleChoice && correctCount !== 1) {
        setErrorMsg('Pilih tepat satu jawaban benar untuk soal ini.');
        return;
      }
      if (!isSingleChoice && correctCount < 1) {
        setErrorMsg('Pilih minimal satu jawaban benar.');
        return;
      }
      payloadOptions = filled.map((o) => ({ label: o.label, body: o.body.trim(), is_correct: o.is_correct }));
      const correctOption = filled.find((o) => o.is_correct);
      if (correctOption) {
        answerKey = correctOption.label;
      }
    } else if (questionType === 'isian') {
      if (!shortAnswer.trim()) {
        setErrorMsg('Kunci jawaban isian singkat wajib diisi.');
        return;
      }
      answerKey = shortAnswer.trim();
      payloadOptions = [{ label: 'KUNCI', body: shortAnswer.trim(), is_correct: true }];
    }

    setErrorMsg(null);
    setIsSubmittingQuestion(true);
    // FIX-GURU-05: Sertakan Idempotency-Key untuk mencegah duplikasi
    const idempotencyKey = `idemp-q-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    try {
      await guruApi.createQuestion(selectedBankId, {
        question_type: questionType,
        body: { text: questionText, ...(answerKey ? { answer_key: answerKey } : {}) },
        cognitive_level: cognitiveLevel,
        difficulty: Number(difficulty),
        options: payloadOptions,
        answer_key: answerKey,
      }, idempotencyKey);
      setIsQuestionModalOpen(false);
      setQuestionText('');
      setOptions(defaultOptionsFor(questionType));
      setShortAnswer('');
      setFeedbackMsg('Butir soal berhasil ditambahkan ke bank soal.');
      setTimeout(() => setFeedbackMsg(null), 3000);
      fetchBanks();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menambahkan soal.');
    } finally {
      setIsSubmittingQuestion(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/portal/guru"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 font-medium transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Monitor className="h-6 w-6 text-brand-blue" />
            <span>Asesmen Digital & Bank Soal Guru</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pengelolaan butir soal mandiri per mapel, penjadwalan ujian CBT, dan monitoring pengawas lab.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 font-bold text-xs bg-blue-50 text-brand-blue border-blue-200">
            CBT Terpadu
          </Badge>
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-status-danger text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('jadwal')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'jadwal'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Jadwal &amp; Pengawas Ujian</span>
        </button>
        <button
          onClick={() => setActiveTab('bank_soal')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'bank_soal'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileQuestion className="h-4 w-4" />
          <span>Bank Soal Mandiri</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            setActiveTab('monitor');
            const targetId = selectedExamId || exams[0]?.id;
            if (!targetId) return;
            setSelectedExamId(targetId);
            setIsLoadingInsight(true);
            try {
              const { cbtApi } = await import('@/features/cbt/cbt-api');
              const [monRes, repRes] = await Promise.all([
                cbtApi.getExamMonitor(targetId).catch(() => ({ data: null })),
                cbtApi.getQuestionReports(targetId).catch(() => ({ data: [] })),
              ]);
              setMonitorData(monRes.data);
              setQuestionReports(repRes.data || []);
            } finally {
              setIsLoadingInsight(false);
            }
          }}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'monitor'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Eye className="h-4 w-4" />
          <span>Monitoring &amp; Kendala Soal</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            setActiveTab('analisis');
            const targetId = selectedExamId || exams[0]?.id;
            if (!targetId) return;
            setSelectedExamId(targetId);
            setIsLoadingInsight(true);
            try {
              const { cbtApi } = await import('@/features/cbt/cbt-api');
              const res = await cbtApi.getItemAnalysis(targetId).catch(() => ({ data: [] }));
              const rawData = res?.data;
              const items = Array.isArray(rawData)
                ? rawData
                : Array.isArray((rawData as { analysis?: unknown[] })?.analysis)
                ? (rawData as { analysis: any[] }).analysis
                : [];
              setItemAnalysis(items);
            } finally {
              setIsLoadingInsight(false);
            }
          }}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'analisis'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Analisis Butir Soal</span>
        </button>
      </div>

      {/* TAB 1: JADWAL & PENGAWAS CBT */}
      {activeTab === 'jadwal' && (
        <>
          {isLoadingExams ? (
            <div className="min-h-[250px] flex items-center justify-center bg-white rounded-2xl border border-slate-200">
              <LoadingSpinner label="Memuat jadwal ujian CBT..." size="lg" />
            </div>
          ) : exams.length === 0 ? (
            <EmptyState
              title="Tidak Ada Jadwal Ujian Aktif"
              description="Saat ini belum ada sesi penilaian tengah semester atau ujian harian CBT yang dijadwalkan."
              icon={<Monitor className="h-8 w-8 text-slate-400" />}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {exams.map((ex) => (
                <Card
                  key={ex.id}
                  className="border-slate-200 hover:border-brand-blue hover:shadow-xs transition-all flex flex-col justify-between"
                >
                  <div>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <Badge variant="outline" className="font-bold text-slate-700 bg-slate-50 text-[10px]">
                          {ex.subjectName}
                        </Badge>
                        {ex.isProctor ? (
                          <Badge className="bg-purple-50 text-purple-700 border-purple-200 font-bold text-[10px] gap-1">
                            <UserCheck className="h-3 w-3" />
                            <span>Anda Bertugas Pengawas</span>
                          </Badge>
                        ) : (
                          <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[10px]">
                            Guru Pengampu
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base font-bold text-slate-900 leading-snug">
                        {ex.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500 mt-0.5">
                        Sasaran: {ex.classNames && ex.classNames.length > 0 ? ex.classNames.join(', ') : ex.subjectName}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="pt-2 text-xs space-y-2 border-t border-slate-100 mt-2">
                      <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px]">
                        <div>
                          <span className="text-slate-400 font-medium block">Waktu Sesi:</span>
                          <span className="font-bold text-slate-800">{ex.startTime}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-medium block">Durasi & Soal:</span>
                          <span className="font-bold text-slate-800">
                            {ex.durationMinutes} Menit ({ex.totalQuestions} Soal)
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </div>

                  <div className="p-4 pt-0 mt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      Status: <strong className="text-brand-blue capitalize">{ex.status}</strong>
                    </span>
                    {ex.isProctor && (
                      <Link
                        href={`/pengawas?exam_id=${ex.id}`}
                        className="inline-flex items-center rounded-md bg-brand-blue text-white font-bold text-[11px] py-1 px-3 hover:bg-brand-blue/90 transition-colors"
                      >
                        Buka Ruang Pengawas
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: BANK SOAL MANDIRI */}
      {activeTab === 'bank_soal' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Repositori Bank Soal Pendidik</h2>
              <p className="text-xs text-slate-500">
                Buat dan kelola butir soal evaluasi pembelajaran untuk mata pelajaran yang Anda ampu.
              </p>
            </div>
            <Button
              onClick={() => setIsBankModalOpen(true)}
              className="h-9 px-3 text-xs font-bold gap-1.5 bg-brand-blue hover:bg-brand-blue/90"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Bank Soal Baru</span>
            </Button>
          </div>

          {isLoadingBanks ? (
            <div className="min-h-[200px] flex items-center justify-center bg-white rounded-2xl border border-slate-200">
              <LoadingSpinner label="Memuat bank soal..." size="md" />
            </div>
          ) : banks.length === 0 ? (
            <EmptyState
              title="Belum Ada Bank Soal Mandiri"
              description="Klik tombol 'Buat Bank Soal Baru' di atas untuk menyusun instrumen penilaian mapel Anda."
              icon={<FileQuestion className="h-8 w-8 text-slate-400" />}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {banks.map((bank) => (
                <Card key={bank.id} className="border-slate-200 hover:shadow-xs transition-all">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <Badge variant="outline" className="text-[10px] font-bold bg-slate-50 text-slate-700">
                        {bank.subject?.name || 'Mata Pelajaran'}
                      </Badge>
                      <span className="text-[11px] text-slate-400 font-semibold">
                        {bank.questions_count ?? 0} Butir Soal
                      </span>
                    </div>
                    <CardTitle className="text-sm font-bold text-slate-900">
                      {bank.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs font-bold gap-1"
                      onClick={() => {
                        setSelectedBankId(bank.id);
                        setIsQuestionModalOpen(true);
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      <span>Tambah Soal</span>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MONITORING LIVE & KENDALA SOAL DARI SISWA */}
      {activeTab === 'monitor' && (
        <div className="space-y-4">
          {exams.length > 0 && (
            <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-xs font-bold text-slate-600">Pilih Ujian:</span>
              <select
                value={selectedExamId}
                onChange={async (e) => {
                  const id = e.target.value;
                  setSelectedExamId(id);
                  setIsLoadingInsight(true);
                  try {
                    const { cbtApi } = await import('@/features/cbt/cbt-api');
                    const [monRes, repRes] = await Promise.all([
                      cbtApi.getExamMonitor(id).catch(() => ({ data: null })),
                      cbtApi.getQuestionReports(id).catch(() => ({ data: [] })),
                    ]);
                    setMonitorData(monRes.data);
                    setQuestionReports(repRes.data || []);
                  } finally {
                    setIsLoadingInsight(false);
                  }
                }}
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                {exams.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isLoadingInsight ? (
            <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-500">
              Memuat monitoring live &amp; laporan kendala soal...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold">Status Peserta Real-time</CardTitle>
                  <CardDescription className="text-xs">
                    Sumber data langsung dari backend exam sessions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {(monitorData?.participants || monitorData?.sessions || []).length === 0 ? (
                    <p className="text-slate-500">Belum ada peserta aktif pada ujian ini.</p>
                  ) : (
                    (monitorData?.participants || monitorData?.sessions || []).slice(0, 20).map((p: any, i: number) => (
                      <div key={p.session_id || i} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-900">{p.student_name}</span>
                          <p className="text-[11px] text-slate-500">{p.status}</p>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-blue-800">
                          {p.answered_questions ?? p.answered_count ?? 0}
                          {p.total_questions ? ` / ${p.total_questions}` : ''} soal terjawab
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold">Laporan Kendala Soal Siswa</CardTitle>
                  <CardDescription className="text-xs">
                    Keluhan gambar/opsi soal yang dikirim siswa saat ujian berlangsung.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {questionReports.length === 0 ? (
                    <p className="text-slate-500">Belum ada laporan kendala soal untuk ujian ini.</p>
                  ) : (
                    questionReports.map((rep: any) => (
                      <div key={rep.id} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{rep.student_name} ({rep.status})</p>
                          <p className="text-slate-600">{rep.description}</p>
                        </div>
                        {rep.status === 'terbuka' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              const { cbtApi } = await import('@/features/cbt/cbt-api');
                              await cbtApi.resolveQuestionReport(rep.id);
                              setQuestionReports((prev) =>
                                prev.map((r) => (r.id === rep.id ? { ...r, status: 'selesai' } : r))
                              );
                            }}
                            className="h-7 text-[11px]"
                          >
                            Selesai
                          </Button>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ANALISIS KUALITAS BUTIR SOAL */}
      {activeTab === 'analisis' && (
        <div className="space-y-4">
          {exams.length > 0 && (
            <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-xs font-bold text-slate-600">Pilih Ujian:</span>
              <select
                value={selectedExamId}
                onChange={async (e) => {
                  const id = e.target.value;
                  setSelectedExamId(id);
                  setIsLoadingInsight(true);
                  try {
                    const { cbtApi } = await import('@/features/cbt/cbt-api');
                    const res = await cbtApi.getItemAnalysis(id).catch(() => ({ data: [] }));
                    const rawData = res?.data;
                    const items = Array.isArray(rawData)
                      ? rawData
                      : Array.isArray((rawData as { analysis?: unknown[] })?.analysis)
                      ? (rawData as { analysis: any[] }).analysis
                      : [];
                    setItemAnalysis(items);
                  } finally {
                    setIsLoadingInsight(false);
                  }
                }}
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                {exams.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold">Analisis Kualitas Butir Soal (Empiris)</CardTitle>
              <CardDescription className="text-xs">
                Tingkat kesukaran dan daya pembeda soal dihitung dari jawaban siswa di backend.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs">
              {isLoadingInsight ? (
                <p className="text-slate-500">Menghitung analisis butir soal...</p>
              ) : itemAnalysis.length === 0 ? (
                <p className="text-slate-500">Belum tersedia data analisis untuk ujian ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Soal</th>
                        <th className="px-3 py-2">Indeks Kesukaran (p)</th>
                        <th className="px-3 py-2">Kategori Kesukaran</th>
                        <th className="px-3 py-2">Daya Pembeda (D)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {itemAnalysis.map((ia: any, idx: number) => {
                        const qText =
                          ia.question_text ||
                          ia.body?.text ||
                          ia.body?.content ||
                          `Butir Soal #${idx + 1}`;
                        const diffPct =
                          typeof ia.difficulty_index === 'number'
                            ? Math.round(ia.difficulty_index * 100)
                            : ia.correct_percentage ?? ia.pct_correct ?? 0;
                        return (
                          <tr key={ia.question_id || idx}>
                            <td className="px-3 py-2 font-medium max-w-md truncate">{qText}</td>
                            <td className="px-3 py-2 font-mono">{diffPct}%</td>
                            <td className="px-3 py-2">{ia.difficulty_category || ia.difficulty_label || '-'}</td>
                            <td className="px-3 py-2">{ia.discrimination_category || ia.discrimination_label || '-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Bank Soal Baru */}
      {isBankModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-brand-blue" />
                <span>Buat Bank Soal Baru</span>
              </h3>
              <button onClick={() => setIsBankModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBank} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mata Pelajaran</label>
                <select
                  value={bankSubjectId}
                  onChange={(e) => setBankSubjectId(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 px-2 text-xs"
                  required
                >
                  {teacherSubjects.length === 0 && (
                    <option value="">Tidak ada mata pelajaran yang diampu</option>
                  )}
                  {teacherSubjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                      {subject.code ? ` (${subject.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Bank Soal</label>
                <Input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Contoh: Bank Soal Aljabar Linear Kelas 7"
                  className="text-xs"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsBankModalOpen(false)}>
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingBank}
                  className="bg-brand-blue text-white font-bold disabled:opacity-50"
                >
                  {isSubmittingBank ? 'Menyimpan...' : 'Simpan Bank Soal'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Soal */}
      {isQuestionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-4 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileQuestion className="h-5 w-5 text-brand-blue" />
                <span>Tambah Butir Soal Evaluasi</span>
              </h3>
              <button aria-label="Tutup modal tambah soal" onClick={() => setIsQuestionModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateQuestion} className="space-y-4 text-xs">
              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-status-danger font-semibold">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipe Soal</label>
                  <select
                    aria-label="Tipe Soal"
                    value={questionType}
                    onChange={(e) => handleTypeChange(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-200 px-2 text-xs"
                  >
                    <option value="pg">Pilihan Ganda</option>
                    <option value="pg_kompleks">PG Kompleks</option>
                    <option value="bs">Benar / Salah</option>
                    <option value="menjodohkan">Menjodohkan</option>
                    <option value="isian">Isian Singkat</option>
                    <option value="uraian">Uraian / Esai</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Taksonomi Bloom</label>
                  <select
                    value={cognitiveLevel}
                    onChange={(e) => setCognitiveLevel(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-200 px-2 text-xs"
                  >
                    <option value="C1">C1 - Mengingat</option>
                    <option value="C2">C2 - Memahami</option>
                    <option value="C3">C3 - Menerapkan</option>
                    <option value="C4">C4 - Menganalisis</option>
                    <option value="C5">C5 - Mengevaluasi</option>
                    <option value="C6">C6 - Mencipta</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tingkat Kesulitan</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(Number(e.target.value))}
                    className="w-full h-9 rounded-md border border-slate-200 px-2 text-xs"
                  >
                    <option value={1}>1 - Sangat Mudah</option>
                    <option value={2}>2 - Mudah</option>
                    <option value={3}>3 - Sedang</option>
                    <option value={4}>4 - Sulit</option>
                    <option value={5}>5 - Sangat Sulit</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Teks Pertanyaan</label>
                <Textarea
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Tuliskan stimulus atau instruksi pertanyaan soal di sini..."
                  rows={4}
                  required
                />
              </div>

              {/* FIX-GURU-06: input opsi jawaban + penanda kunci untuk soal pilihan. */}
              {needsOptions && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700">
                      Opsi Jawaban {isSingleChoice ? '(pilih 1 kunci benar)' : '(boleh >1 kunci benar)'}
                    </label>
                    <span className="text-[10px] text-slate-400">Centang lingkaran = jawaban benar</span>
                  </div>
                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCorrect(idx)}
                        aria-label={`Tandai opsi ${opt.label} sebagai jawaban benar`}
                        className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-bold transition-colors ${
                          opt.is_correct
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-slate-500 hover:border-emerald-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                      <Input
                        value={opt.body}
                        onChange={(e) => updateOptionBody(idx, e.target.value)}
                        placeholder={`Isi opsi ${opt.label}`}
                        disabled={questionType === 'bs'}
                        className="h-8 text-xs"
                      />
                      {canAddOptions && options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeOption(idx)}
                          aria-label={`Hapus opsi ${opt.label}`}
                          className="shrink-0 text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {canAddOptions && (
                    <button
                      type="button"
                      onClick={addOption}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-blue hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" /> Tambah opsi
                    </button>
                  )}
                </div>
              )}

              {questionType === 'isian' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kunci Jawaban (Isian Singkat)</label>
                  <Input
                    value={shortAnswer}
                    onChange={(e) => setShortAnswer(e.target.value)}
                    placeholder="Jawaban benar yang diharapkan"
                    className="h-8 text-xs"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsQuestionModalOpen(false)}>
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingQuestion}
                  className="bg-brand-blue text-white font-bold disabled:opacity-50"
                >
                  {isSubmittingQuestion ? 'Menyimpan...' : 'Simpan Butir Soal'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
