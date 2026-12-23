'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Video, Search, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useStudentCourses } from '@/features/student-portal/student-portal-api';
import { useStudentDashboard } from '@/lib/use-student-data';
import { StudentSubjectArt, studentSubjectStyle } from '@/features/portal/student-visual-theme';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';

const SUBJECT_GRADIENTS = [
  'from-sky-600 to-indigo-600',
  'from-emerald-600 to-teal-600',
  'from-violet-600 to-purple-600',
  'from-amber-600 to-orange-600',
  'from-rose-600 to-pink-600',
  'from-blue-700 to-cyan-600',
];

export default function StudentPembelajaranPage() {
  const { data: courses = [], isLoading, isError, refetch } = useStudentCourses();
  const { data: dash } = useStudentDashboard();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);
  }, []);

  if (isLoading) return <StudentLoading label="Memuat daftar mata pelajaran kamu..." />;
  if (isError) {
    return (
      <StudentError
        message="Gagal memuat mata pelajaran. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const normalized = query.trim().toLowerCase();
  const filtered = courses.filter(
    (c) =>
      !normalized ||
      c.name.toLowerCase().includes(normalized) ||
      c.teacher.toLowerCase().includes(normalized) ||
      c.code.toLowerCase().includes(normalized)
  );

  return (
    <div className="student-study-page space-y-4 text-slate-900 portal-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-600" />
            <span className="lg:hidden">Belajar</span><span className="hidden lg:inline">Pembelajaran Saya ({dash?.className || 'Kelas Aktif'})</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Temukan materi dan lanjutkan aktivitas belajarmu.
          </p>
        </div>

        <div className="student-study-tools flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cari mata pelajaran atau guru"
              placeholder="Cari mapel atau guru..."
              className="h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-indigo-400"
            />
          </div>
          <Link
            href="/portal/siswa/kelas-virtual"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
          >
            <Video className="w-3.5 h-3.5 text-indigo-600" />
            <span>Cek Kelas Virtual</span>
          </Link>
        </div>
      </div>

      {filtered.length === 0 ? (
        <StudentEmpty
          title="Belum ada mata pelajaran"
          hint={
            normalized
              ? `Tidak ditemukan mata pelajaran untuk pencarian "${query}".`
              : 'Daftar mata pelajaran untuk kelasmu belum tersedia di semester aktif.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((subj, idx) => {
            const grad = SUBJECT_GRADIENTS[idx % SUBJECT_GRADIENTS.length];
            const subjectStyle = studentSubjectStyle(subj.name, subj.code);
            const pct = Math.min(100, Math.max(0, subj.progressPercent || 0));
            return (
              <article
                key={subj.subjectId || subj.id}
                className={`student-course-card student-tone-${subjectStyle.tone} portal-card portal-card-hover overflow-hidden flex flex-col`}
              >
                <div className={`student-course-cover bg-gradient-to-br ${grad} p-4 text-white flex items-start justify-between gap-3`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                        {subj.category || 'Wajib'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                        {subj.jp || 'Mapel'}
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold leading-snug truncate">{subj.name}</h2>
                    <p className="text-xs text-white/90 truncate mt-0.5">{subj.teacher}</p>
                  </div>
                  <div className="hidden lg:flex w-10 h-10 rounded-xl bg-white/20 items-center justify-center font-black text-sm shrink-0">
                    {subj.code?.slice(0, 3) || 'MP'}
                  </div>
                  <StudentSubjectArt kind={subjectStyle.art} />
                </div>

                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>
                      {subj.totalMaterials} materi &middot; {subj.taskCount} tugas
                    </span>
                    <span className="text-indigo-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {pct}% selesai
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Aktivitas terakhir: {subj.lastActivity || 'Terjadwal semester aktif'}
                  </p>

                  <div className="mt-auto pt-1">
                    <Link
                      href={`/portal/siswa/pembelajaran/${encodeURIComponent(subj.subjectId || subj.id)}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                    >
                      <span>Buka Mata Pelajaran</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
