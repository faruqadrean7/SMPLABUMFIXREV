'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Calendar, KeyRound, MonitorPlay, ShieldCheck } from 'lucide-react';
import { StudentExamItem, useStudentDashboard, useStudentExams } from '@/lib/use-student-data';
import { cbtApi, cbtSessionLock } from '@/features/cbt/cbt-api';
import { StudentCBTExamItem } from '@/types/student';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { StudentError } from '@/features/portal/mascot/student-states';

function normalizeExam(exam: StudentExamItem): StudentCBTExamItem {
  return {
    id: exam.id,
    title: exam.title,
    subject_name: exam.subjectName,
    subject_code: 'CBT',
    teacher_name: 'Guru Pengampu CBT',
    date_str: exam.startTime ? new Date(exam.startTime).toLocaleDateString('id-ID') : 'Hari Ini',
    time_range: exam.startTime ? `${new Date(exam.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB` : 'Jadwal aktif',
    duration_minutes: exam.durationMinutes || 60,
    total_questions: exam.totalQuestions ?? 0,
    room_name: exam.roomName || 'Lab Komputer 1',
    kktp: exam.kktp || 75,
    status: 'aktif',
    token_required: '',
    score: exam.score,
    is_passed: exam.score !== undefined && exam.score !== null ? exam.score >= (exam.kktp || 75) : undefined,
  };
}

export default function StudentCbtEntryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: apiExams, isLoading, isError, refetch } = useStudentExams();
  const { data: studentDash } = useStudentDashboard();
  const exams = useMemo(() => (apiExams || []).map(normalizeExam), [apiExams]);
  const [selectedExamId, setSelectedExamId] = useState(searchParams.get('exam') || '');
  const [studentNumber, setStudentNumber] = useState(studentDash?.nis || '');
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedExam = exams.find((exam) => exam.id === selectedExamId) || exams[0] || null;

  React.useEffect(() => {
    if (!selectedExamId && exams[0]) setSelectedExamId(exams[0].id);
  }, [exams, selectedExamId]);

  React.useEffect(() => {
    if (!studentNumber && studentDash?.nis) setStudentNumber(studentDash.nis);
  }, [studentDash?.nis, studentNumber]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedExam) return;

    const cleanNumber = studentNumber.trim();
    const cleanToken = token.trim().toUpperCase();
    if (!cleanNumber || !cleanToken) {
      setError('Nomor peserta dan token pengawas wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const response = await cbtApi.startStudentSession(selectedExam.id, {
        student_number: cleanNumber,
        token: cleanToken,
        device_fingerprint: cbtSessionLock.getDeviceFingerprint(),
      });
      if (response.data?.session_lock_token) {
        cbtSessionLock.setLockToken(selectedExam.id, response.data.session_lock_token);
        if (response.data.session_id) cbtSessionLock.setLockToken(response.data.session_id, response.data.session_lock_token);
      }
      router.push(`/portal/siswa/cbt/${selectedExam.id}`);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.message || 'Nomor peserta atau token tidak cocok. Periksa kembali dengan pengawas ruang.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <LoadingSpinner label="Memuat ruang ujian CBT..." size="lg" />;
  if (isError) return <StudentError message="Gagal memuat daftar ujian CBT." onRetry={() => refetch()} />;

  return (
    <main className="min-h-[calc(100vh-8rem)] bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/portal/siswa/dashboard" className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Dashboard Siswa
        </Link>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-indigo-950 to-blue-900 px-6 py-6 text-white sm:px-8">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <MonitorPlay className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Masuk Ruang Ujian CBT</h1>
            <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-blue-100 sm:text-sm">
              Pilih ujian, masukkan Nomor Peserta, lalu ketik token yang diumumkan pengawas ruang.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
            {exams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Belum ada ujian yang dapat dimasuki. Tunggu jadwal dibuka oleh sekolah.
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="cbt-exam" className="text-xs font-bold uppercase tracking-wide text-slate-700">Pilih Ujian</label>
                  <select id="cbt-exam" value={selectedExam?.id || ''} onChange={(event) => setSelectedExamId(event.target.value)} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-100">
                    {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.title} • {exam.subject_name}</option>)}
                  </select>
                  {selectedExam && <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><Calendar className="h-3 w-3" /> {selectedExam.date_str} • {selectedExam.duration_minutes} menit • {selectedExam.total_questions} soal</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-number" className="text-xs font-bold uppercase tracking-wide text-slate-700">Nomor Peserta Siswa</label>
                  <input id="student-number" value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} placeholder="Contoh: 2026001" autoComplete="off" className="h-12 w-full rounded-xl border-2 border-slate-200 px-4 text-center font-mono text-lg font-bold tracking-wider text-slate-900 focus:border-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
                  <p className="text-[11px] text-slate-500">Nomor ini dicocokkan dengan akun siswa oleh server.</p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="proctor-token" className="text-xs font-bold uppercase tracking-wide text-slate-700">Token dari Pengawas</label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <input id="proctor-token" value={token} onChange={(event) => setToken(event.target.value.toUpperCase())} placeholder="Masukkan token ruang" autoComplete="one-time-code" className="h-12 w-full rounded-xl border-2 border-slate-200 pl-10 pr-4 text-center font-mono text-lg font-black uppercase tracking-[0.3em] text-slate-900 focus:border-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-900">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Token hanya diberikan langsung oleh pengawas. Jangan membagikan token kepada siswa lain.</span>
                </div>

                {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">{error}</div>}

                <button type="submit" disabled={isSubmitting} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60">
                  {isSubmitting ? 'Memverifikasi...' : 'Verifikasi & Masuk Dashboard Ujian'}
                  {!isSubmitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}
