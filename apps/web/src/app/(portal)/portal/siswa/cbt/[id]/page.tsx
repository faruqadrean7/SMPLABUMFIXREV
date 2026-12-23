'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, FileQuestion, MonitorPlay } from 'lucide-react';
import { useStudentExams } from '@/lib/use-student-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { StudentError } from '@/features/portal/mascot/student-states';

/** Dashboard singkat sebelum siswa masuk ke layar soal. Sesi sudah diverifikasi di /cbt/masuk. */
export default function CBTExamDashboardPage() {
  const router = useRouter();
  const params = useParams();
  const examId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);
  const { data: exams, isLoading, isError, refetch } = useStudentExams();
  const exam = (exams || []).find((item) => item.id === examId);

  if (isLoading) return <LoadingSpinner label="Menyiapkan dashboard ujian..." size="lg" />;
  if (isError) return <StudentError message="Dashboard ujian gagal dimuat." onRetry={() => refetch()} />;
  if (!exam) return <StudentError message="Ujian tidak ditemukan atau sudah ditutup." onRetry={() => router.push('/portal/siswa/cbt')} />;

  return (
    <main className="min-h-[calc(100vh-8rem)] bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/portal/siswa/cbt" className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700"><ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar CBT</Link>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-indigo-950 to-blue-900 px-6 py-7 text-white sm:px-8">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/15"><MonitorPlay className="h-6 w-6" /></div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">Dashboard Ujian CBT</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{exam.title}</h1>
            <p className="mt-1 text-sm text-blue-100">{exam.subjectName || 'Mata Pelajaran'} • {exam.roomName || 'Ruang ujian'}</p>
          </div>
          <div className="space-y-5 p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><Clock className="mb-2 h-4 w-4 text-indigo-700" /><p className="text-[11px] font-bold uppercase text-slate-500">Durasi</p><p className="mt-1 text-lg font-extrabold">{exam.durationMinutes || 60} menit</p></div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><FileQuestion className="mb-2 h-4 w-4 text-indigo-700" /><p className="text-[11px] font-bold uppercase text-slate-500">Jumlah Soal</p><p className="mt-1 text-lg font-extrabold">{exam.totalQuestions ?? 0} soal</p></div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><CheckCircle2 className="mb-2 h-4 w-4 text-emerald-700" /><p className="text-[11px] font-bold uppercase text-emerald-700">Status</p><p className="mt-1 text-lg font-extrabold text-emerald-900">Terverifikasi</p></div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">Pastikan perangkat terisi daya dan koneksi stabil. Jawaban tersimpan berkala ke server. Jangan menutup tab sebelum menekan tombol kumpulkan.</div>
            <button type="button" onClick={() => router.push(`/portal/siswa/ujian/${exam.id}`)} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800">Mulai Mengerjakan Ujian <ArrowRight className="h-4 w-4" /></button>
          </div>
        </section>
      </div>
    </main>
  );
}
