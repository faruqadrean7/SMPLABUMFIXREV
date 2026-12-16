'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarCheck, CheckCircle2, FileSpreadsheet, MessageSquare, MonitorPlay } from 'lucide-react';
import { useTeacherClassWorkspace } from '@/features/portal/guru/teacher-lms-portal-api';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';

type ClassTabId =
  | 'ringkasan'
  | 'siswa'
  | 'materi'
  | 'tugas'
  | 'ujian'
  | 'penilaian'
  | 'diskusi'
  | 'analisis';

const TABS: Array<{ id: ClassTabId; label: string }> = [
  { id: 'ringkasan', label: '1. Ringkasan' },
  { id: 'siswa', label: '2. Daftar Siswa' },
  { id: 'materi', label: '3. Materi' },
  { id: 'tugas', label: '4. Tugas' },
  { id: 'ujian', label: '5. Ujian' },
  { id: 'penilaian', label: '6. Penilaian' },
  { id: 'diskusi', label: '7. Diskusi' },
  { id: 'analisis', label: '8. Analisis Kelas' },
];

export default function GuruKelasDetailPage() {
  const params = useParams();
  const classId = Array.isArray(params?.classId) ? params.classId[0] : (params?.classId as string);
  const { data: ws, isLoading, isError, refetch } = useTeacherClassWorkspace(classId);
  const [activeTab, setActiveTab] = useState<ClassTabId>('ringkasan');

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingSpinner label="Memuat ruang kelas guru (8 tab)..." />
      </div>
    );
  }

  if (isError || !ws) {
    return (
      <div className="py-16">
        <ErrorState
          message="Gagal memuat detail kelas atau Anda tidak memiliki akses ke kelas tersebut."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const lowRiskCount = ws.students.filter((s) => s.risk === 'Rendah').length;
  const needSupportCount = ws.students.length - lowRiskCount;

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/portal/guru/kelas"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Kelas</span>
        </Link>
      </div>

      <section className="guru-hero rounded-2xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
              {ws.grade_level}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
              {ws.academic_year} &middot; {ws.semester}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Kelas {ws.class_name} &middot; {ws.subjects.map((s) => s.name).join(', ') || 'Mapel Diampu'}
          </h1>
          <p className="text-xs text-blue-100 mt-0.5">
            {ws.summary.student_count} siswa terdaftar &middot; Akses terverifikasi penugasan guru
          </p>
        </div>

        <Link
          href="/portal/guru/jurnal"
          className="px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-blue-50 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <CalendarCheck className="w-4 h-4 text-blue-800" />
          <span>Isi Jurnal &amp; Presensi</span>
        </Link>
      </section>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-blue-900 text-white border-blue-900 shadow-2xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'ringkasan' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="portal-card p-5">
            <p className="text-xs font-bold text-slate-500 uppercase">Rata-rata Nilai Kelas</p>
            <p className="text-3xl font-black text-blue-900 mt-1 tabular-nums">
              {ws.summary.avg_score !== null ? ws.summary.avg_score : '-'}
            </p>
          </div>
          <div className="portal-card p-5">
            <p className="text-xs font-bold text-slate-500 uppercase">Tingkat Kehadiran</p>
            <p className="text-3xl font-black text-emerald-700 mt-1 tabular-nums">
              {ws.summary.attendance_rate !== null ? `${ws.summary.attendance_rate}%` : '-'}
            </p>
          </div>
          <div className="portal-card p-5">
            <p className="text-xs font-bold text-slate-500 uppercase">Ketuntasan Tugas</p>
            <p className="text-3xl font-black text-indigo-700 mt-1 tabular-nums">
              {ws.summary.assignment_completion_rate}%
            </p>
          </div>
        </div>
      )}

      {activeTab === 'siswa' && (
        <div className="portal-card p-4 overflow-x-auto">
          {ws.students.length === 0 ? (
            <EmptyState title="Belum ada siswa terdaftar" description="Siswa aktif kelas akan tampil di sini." />
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5">NIS</th>
                  <th className="px-3 py-2.5">Nama Siswa</th>
                  <th className="px-3 py-2.5">Program</th>
                  <th className="px-3 py-2.5">Kehadiran</th>
                  <th className="px-3 py-2.5">Rata-rata</th>
                  <th className="px-3 py-2.5">Risiko</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ws.students.map((st) => (
                  <tr key={st.id}>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{st.nis}</td>
                    <td className="px-3 py-2.5 font-bold text-slate-900">{st.name}</td>
                    <td className="px-3 py-2.5 uppercase text-[11px]">{st.program}</td>
                    <td className="px-3 py-2.5">{st.attendance_rate !== null ? `${st.attendance_rate}%` : '-'}</td>
                    <td className="px-3 py-2.5 font-bold">{st.avg_grade !== null ? st.avg_grade : '-'}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          st.risk === 'Tinggi'
                            ? 'guru-pill-rose'
                            : st.risk === 'Sedang'
                            ? 'guru-pill-amber'
                            : 'guru-pill-mint'
                        }`}
                      >
                        {st.risk}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'materi' && (
        <div className="portal-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Materi Kelas ({ws.materials.length})</h2>
            <Link href="/portal/guru/materi" className="text-xs font-bold text-blue-800 hover:underline">
              Kelola Materi &rarr;
            </Link>
          </div>
          {ws.materials.length === 0 ? (
            <EmptyState title="Belum ada materi di kelas ini" description="Tambahkan materi dari halaman Modul Ajar & Materi." />
          ) : (
            ws.materials.map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{m.title}</p>
                  <p className="text-slate-500">
                    {m.chapter_title || 'Umum'} &middot; {m.material_type}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold guru-pill-blue">{m.status}</span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'tugas' && (
        <div className="portal-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Tugas Kelas ({ws.assignments.length})</h2>
            <Link href="/portal/guru/tugas" className="text-xs font-bold text-blue-800 hover:underline">
              Semua Tugas &rarr;
            </Link>
          </div>
          {ws.assignments.length === 0 ? (
            <EmptyState title="Belum ada tugas di kelas ini" description="Buat tugas baru dari halaman Tugas & Penilaian." />
          ) : (
            ws.assignments.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{a.title}</p>
                  <p className="text-slate-500">
                    Maks {a.max_score} &middot; Terkumpul {a.submissions_count} &middot; Dinilai {a.graded_count}
                  </p>
                </div>
                <Link
                  href={`/portal/guru/tugas/${a.id}/penilaian`}
                  className="px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold"
                >
                  Nilai Tugas
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'ujian' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-1.5">
            <MonitorPlay className="w-4 h-4 text-violet-700" />
            <span>Ujian &amp; CBT Terkait ({ws.exams.length})</span>
          </h2>
          {ws.exams.map((ex) => (
            <div key={ex.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-xs">
              <span className="font-bold">{ex.title}</span>
              <span className="px-2 py-0.5 rounded-full guru-pill-violet font-bold">{ex.status}</span>
            </div>
          ))}
          <Link href="/portal/guru/ujian" className="inline-flex px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-bold">
            Buka Bank Soal &amp; Monitor CBT &rarr;
          </Link>
        </div>
      )}

      {activeTab === 'penilaian' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Buku Nilai Ledger Kelas {ws.class_name}</span>
          </h2>
          <p className="text-xs text-slate-600">
            Kelola matriks nilai komponen UH, UTS, UAS, tugas, dan penguncian ledger resmi pada halaman Buku Nilai.
          </p>
          <Link href="/portal/guru/nilai" className="inline-flex px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-bold">
            Buka Buku Nilai Ledger &rarr;
          </Link>
        </div>
      )}

      {activeTab === 'diskusi' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-blue-800" />
            <span>Diskusi Kelas ({ws.discussions.length})</span>
          </h2>
          {ws.discussions.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-slate-900">{d.title}</p>
                <p className="text-slate-500">{d.author} &middot; {d.replies_count} balasan</p>
              </div>
              {d.is_locked && <span className="px-2 py-0.5 rounded-full guru-pill-amber font-bold">Dikunci</span>}
            </div>
          ))}
          <Link href="/portal/guru/komunikasi" className="inline-flex px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-bold">
            Kelola Forum &amp; Jawaban Resmi Guru &rarr;
          </Link>
        </div>
      )}

      {activeTab === 'analisis' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>Analisis Perkembangan Kelas {ws.class_name}</span>
          </h2>
          <p className="text-xs text-slate-600">
            Siswa stabil (risiko rendah): <strong>{lowRiskCount}</strong> &middot; Perlu pendampingan/rujukan BK:{' '}
            <strong className={needSupportCount > 0 ? 'text-rose-700' : 'text-slate-900'}>{needSupportCount}</strong>
          </p>
          <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${Math.min(100, ws.summary.assignment_completion_rate)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Ketuntasan tugas kelas saat ini: {ws.summary.assignment_completion_rate}%. Data bersumber real-time dari pengumpulan LMS &amp; presensi.
          </p>
        </div>
      )}
    </div>
  );
}
