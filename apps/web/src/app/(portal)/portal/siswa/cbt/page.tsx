'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  MonitorPlay, 
  KeyRound, 
  Clock, 
  MapPin, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  ArrowRight, 
  ShieldCheck, 
  X, 
  FileSpreadsheet, 
  School, 
  LifeBuoy, 
  HelpCircle,
  Inbox,
  LockKeyhole,
} from 'lucide-react';
import { StudentCBTExamItem } from '@/types/student';
import { useStudentExams, useStudentDashboard } from '@/lib/use-student-data';
import { cbtApi, cbtSessionLock } from '@/features/cbt/cbt-api';
import { ExamListSkeleton } from '@/components/ui/student-skeletons';
import { EmptyState } from '@/components/ui/empty-state';
import { StudentError } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';
import { CbtStudentMotivationCard } from '@/components/cbt';
import { StudentExamBrowserInfo } from '@/features/portal/student-exam-browser-info';
import { useStudentMobileViewport } from '@/features/portal/use-student-mobile-viewport';
import { InfoListPanel } from '@/components/shared/info-list-panel';

export default function StudentCBTListPage() {
  const isMobile = useStudentMobileViewport();
  const [browserWorkspace, setBrowserWorkspace] = useState(false);
  useEffect(() => { setBrowserWorkspace(new URLSearchParams(window.location.search).get('mode') === 'browser'); }, []);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'aktif' | 'terjadwal' | 'riwayat'>('aktif');
  const [tokenInput, setTokenInput] = useState('');
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [isVerifyingToken, setIsVerifyingToken] = useState(false);
  const [cbtLocked, setCbtLocked] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);

  const { data: apiExams, isLoading, isError, refetch } = useStudentExams();
  const { data: studentDash } = useStudentDashboard();

  useEffect(() => {
    let mounted = true;
    cbtApi.getAccessControl()
      .then((response) => { if (mounted) setCbtLocked(Boolean(response.data?.is_locked)); })
      .catch(() => { /* Endpoint error tidak menggantikan enforcement server. */ })
      .finally(() => { if (mounted) setAccessChecked(true); });
    return () => { mounted = false; };
  }, []);

  if (accessChecked && cbtLocked) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <LockKeyhole className="mx-auto h-10 w-10 text-amber-700" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">Menu CBT sedang dikunci</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Akses ujian dibuka oleh sekolah hanya pada jadwal pelaksanaan. Silakan kembali saat pengawas memberi instruksi.</p>
          <Link href="/portal/siswa/dashboard" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white">Kembali ke beranda</Link>
        </div>
      </div>
    );
  }

  const allExams: StudentCBTExamItem[] = apiExams
    ? apiExams.map((e) => {
        const rawStatus = (e.status || '').toLowerCase();
        let normalizedStatus: 'aktif' | 'terjadwal' | 'selesai' = 'aktif';
        if (rawStatus === 'selesai' || rawStatus === 'finished' || rawStatus === 'completed') {
          normalizedStatus = 'selesai';
        } else if (rawStatus === 'terjadwal' || rawStatus === 'dijadwalkan' || rawStatus === 'scheduled') {
          normalizedStatus = 'terjadwal';
        } else {
          normalizedStatus = 'aktif';
        }

        const formatWibDate = (iso?: string) => {
          if (!iso) return 'Hari Ini';
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return iso.split('T')[0];
          return d.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Jakarta',
          });
        };
        const formatWibTime = (iso?: string) => {
          if (!iso) return '';
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return iso.slice(11, 16);
          return d.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone: 'Asia/Jakarta',
          }).replace(':', '.');
        };

        return {
          id: e.id,
          title: e.title,
          subject_name: e.subjectName,
          subject_code: 'CBT',
          teacher_name: 'Guru Pengampu CBT',
          date_str: formatWibDate(e.startTime),
          time_range: e.startTime
            ? `${formatWibTime(e.startTime)} - ${formatWibTime(e.endTime)} WIB`
            : '07.30 - 09.00 WIB',
          duration_minutes: e.durationMinutes || 60,
          total_questions: e.totalQuestions ?? 0,
          room_name: e.roomName || 'Lab Komputer 1',
          kktp: e.kktp || 75,
          status: normalizedStatus,
          token_required: '',
          score: e.score,
          is_passed: e.score !== undefined && e.score !== null ? e.score >= (e.kktp || 75) : undefined,
        };
      })
    : [];

  // Filter exams by status
  const activeExams = allExams.filter(e => e.status === 'aktif');
  const upcomingExams = allExams.filter(e => e.status === 'terjadwal');
  const pastExams = allExams.filter(e => e.status === 'selesai');

  // Dynamic calculations derived from actual past exams
  const pastExamsWithScores = pastExams.filter(e => typeof e.score === 'number');
  const totalScore = pastExamsWithScores.reduce((acc, curr) => acc + (curr.score || 0), 0);
  const averageScore = pastExamsWithScores.length > 0 ? (totalScore / pastExamsWithScores.length).toFixed(1) : null;
  const highestScore = pastExamsWithScores.length > 0 ? Math.max(...pastExamsWithScores.map(e => e.score || 0)) : null;

  const passedCount = pastExams.filter(e => e.is_passed || (typeof e.score === 'number' && e.score >= e.kktp)).length;
  const passRate = pastExams.length > 0 ? Math.round((passedCount / pastExams.length) * 100) : null;

  const activeExamToday = activeExams[0] || null;
  const selectedExam = allExams.find(ex => ex.id === selectedExamId) || null;

  const handleStartExam = (examId: string) => {
    router.push(`/portal/siswa/cbt/masuk?exam=${encodeURIComponent(examId)}`);
  };

  const handleVerifyTokenAndProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    const exam = allExams.find(ex => ex.id === selectedExamId);
    if (!exam) return;

    const trimmedToken = tokenInput.trim().toUpperCase();
    if (!trimmedToken) {
      setTokenError('Token ruang ujian wajib dimasukkan.');
      return;
    }

    setIsVerifyingToken(true);
    setTokenError(null);

    try {
      // FE-CBT-UJIAN-01 & SEC-CBT-02: Verifikasi token wajib melalui otoritas server tanpa fallback bypass klien
      const deviceFingerprint = cbtSessionLock.getDeviceFingerprint();
      const res = await cbtApi.startStudentSession(exam.id, {
        token: trimmedToken,
        student_number: studentDash?.nis || undefined,
        device_fingerprint: deviceFingerprint,
      });

      if (res.data?.session_lock_token) {
        cbtSessionLock.setLockToken(exam.id, res.data.session_lock_token);
        if (res.data.session_id) {
          cbtSessionLock.setLockToken(res.data.session_id, res.data.session_lock_token);
        }
      }

      // Masuk ke ruang ujian CBT kanonis
      router.push(`/portal/siswa/ujian/${exam.id}`);
    } catch (err: any) {
      const serverMessage =
        err?.message ||
        err?.response?.data?.message ||
        'Token tidak valid atau tidak cocok dengan ruang ujian. Pastikan token sesuai dengan yang tertera di papan pengawas.';
      setTokenError(serverMessage);
    } finally {
      setIsVerifyingToken(false);
    }
  };

  // ─── DYNAMIC SUMMARY CARDS (HANYA MUNCUL JIKA DATANYA ADA) ───
  const summaryCards: React.ReactNode[] = [];

  // Card 1: Sesi Ujian Aktif Hari Ini (Hanya muncul bila ada ujian aktif)
  if (activeExams.length > 0 && activeExamToday) {
    summaryCards.push(
      <div key="active-exam" className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-100">
          <span className="text-xs font-medium text-slate-500">Sesi Ujian Hari Ini</span>
          <span className="text-xs font-medium text-rose-700">Wajib Masuk</span>
        </div>
        <div className="my-2">
          <span className="text-2xl font-semibold text-slate-900 tracking-tight block">
            {activeExams.length} Sesi
          </span>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {activeExamToday.subject_name} • {activeExamToday.time_range}
          </p>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setActiveTab('aktif');
              handleStartExam(activeExamToday.id);
            }}
            className="w-full text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center justify-between group transition-colors cursor-pointer text-left"
          >
            <span>Token Ruang Pengawas</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
          </button>
        </div>
      </div>
    );
  }

  // Card 2: Jadwal Ujian Mendatang (Hanya muncul bila ada jadwal mendatang)
  if (upcomingExams.length > 0) {
    const nextExam = upcomingExams[0];
    summaryCards.push(
      <div key="upcoming-exam" className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-100">
          <span className="text-xs font-medium text-slate-500">Ujian Mendatang</span>
          <span className="text-xs font-medium text-slate-600">Terjadwal</span>
        </div>
        <div className="my-2">
          <span className="text-2xl font-semibold text-slate-900 tracking-tight block">
            {upcomingExams.length} Sesi
          </span>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {nextExam.subject_name} • {nextExam.date_str}
          </p>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <button
            onClick={() => setActiveTab('terjadwal')}
            className="w-full text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center justify-between group transition-colors cursor-pointer text-left"
          >
            <span>Lihat Jadwal Terinci</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
          </button>
        </div>
      </div>
    );
  }

  // Card 3: Ketuntasan Asesmen CBT (Hanya muncul bila sudah ada riwayat ujian yang tuntas dinilai)
  if (pastExams.length > 0 && passRate !== null) {
    summaryCards.push(
      <div key="pass-rate" className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-100">
          <span className="text-xs font-medium text-slate-500">Ketuntasan Asesmen CBT</span>
          <span className="text-xs font-medium text-emerald-700">{passedCount} / {pastExams.length} Tuntas</span>
        </div>
        <div className="my-2">
          <span className="text-2xl font-semibold text-slate-900 tracking-tight block">
            {passRate}%
          </span>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Batas KKTP 75.0 • {pastExams.length} Ujian Selesai
          </p>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <button
            onClick={() => setActiveTab('riwayat')}
            className="w-full text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center justify-between group transition-colors cursor-pointer text-left"
          >
            <span>Rekap Nilai Riwayat</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
          </button>
        </div>
      </div>
    );
  }

  // Card 4: Rerata Skor Siswa (Hanya muncul bila data skor asesmen lampau tersedia)
  if (pastExamsWithScores.length > 0 && averageScore !== null) {
    summaryCards.push(
      <div key="average-score" className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-100">
          <span className="text-xs font-medium text-slate-500">Rerata Skor Siswa</span>
          {highestScore !== null && (
            <span className="text-xs font-medium text-slate-600">Tertinggi {highestScore}</span>
          )}
        </div>
        <div className="my-2">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-semibold text-slate-900 tracking-tight">
              {averageScore}
            </span>
            <span className="text-xs font-normal text-slate-500 font-mono">/ 100</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Dari {pastExamsWithScores.length} Asesmen Selesai
          </p>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <Link
            href="/portal/siswa/nilai"
            className="text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center justify-between group transition-colors"
          >
            <span>Ledger Nilai Rapor</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
          </Link>
        </div>
      </div>
    );
  }

  if (isMobile && !browserWorkspace) return <StudentExamBrowserInfo />;

  return (
    <div className="flex flex-col gap-3.5 max-w-full pb-6 text-slate-900 font-sans">
      {/* ─── 1. INTEGRATED CBT HERO BANNER (DATA-DRIVEN) ─── */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Identity & Dynamic Status */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight">
                Ruang Asesmen &amp; Ujian CBT Siswa
              </h1>
              <span className="text-xs font-medium text-slate-500">
                {activeExamToday ? `${activeExamToday.room_name} · Workstation Online` : 'Standby'}
              </span>
            </div>

            {/* Status Row */}
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              {activeExamToday ? (
                <span className="font-medium text-emerald-700">
                  Sesi Hari Ini: {activeExamToday.title} ({activeExamToday.time_range})
                </span>
              ) : (
                <span>
                  Jadwal Terdekat: {upcomingExams[0]?.title || 'Belum ada agenda ujian baru'}
                  {upcomingExams[0]?.date_str && ` (${upcomingExams[0].date_str})`}
                </span>
              )}
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span>
                Peserta: <strong className="text-slate-900 font-medium">{studentDash?.name || 'Siswa Terdaftar'} ({studentDash?.className || 'Kelas Siswa'})</strong>
              </span>
            </div>
          </div>

          {/* Right: Tab Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 self-start sm:self-auto shrink-0">
            <button
              onClick={() => setActiveTab('aktif')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'aktif'
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ujian Hari Ini ({activeExams.length})
            </button>
            <button
              onClick={() => setActiveTab('terjadwal')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'terjadwal'
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mendatang ({upcomingExams.length})
            </button>
            <button
              onClick={() => setActiveTab('riwayat')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'riwayat'
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Nilai ({pastExams.length})
            </button>
          </div>
        </div>
      </div>

      {/* ─── 2. REIMAGINED VISUAL METRICS (HANYA DITAMPILKAN JIKA DATANYA ADA) ─── */}
      {summaryCards.length > 0 && (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${
          summaryCards.length === 1 ? 'xl:grid-cols-1 max-w-sm' :
          summaryCards.length === 2 ? 'xl:grid-cols-2' :
          summaryCards.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
        } gap-3 shrink-0`}>
          {summaryCards}
        </div>
      )}

      <CbtStudentMotivationCard
        completedExams={pastExams.length}
        averageScore={averageScore ? Number(averageScore) : null}
        nextExamTitle={upcomingExams[0]?.title || activeExamToday?.title || null}
      />

      {/* ─── 3. DUA KOLOM UTAMA: DAFTAR UJIAN vs TATA TERTIB & PENGAWAS ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* KOLOM KIRI (7 Kolom): Daftar Sesi Ujian Sesuai Tab */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="rounded-lg border border-slate-200 bg-white flex flex-col">
            {/* Header Kolom */}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {activeTab === 'aktif' && 'Daftar Sesi Ujian Aktif Hari Ini'}
                  {activeTab === 'terjadwal' && 'Jadwal Ujian CBT Mendatang'}
                  {activeTab === 'riwayat' && 'Riwayat Hasil Ujian CBT'}
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {activeTab === 'aktif' && 'Wajib memasukkan token pengawas untuk membuka naskah soal.'}
                  {activeTab === 'terjadwal' && 'Jadwal asesmen sumatif yang telah dijadwalkan guru pengampu.'}
                  {activeTab === 'riwayat' && 'Nilai asesmen yang telah dikoreksi dan tervalidasi.'}
                </p>
              </div>

              <span className="text-xs font-normal text-slate-500 shrink-0">
                {activeTab === 'aktif' && `${activeExams.length} Sesi Aktif`}
                {activeTab === 'terjadwal' && `${upcomingExams.length} Terjadwal`}
                {activeTab === 'riwayat' && `${pastExams.length} Selesai`}
              </span>
            </div>

            {/* List Stream */}
            <div className="divide-y divide-slate-200">
              {isLoading && <ExamListSkeleton count={2} />}

              {isError && (
                <StudentError
                  message="Gagal memuat jadwal ujian CBT. Coba lagi ya."
                  onRetry={() => refetch()}
                />
              )}

              {/* TAB 1: UJIAN AKTIF */}
              {!isLoading && !isError && activeTab === 'aktif' && (
                <>
                  {activeExams.length === 0 ? (
                    <EmptyState
                      icon={MonitorPlay}
                      title="Tidak Ada Sesi Ujian Aktif Saat Ini"
                      description="Seluruh jadwal ujian Anda hari ini telah selesai atau belum dimulai oleh pengawas lab."
                    />
                  ) : (
                    activeExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-medium text-rose-700">Sesi Berlangsung</span>
                              <span className="text-slate-300">•</span>
                              <span className="font-medium text-slate-600">{exam.subject_name}</span>
                            </div>
                            <h3 className="font-semibold text-base text-slate-900 mt-1">
                              {exam.title}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Guru Pengampu: <span className="text-slate-700">{exam.teacher_name}</span>
                            </p>
                          </div>

                          <span className="text-xs font-medium text-slate-600 shrink-0">
                            KKTP {exam.kktp}
                          </span>
                        </div>

                        {/* 4 Detail Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-100 text-xs">
                          <div>
                            <span className="text-slate-500 block">Waktu Sesi</span>
                            <span className="font-medium text-slate-900 mt-0.5 block">
                              {exam.time_range}
                            </span>
                          </div>

                          <div>
                            <span className="text-slate-500 block">Durasi Soal</span>
                            <span className="font-medium text-slate-900 mt-0.5 block">
                              {exam.duration_minutes} Menit ({exam.total_questions} Butir)
                            </span>
                          </div>

                          <div>
                            <span className="text-slate-500 block">Lokasi Lab</span>
                            <span className="font-medium text-slate-900 mt-0.5 block">
                              {exam.room_name}
                            </span>
                          </div>

                          <div>
                            <span className="text-slate-500 block">Token Pengawas</span>
                            <span className="font-medium text-rose-700 mt-0.5 block">
                              Wajib Input Token Lab
                            </span>
                          </div>
                        </div>

                        {/* Bottom Actions */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-xs text-slate-500">
                            Siapkan workstation dalam mode layar penuh sebelum memulai.
                          </p>
                          <button
                            onClick={() => handleStartExam(exam.id)}
                            className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-white" />
                            <span>Masukkan Token &amp; Mulai Ujian ➔</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 2: JADWAL MENDATANG */}
              {!isLoading && !isError && activeTab === 'terjadwal' && (
                <>
                  {upcomingExams.length === 0 ? (
                    <EmptyState
                      icon={Calendar}
                      title="Tidak Ada Jadwal Ujian Mendatang"
                      description="Belum ada asesmen sumatif baru yang diagendakan guru pengampu pada periode ini."
                    />
                  ) : (
                    upcomingExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 transition-colors shadow-2xs space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-900 border border-blue-200">
                                Terjadwal
                              </span>
                              <span className="text-xs font-semibold text-slate-600">
                                {exam.subject_name} ({exam.subject_code})
                              </span>
                            </div>
                            <h4 className="font-bold text-sm text-slate-900 mt-1">
                              {exam.title}
                            </h4>
                            <p className="text-xs text-slate-500 font-normal mt-0.5">
                              Guru Pengampu: {exam.teacher_name}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto shadow-2xs">
                            {exam.date_str}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="w-3.5 h-3.5 text-slate-400" /> {exam.time_range} ({exam.duration_minutes} Menit)
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="flex items-center gap-1 font-medium">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" /> {exam.room_name}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="font-medium text-slate-700">
                            KKTP Target: {exam.kktp}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 3: RIWAYAT NILAI */}
              {!isLoading && !isError && activeTab === 'riwayat' && (
                <>
                  {pastExams.length === 0 ? (
                    <EmptyState
                      icon={CheckCircle2}
                      title="Belum Ada Riwayat Hasil Ujian"
                      description="Hasil ujian CBT yang telah dikoreksi dan divalidasi akan tampil di tab ini."
                    />
                  ) : (
                    pastExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 transition-colors shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-800 text-white shadow-2xs">
                              Tuntas Selesai
                            </span>
                            <span className="text-xs text-slate-500 font-mono font-semibold">{exam.date_str}</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs text-slate-600">{exam.room_name}</span>
                          </div>
                          <h4 className="font-bold text-sm text-slate-900 mt-1">
                            {exam.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Mapel: {exam.subject_name} ({exam.subject_code}) • Pengampu: {exam.teacher_name}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                          {typeof exam.score === 'number' && (
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 font-medium block">Skor Asesmen:</span>
                              <div className="flex items-baseline justify-end gap-1">
                                <span className="text-2xl font-extrabold text-slate-900 tracking-tight leading-none">{exam.score}</span>
                                <span className="text-xs font-semibold text-slate-400 font-mono">/ 100</span>
                              </div>
                            </div>
                          )}

                          {typeof exam.score === 'number' ? (
                            exam.score >= exam.kktp ? (
                              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                                TUNTAS (KKTP: {exam.kktp})
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 shadow-2xs">
                                BELUM TUNTAS (KKTP: {exam.kktp})
                              </span>
                            )
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs">
                              MENUNGGU RILIS NILAI
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* KOLOM KANAN (5 Kolom): Tata Tertib Ujian & Pengawas Lab */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <InfoListPanel
            title="Tata tertib ujian"
            subtitle="Baca ketentuan berikut sebelum mulai mengerjakan."
            meta="Lab Komputer / Ketentuan Sekolah"
            items={[
              {
                number: '01',
                title: 'Tetap di halaman ujian',
                description:
                  'Perpindahan tab atau jendela akan tercatat. Lebih dari 3 peringatan, ujian terkunci otomatis.',
                status: 'Maks. 3 peringatan',
                tone: 'warning',
              },
              {
                number: '02',
                title: 'Jawaban disimpan otomatis',
                description:
                  'Jawaban langsung dienkripsi dan disimpan ke server lokal. Progres tetap tersimpan saat listrik terganggu.',
                status: 'Realtime',
                tone: 'success',
              },
              {
                number: '03',
                title: 'Gunakan mode layar penuh',
                description:
                  'Selama ujian, Ctrl+C, Ctrl+V, dan inspeksi kode dinonaktifkan.',
                status: 'Wajib',
                tone: 'neutral',
              },
            ]}
          />

          {/* Pengawas Ujian / Teknisi Lab */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <header className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {activeExamToday ? 'Pengawas Ruang Ujian' : 'Infrastruktur & Teknisi Lab'}
              </h2>
              <span className="text-xs text-slate-500">
                {activeExamToday?.room_name || 'Lab Komputer Labschool'}
              </span>
            </header>

            <div className="px-5 py-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {activeExamToday?.teacher_name || 'Tim Pengawas Ruang CBT'}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  {activeExamToday ? `Pengawas Sesi • ${activeExamToday.subject_name}` : 'Layanan Pengawasan Asesmen CBT'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => toast.info('Silakan angkat tangan di tempat duduk Anda untuk memanggil pengawas ruang ujian secara langsung.', 'Prosedur Bantuan Lab')}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-slate-600" />
                  <span>Prosedur Bantuan</span>
                </button>

                <button
                  type="button"
                  onClick={() => toast.info('Token ruang ujian hanya diumumkan secara langsung oleh pengawas ruang di laboratorium saat jadwal sesi dimulai.', 'Panduan Token')}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-600" />
                  <span>Panduan Token</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bentuk Soal yang Didukung Sistem CBT */}
      <InfoListPanel
        title="Bentuk soal yang didukung sistem CBT"
        subtitle="Timer divalidasi server, jawaban tersimpan otomatis, dan mendukung 8 format evaluasi digital."
        meta="8 Format Evaluasi"
        items={[
          { number: '01', title: 'Pilihan Ganda', description: 'Satu jawaban benar dari beberapa pilihan.', status: 'Otomatis', tone: 'neutral' },
          { number: '02', title: 'PG Kompleks', description: 'Lebih dari satu jawaban benar dalam satu soal.', status: 'Otomatis', tone: 'neutral' },
          { number: '03', title: 'Benar / Salah', description: 'Evaluasi kebenaran pernyataan singkat.', status: 'Otomatis', tone: 'neutral' },
          { number: '04', title: 'Isian Singkat', description: 'Jawaban teks atau angka pendek.', status: 'Otomatis', tone: 'neutral' },
          { number: '05', title: 'Esai / Uraian', description: 'Jawaban panjang dengan rubrik penilaian.', status: 'Dinilai guru', tone: 'muted' },
          { number: '06', title: 'Menjodohkan', description: 'Memasangkan dua daftar konsep terkait.', status: 'Otomatis', tone: 'neutral' },
          { number: '07', title: 'Upload Jawaban', description: 'Unggah foto atau dokumen hasil kerja.', status: 'Dinilai guru', tone: 'muted' },
          { number: '08', title: 'Soal Gambar', description: 'Soal berbasis diagram, grafik, atau ilustrasi.', status: 'Didukung', tone: 'success' },
        ]}
      />

      {/* ─── MODAL INPUT TOKEN RUANG CBT (STANDARDIZED POPUP) ─── */}
      {selectedExamId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header Bar */}
            <div className="px-6 py-4 bg-white border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 flex items-center justify-center font-bold shrink-0">
                  <KeyRound className="w-5 h-5 text-blue-900" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 tracking-tight">
                    Validasi Token Ruang CBT
                  </h3>
                  <p className="text-xs text-slate-500 font-normal">
                    {selectedExam ? `${selectedExam.subject_name} • ${selectedExam.room_name}` : 'Laboratorium Komputer • Labschool UM'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedExamId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleVerifyTokenAndProceed}>
              <div className="p-6 space-y-4">
                {/* Exam Details Preview Card */}
                {selectedExam && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/90 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                      <span className="text-slate-500 font-semibold shrink-0">Nama Ujian:</span>
                      <span className="font-bold text-slate-900 text-right">{selectedExam.title}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-0.5">
                      <div>
                        <span className="text-slate-500 font-semibold block text-[11px]">Durasi Sesi:</span>
                        <span className="font-bold text-slate-900">{selectedExam.duration_minutes} Menit ({selectedExam.total_questions} Soal)</span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-semibold block text-[11px]">Ruang Workstation:</span>
                        <span className="font-bold text-slate-900">{selectedExam.room_name}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Instructions Alert Strip */}
                <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200/80 text-xs text-blue-950 flex items-start gap-2.5">
                  <HelpCircle className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <p className="font-normal">
                      Masukkan token sesi ujian yang diumumkan oleh pengawas di ruang lab komputer. Setelah token diverifikasi, sesi ujian terkunci pada perangkat ini dan timer server mulai berjalan.
                    </p>
                  </div>
                </div>

                {/* Token Input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Masukkan Token Ujian *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 6 Karakter Token"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                    className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-center font-mono font-black text-xl uppercase tracking-widest text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-blue-900 transition-colors"
                    autoFocus
                  />
                  <p className="text-[11px] text-slate-500 font-medium text-center">
                    Token otomatis dikonversi ke huruf kapital.
                  </p>
                </div>

                {/* Error Banner */}
                {tokenError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{tokenError}</span>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isVerifyingToken}
                  onClick={() => setSelectedExamId(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingToken}
                  className="px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-950 disabled:opacity-70 text-white text-xs font-bold tracking-wider uppercase transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {isVerifyingToken ? (
                    <>
                      <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <>
                      <span>Verifikasi & Masuk Ujian</span>
                      <ArrowRight className="w-3.5 h-3.5 text-white" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
