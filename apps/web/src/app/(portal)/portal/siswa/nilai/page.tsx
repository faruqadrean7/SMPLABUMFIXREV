'use client';

import React, { useState } from 'react';
import { GraduationCap, Star, Trophy, BookOpen, FileCheck2, Globe, FileText, Target } from 'lucide-react';
import { useStudentGrades, useStudentDashboard } from '@/lib/use-student-data';
import { StudentLoading, StudentEmpty, StudentError } from '@/features/portal/mascot/student-states';
import { StudentPageHeader, StatTile, SectionCard } from '@/features/portal/mascot/student-ui';
import { StudentReportPortalSection } from '@/components/shared/student-report-portal-section';

export default function SiswaNilaiPage() {
  const [activeTab, setActiveTab] = useState<'nilai' | 'progress' | 'semester'>('nilai');
  const { data: grades = [], isLoading, isError, refetch } = useStudentGrades();
  const { data: dashboard } = useStudentDashboard();
  const programType = dashboard?.programType ?? 'reguler';
  const profile = (dashboard?.programProfile ?? {}) as any;

  const graded = grades.filter((g) => typeof g.finalScore === 'number');
  const avg = graded.length ? Math.round(graded.reduce((a, g) => a + (g.finalScore || 0), 0) / graded.length) : null;
  const tuntas = graded.filter((g) => g.isPassed).length;

  const icpSpecialSubjects = Array.isArray(profile?.special_subjects) ? profile.special_subjects : [];
  const monthlyReports = Array.isArray(profile?.monthly_reports) ? profile.monthly_reports : [];
  const semesterReports = Array.isArray(profile?.semester_reports) ? profile.semester_reports : [];
  const specialReports = Array.isArray(profile?.special_reports) ? profile.special_reports : [];

  if (isLoading) return <StudentLoading label="Memuat nilai kamu..." />;
  if (isError) return <StudentError message="Gagal memuat nilai. Coba lagi ya." onRetry={() => refetch()} />;

  return (
    <div className="flex flex-col gap-3.5 text-slate-900">
      <StudentPageHeader
        title="Nilai Kamu"
        subtitle="Pantau capaian belajar, E-Progress Report, dan E-Rapor Semester"
        icon={GraduationCap}
        expression="study"
      />

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
        <strong>Privasi &amp; Integritas Nilai:</strong> Kamu hanya melihat datamu sendiri tanpa peringkat publik antarsiswa. Nilai resmi rapor tetap dikelola dan divalidasi oleh Modul Akademik.
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'nilai' as const, label: 'Nilai Mapel' },
          { key: 'progress' as const, label: 'E-Progress Report' },
          { key: 'semester' as const, label: 'E-Rapor Semester' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'nilai' && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile icon={Star} label="Rata-rata nilai" value={avg !== null ? avg : '-'} tone="sky" />
            <StatTile icon={Trophy} label="Mapel tuntas" value={`${tuntas}/${graded.length}`} tone="mint" />
            <StatTile icon={BookOpen} label="Total mapel" value={grades.length} tone="grape" />
          </div>

          {programType === 'icp' && (
            <SectionCard title="Mapel Khusus ICP (English, Mathematics, Science)">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(icpSpecialSubjects.length > 0
                  ? icpSpecialSubjects
                  : ['English', 'Mathematics', 'Science'].map((subject) => ({ subject }))
                ).map((item: any) => (
                  <div key={item.subject} className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-blue-950 uppercase">{item.subject}</span>
                      <Globe className="w-3.5 h-3.5 text-blue-700" />
                    </div>
                    <p className="mt-1.5 text-base font-black text-slate-900">
                      Band {item.checkpoint_score ?? '-'} <span className="text-[11px] font-normal text-slate-500">/ {item.target_score ?? 6.0}</span>
                    </p>
                    {typeof item.academic_score === 'number' && (
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Nilai Akademik: <strong>{item.academic_score}</strong> ({item.letter_grade ?? '-'})
                      </p>
                    )}
                    <p className="text-[11px] text-blue-800 font-semibold mt-1">{item.status ?? 'Kurikulum ICP'}</p>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {programType === 'tahfidz' && (
            <SectionCard title="Rapor Bulanan & Rapor Akhir Semester Tahfidz">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between font-bold text-emerald-950">
                    <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Rapor Bulanan</span>
                    <span>{monthlyReports.length} Periode</span>
                  </div>
                  {monthlyReports.length === 0 ? (
                    <p className="text-slate-500">Belum ada rapor bulanan Tahfidz.</p>
                  ) : (
                    monthlyReports.slice().reverse().map((r: any, idx: number) => (
                      <div key={r.id ?? idx} className="p-2.5 rounded-lg bg-white border border-emerald-100">
                        <div className="flex items-center justify-between font-bold">
                          <span>{r.period}</span>
                          {r.grade && <span className="text-emerald-800">Predikat {r.grade}</span>}
                        </div>
                        <p className="text-slate-600 mt-0.5">{r.surah_range || '-'} · Tajwid {r.tajwid_score ?? '-'} · Kelancaran {r.fluency_score ?? '-'}</p>
                        {r.summary && <p className="text-slate-500 mt-1">{r.summary}</p>}
                      </div>
                    ))
                  )}
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Rapor Akhir Semester</span>
                    <span>{semesterReports.length} Semester</span>
                  </div>
                  {semesterReports.length === 0 ? (
                    <p className="text-slate-500">Belum ada rapor akhir semester Tahfidz.</p>
                  ) : (
                    semesterReports.slice().reverse().map((r: any, idx: number) => (
                      <div key={r.id ?? idx} className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="flex items-center justify-between font-bold">
                          <span>{r.period}</span>
                          {(r.grade || typeof r.score === 'number') && (
                            <span className="text-emerald-800">{r.score ?? ''}{r.grade ? ` (${r.grade})` : ''}</span>
                          )}
                        </div>
                        <p className="text-slate-600 mt-0.5">{r.surah_range || '-'}</p>
                        {r.summary && <p className="text-slate-500 mt-1">{r.summary}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </SectionCard>
          )}

          {programType === 'inklusi' && (
            <SectionCard title="Rapor Khusus Inklusi (PPI)">
              <div className="space-y-2.5 text-xs">
                <p className="text-slate-600 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                  Siswa program Inklusi mengikuti mata pelajaran kelas reguler dan menerima penilaian perkembangan khusus pada Rapor Khusus Inklusi.
                </p>
                {specialReports.length === 0 ? (
                  <p className="text-slate-500 p-3 rounded-lg bg-purple-50/40 border border-dashed border-purple-200">
                    Belum ada Rapor Khusus Inklusi yang diterbitkan GPK.
                  </p>
                ) : (
                  specialReports.slice().reverse().map((r: any, idx: number) => (
                    <div key={r.id ?? idx} className="p-3 rounded-xl bg-purple-50/50 border border-purple-200 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-purple-950">
                        <span>{r.title || r.period}</span>
                        <span>{r.period}</span>
                      </div>
                      {r.summary && <p className="text-slate-700">{r.summary}</p>}
                      {Array.isArray(r.domains) && r.domains.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          {r.domains.map((d: any, dIdx: number) => (
                            <div key={dIdx} className="p-2 rounded bg-white border border-purple-100">
                              <p className="font-bold text-purple-950">{d.domain}</p>
                              {d.level && <p className="text-purple-700 font-semibold">{d.level}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </SectionCard>
          )}

          <SectionCard title="Rincian nilai per mata pelajaran">
            {graded.length === 0 ? (
              <StudentEmpty title="Nilai belum tersedia" hint="Guru belum menginput nilai untuk periode berjalan." />
            ) : (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                        <th className="py-2 pr-3 font-bold">Mata Pelajaran</th>
                        <th className="py-2 px-2 font-bold text-center">Nilai Akhir</th>
                        <th className="py-2 px-2 font-bold text-center">Predikat</th>
                        <th className="py-2 pl-2 font-bold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {graded.map((g) => (
                        <tr key={g.subjectId} className="border-b border-slate-100">
                          <td className="py-2 pr-3">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold">{g.subjectName}</p>
                              {g.isSpecialProgramSubject && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-extrabold">
                                  Mapel Khusus {g.programTag || 'ICP'}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {g.subjectCode} &middot; {g.teacherName}
                            </p>
                          </td>
                          <td className="py-2 px-2 text-center font-bold">{g.finalScore}</td>
                          <td className="py-2 px-2 text-center">{g.letterGrade}</td>
                          <td className="py-2 pl-2 text-center">
                            <span
                              className={
                                'px-2 py-0.5 rounded-md text-[11px] font-bold ' +
                                (g.isPassed ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white')
                              }
                            >
                              {g.isPassed ? 'Tuntas' : 'Perlu Pendampingan'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {graded.some((g) => g.componentDetails?.length || g.recommendation) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    {graded
                      .filter((g) => g.componentDetails?.length || g.recommendation)
                      .map((g) => (
                        <div key={`detail-${g.subjectId}`} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-extrabold text-slate-900">{g.subjectName}</p>
                              <p className="text-[11px] text-slate-500">{g.teacherName}</p>
                            </div>
                            <span className="text-base font-black text-indigo-700">{g.finalScore}</span>
                          </div>
                          {g.componentDetails && g.componentDetails.length > 0 && (
                            <div className="space-y-1">
                              {g.componentDetails.map((c) => (
                                <div key={c.name} className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-2.5 py-1.5">
                                  <span>
                                    <strong>{c.name}</strong> ({c.weight})
                                  </span>
                                  <span className="font-bold text-slate-800">{c.score ?? '—'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          {g.recommendation && (
                            <div className="rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-2 text-sky-900">
                              <strong>Rekomendasi Belajar:</strong> {g.recommendation}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </SectionCard>
        </>
      )}

      {activeTab === 'progress' && (
        <SectionCard title="E-Progress Report Bulanan Resmi">
          <StudentReportPortalSection mode="progress" />
        </SectionCard>
      )}

      {activeTab === 'semester' && (
        <SectionCard title="E-Rapor Semester Resmi">
          <StudentReportPortalSection mode="semester" />
        </SectionCard>
      )}
    </div>
  );
}
