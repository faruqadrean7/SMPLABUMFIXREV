'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, School, ShieldCheck, Users } from 'lucide-react';
import { useTeacherClasses, useTeacherSchedules } from '@/lib/use-teacher-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';

export default function GuruKelasPage() {
  const { data: classes = [], isLoading, isError, refetch } = useTeacherClasses();
  const { data: schedules = [] } = useTeacherSchedules();

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingSpinner label="Memuat daftar kelas ampu..." />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-16">
        <ErrorState message="Gagal memuat daftar kelas guru." onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="portal-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <School className="w-6 h-6 text-blue-800" />
            <span>Kelas Saya</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Hanya menampilkan kelas yang ditugaskan kepada Anda (Perlindungan cakupan data / anti-IDOR).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900 self-start">
          <ShieldCheck className="w-4 h-4" />
          <span>{classes.length} Kelas Aktif</span>
        </span>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          title="Belum ada kelas yang ditugaskan"
          description="Penugasan kelas dan mata pelajaran diatur melalui Admin Akademik pada jadwal aktif."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((c) => {
            const classSubjects = Array.from(
              new Set(
                schedules
                  .filter((s) => s.classId === c.id && s.subjectName)
                  .map((s) => s.subjectName)
              )
            );

            return (
              <div key={c.id} className="portal-card portal-card-hover p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold guru-pill-blue">
                      Tingkat {c.gradeLevel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold guru-pill-mint">
                      Aktif KBM
                    </span>
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">Kelas {c.name}</h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Mapel:{' '}
                      <strong className="text-slate-900">
                        {classSubjects.length > 0 ? classSubjects.join(', ') : 'Wali Kelas / Pengampu'}
                      </strong>
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <Users className="w-4 h-4 text-blue-800" />
                      <span>Siswa Aktif</span>
                    </span>
                    <strong className="text-slate-900">{c.studentCount} siswa</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <Link
                    href={`/portal/guru/kelas/${c.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold transition-colors"
                  >
                    <span>Kelola Kelas (8 Tab)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/portal/guru/jurnal"
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    Jurnal
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
