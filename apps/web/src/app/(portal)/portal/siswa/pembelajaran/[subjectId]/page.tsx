'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Lock,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CourseMaterialItem,
  useStudentCourseDetail,
  useToggleMaterialComplete,
} from '@/features/student-portal/student-portal-api';
import { academicApi } from '@/features/academic/academic-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

type SubjectTabId = 'beranda' | 'materi' | 'tugas' | 'kuis' | 'ujian' | 'diskusi' | 'nilai';

const TABS: Array<{ id: SubjectTabId; label: string }> = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'materi', label: 'Materi' },
  { id: 'tugas', label: 'Tugas' },
  { id: 'kuis', label: 'Kuis' },
  { id: 'ujian', label: 'Ujian' },
  { id: 'diskusi', label: 'Diskusi' },
  { id: 'nilai', label: 'Nilai' },
];

export default function StudentPembelajaranDetailPage() {
  const params = useParams();
  const subjectId = Array.isArray(params?.subjectId) ? params.subjectId[0] : (params?.subjectId as string);
  const { data: course, isLoading, isError, refetch } = useStudentCourseDetail(subjectId);
  const toggleComplete = useToggleMaterialComplete();

  const [activeTab, setActiveTab] = useState<SubjectTabId>('beranda');
  const [previewItem, setPreviewItem] = useState<{ chapterTitle: string; item: CourseMaterialItem } | null>(null);
  const [simStep, setSimStep] = useState(7);

  if (isLoading) return <StudentLoading label="Memuat ruang belajar mata pelajaran..." />;
  if (isError || !course) {
    return (
      <StudentError
        message="Gagal memuat detail mata pelajaran. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const handleToggleComplete = async (item: CourseMaterialItem) => {
    try {
      const res = await toggleComplete.mutateAsync(item.id);
      if (res?.completed) {
        toast.success(`"${item.title}" ditandai selesai!`, 'Progres Materi');
      } else {
        toast.info(`Status selesai "${item.title}" dibatalkan.`, 'Progres Materi');
      }
    } catch {
      toast.error('Gagal memperbarui progres materi.', 'Kesalahan');
    }
  };

  const handleDownload = async (item: CourseMaterialItem) => {
    if (item.fileUrl) {
      window.open(item.fileUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.externalUrl && item.externalUrl.startsWith('https://')) {
      window.open(item.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!item.fileId) {
      toast.info('Materi ini belum memiliki berkas unduhan.', 'Info Materi');
      return;
    }
    try {
      const res = await academicApi.getFileUrl(item.fileId);
      if (res?.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer');
      } else {
        toast.error('Tautan unduhan belum tersedia.', 'Gagal Mengunduh');
      }
    } catch {
      toast.error('Gagal mengambil tautan unduhan materi.', 'Gagal Mengunduh');
    }
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div>
        <Link
          href="/portal/siswa/pembelajaran"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Daftar Mapel</span>
        </Link>
      </div>

      {/* Hero Header Mata Pelajaran */}
      <section className="siswa-hero rounded-[1.25rem] p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">{course.code || 'MAPEL'}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">{course.jp || 'Reguler'}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">Kelas {course.className}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{course.name}</h1>
          <p className="text-xs sm:text-sm text-blue-50">
            Pengampu: {course.teacher} &middot; {course.semester}
          </p>
        </div>

        <div className="rounded-2xl bg-white/15 backdrop-blur-xs px-5 py-3 text-center shrink-0 border border-white/20">
          <div className="text-2xl font-black">{course.progressPercent}%</div>
          <div className="text-[11px] font-semibold text-blue-50">Progres Materi</div>
        </div>
      </section>

      {/* 7 Tab Mata Pelajaran */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Konten Tab */}
      {activeTab === 'beranda' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="portal-card p-5 space-y-3">
            <h2 className="text-base font-extrabold">Deskripsi Mata Pelajaran</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {course.description || 'Pembelajaran terstruktur sesuai Kurikulum Merdeka dan perangkat ajar guru pengampu.'}
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
              <div><strong>Guru Pengampu:</strong> {course.teacher}</div>
              <div><strong>Kelas & Semester:</strong> {course.className} &middot; {course.semester}</div>
              <div><strong>Beban Belajar:</strong> {course.jp} ({course.category})</div>
            </div>
          </div>

          <div className="portal-card p-5 space-y-3">
            <h2 className="text-base font-extrabold">Progres Belajar Saya</h2>
            <p className="text-xs text-slate-500">
              {course.completedMaterials} dari {course.totalMaterials} materi telah ditandai selesai ({course.progressPercent}%)
            </p>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${course.progressPercent}%` }}
              />
            </div>
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900">
              Materi dibuka bertahap sesuai tanggal publikasi dan urutan pembelajaran dari guru.
            </div>
          </div>
        </div>
      )}

      {activeTab === 'materi' && (
        <div className="space-y-4">
          {course.chapters.length === 0 ? (
            <StudentEmpty
              title="Belum ada materi di mapel ini"
              hint="Guru pengampu belum mengunggah bab materi untuk mata pelajaran ini."
            />
          ) : (
            course.chapters.map((ch) => (
              <div key={ch.id} className="portal-card p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold">{ch.title}</h2>
                    <p className="text-xs text-slate-500">{ch.publishNote}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold siswa-pill-submitted">
                    {ch.items.length} materi
                  </span>
                </div>

                <div className="space-y-2.5">
                  {ch.items.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.locked ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                              item.locked
                                ? 'siswa-pill-todo'
                                : item.completed
                                ? 'siswa-pill-graded'
                                : 'siswa-pill-doing'
                            }`}
                          >
                            {item.locked ? (
                              <>
                                <Lock className="w-3 h-3" /> Terkunci
                              </>
                            ) : item.completed ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> Selesai
                              </>
                            ) : (
                              <>
                                <BookOpen className="w-3 h-3" /> Tersedia
                              </>
                            )}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">{item.meta || item.type}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600">
                          {item.locked ? item.unlockDate || 'Belum dipublikasikan' : item.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.locked ? (
                          <button
                            type="button"
                            disabled
                            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 text-xs font-bold cursor-not-allowed"
                          >
                            Tunggu Jadwal
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setPreviewItem({ chapterTitle: ch.title, item })}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Buka Materi
                            </button>
                            {item.downloadable && (
                              <button
                                type="button"
                                onClick={() => handleDownload(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={toggleComplete.isPending}
                              onClick={() => handleToggleComplete(item)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                item.completed
                                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              }`}
                            >
                              {item.completed ? 'Batal Selesai' : 'Tandai Selesai'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'tugas' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-base font-extrabold">Daftar Tugas {course.name}</h2>
          {course.tasks.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada tugas pada mata pelajaran ini.</p>
          ) : (
            <div className="space-y-2.5">
              {course.tasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">{t.status}</span>
                    <p className="text-sm font-bold mt-1">{t.title}</p>
                    <p className="text-xs text-slate-500">Tenggat: {t.dueDate} {t.dueTime}</p>
                  </div>
                  <Link
                    href={`/portal/siswa/tugas?task=${encodeURIComponent(t.id)}`}
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Buka di Tugas Saya
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(activeTab === 'kuis' || activeTab === 'ujian') && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-base font-extrabold">
            {activeTab === 'kuis' ? 'Kuis Latihan' : 'Ujian & Evaluasi'} {course.name}
          </h2>
          {course.exams.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada jadwal {activeTab} untuk mata pelajaran ini.</p>
          ) : (
            <div className="space-y-2.5">
              {course.exams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-purple">{ex.examType}</span>
                    <p className="text-sm font-bold mt-1">{ex.title}</p>
                    <p className="text-xs text-slate-500">
                      {ex.totalQuestions} soal &middot; {ex.durationMinutes} menit &middot; {ex.window}
                    </p>
                  </div>
                  <Link
                    href="/portal/siswa/cbt"
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Buka di Ujian CBT
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'diskusi' && (
        <div className="portal-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-extrabold">Forum Diskusi {course.name}</h2>
            <Link
              href="/portal/siswa/diskusi"
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              Buka Forum Lengkap
            </Link>
          </div>
          {course.discussions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada topik diskusi pada mata pelajaran ini.</p>
          ) : (
            <div className="space-y-2.5">
              {course.discussions.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="text-sm font-bold">{d.title}</p>
                  <p className="text-xs text-slate-600">{d.body}</p>
                  <p className="text-[11px] text-slate-500">{d.repliesCount} balasan &middot; {d.time}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'nilai' && (
        <div className="portal-card p-5 space-y-3">
          <h2 className="text-base font-extrabold">Hasil Evaluasi {course.name}</h2>
          {!course.gradeSummary ? (
            <p className="text-xs text-slate-500">Belum ada nilai yang dipublikasikan oleh guru.</p>
          ) : (
            <>
              <p className="text-xs text-slate-600">
                Nilai Akhir Terpublikasi: <strong>{course.gradeSummary.finalScore ?? '—'}</strong>
                {course.gradeSummary.letterGrade ? ` (${course.gradeSummary.letterGrade})` : ''}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <th className="py-2 pr-3 font-bold">Komponen</th>
                      <th className="py-2 pr-3 font-bold">Jenis</th>
                      <th className="py-2 pr-3 font-bold">Bobot</th>
                      <th className="py-2 pr-3 font-bold">Nilai</th>
                      <th className="py-2 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {course.gradeSummary.components.map((c) => (
                      <tr key={c.name}>
                        <td className="py-2.5 pr-3 font-bold">{c.name}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{c.kind}</td>
                        <td className="py-2.5 pr-3">{c.weight}</td>
                        <td className="py-2.5 pr-3 font-bold">{c.score ?? '—'}</td>
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.score !== null ? 'siswa-pill-graded' : 'siswa-pill-doing'}`}>
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Modal Pratinjau Materi */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${previewItem.item.title}`}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold text-slate-500">
                  {previewItem.chapterTitle} &middot; {previewItem.item.meta}
                </p>
                <h3 className="text-base font-extrabold text-slate-900 mt-0.5">{previewItem.item.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup pratinjau"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {previewItem.item.type === 'Interaktif' ? (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 space-y-3">
                <div className="flex items-center gap-1.5 font-extrabold text-sm text-indigo-900">
                  <Sparkles className="w-4 h-4" /> Simulasi Interaktif: Garis Bilangan Bulat
                </div>
                <p className="text-xs text-slate-700">
                  Geser slider untuk mengeksplorasi penjumlahan <strong>-3 + langkah</strong>:
                </p>
                <input
                  type="range"
                  min={-5}
                  max={10}
                  value={simStep}
                  onChange={(e) => setSimStep(Number(e.target.value))}
                  className="w-full"
                />
                <div className="text-sm font-extrabold text-indigo-700">
                  -3 + ({simStep}) = {-3 + simStep}
                </div>
              </div>
            ) : previewItem.item.type === 'Video' ? (
              <div className="rounded-xl bg-slate-900 text-white p-6 text-center space-y-2">
                <PlayCircle className="w-10 h-10 mx-auto text-sky-400" />
                <p className="font-extrabold text-sm">Pemutar Video Pembelajaran</p>
                <p className="text-xs text-slate-300">{previewItem.item.summary}</p>
                {previewItem.item.externalUrl && previewItem.item.externalUrl.startsWith('https://') && (
                  <a
                    href={previewItem.item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-xs font-bold text-white mt-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Buka Video Eksternal
                  </a>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-sm text-slate-800">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Pratinjau {previewItem.item.type}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {previewItem.item.summary || 'Materi pembelajaran siap dibaca dan diunduh.'}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              {previewItem.item.downloadable && (
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem.item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh Materi
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (!previewItem.item.completed) {
                    await handleToggleComplete(previewItem.item);
                  }
                  setPreviewItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                {previewItem.item.completed ? 'Tutup' : 'Tandai Selesai & Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
