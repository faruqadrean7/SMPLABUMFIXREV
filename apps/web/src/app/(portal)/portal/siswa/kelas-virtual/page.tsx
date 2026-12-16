'use client';

import React from 'react';
import { ExternalLink, FileText, PlayCircle, Video } from 'lucide-react';
import { useStudentVirtualClasses } from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';

function isSafeHttpsUrl(url?: string | null): url is string {
  return Boolean(url && url.startsWith('https://'));
}

export default function StudentKelasVirtualPage() {
  const { data: sessions = [], isLoading, isError, refetch } = useStudentVirtualClasses();

  if (isLoading) return <StudentLoading label="Memuat jadwal kelas virtual..." />;
  if (isError) {
    return (
      <StudentError
        message="Gagal memuat daftar kelas virtual. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Video className="w-6 h-6 text-indigo-600" />
          <span>Kelas Virtual</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Tautan pertemuan daring (Google Meet/Zoom eksternal terverifikasi) &amp; rekaman pembelajaran.
        </p>
      </div>

      {sessions.length === 0 ? (
        <StudentEmpty
          title="Belum ada jadwal kelas virtual"
          hint="Tautan pertemuan daring dan rekaman materi dari guru akan tampil di sini."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sessions.map((vc) => (
            <div key={vc.id} className="portal-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">
                  {vc.subject}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isSafeHttpsUrl(vc.meetingUrl) ? 'siswa-pill-graded' : 'siswa-pill-todo'}`}>
                  {vc.status}
                </span>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-slate-900">{vc.topic}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {vc.teacher} &middot; {vc.schedule}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {isSafeHttpsUrl(vc.meetingUrl) && (
                  <a
                    href={vc.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Gabung Pertemuan</span>
                  </a>
                )}
                {vc.recordingAvailable && isSafeHttpsUrl(vc.recordingUrl) && (
                  <a
                    href={vc.recordingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Putar Rekaman</span>
                  </a>
                )}
                {isSafeHttpsUrl(vc.materialUrl) && (
                  <a
                    href={vc.materialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{vc.materialName || 'Materi Pertemuan'}</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
