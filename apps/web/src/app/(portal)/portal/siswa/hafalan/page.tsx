'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, UserCheck, ArrowLeft } from 'lucide-react';
import { useStudentDashboard, useStudentTahfidz } from '@/lib/use-student-data';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { StudentError } from '@/features/portal/mascot/student-states';
import { TahfidzRecordsView } from '@/components/shared/tahfidz-records-view';
import {
  ProgramMaterialsCard,
  ProgramTargetsCard,
  ProgramTasksCard,
} from '@/features/portal/student-programs';

export default function StudentHafalanPage() {
  const { data: studentDash, isLoading, isError, refetch } = useStudentDashboard();
  const tahfidzQuery = useStudentTahfidz(true);

  if (isLoading) {
    return (
      <div className="py-20">
        <LoadingSpinner label="Memuat data hafalan..." size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-12">
        <StudentError message="Terjadi kendala saat mengambil data capaian hafalan dari server. Silakan coba kembali." onRetry={() => refetch()} />
      </div>
    );
  }

  const profile = studentDash?.programProfile as any;
  const currentJuz = typeof profile?.current_juz === 'number' ? profile.current_juz : 0;
  const targetJuz = typeof profile?.target_juz === 'number' ? profile.target_juz : 0;
  const lastSurah = profile?.current_surah ?? '-';
  const lastGrade = profile?.last_tasmi_grade ?? '-';
  const evaluator = profile?.tasmi_evaluator ?? '-';
  const percentage = targetJuz > 0 ? Math.min(100, Math.round((currentJuz / targetJuz) * 100)) : 0;
  const monthlyReports = Array.isArray(profile?.monthly_reports) ? profile.monthly_reports : [];
  const semesterReports = Array.isArray(profile?.semester_reports) ? profile.semester_reports : [];

  return (
    <div className="flex flex-col gap-4 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">Hafalan &amp; Tasmi&apos; Al-Qur&apos;an</h1>
            <p className="text-xs text-slate-500">Program Khusus Tahfidz SMP Laboratorium UM</p>
          </div>
        </div>
        <Link
          href="/portal/siswa/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 self-start sm:self-auto cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Beranda
        </Link>
      </div>

      {/* Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">Capaian Target</span>
            <div className="mt-2 text-2xl font-extrabold text-emerald-950">
              {targetJuz > 0 ? `${currentJuz} dari ${targetJuz} Juz` : `${currentJuz} Juz (Target belum diisi)`}
            </div>
          </div>
          <div className="mt-3">
            <div className="w-full bg-emerald-200 rounded-full h-2.5">
              <div className="bg-emerald-700 h-2.5 rounded-full" style={{ width: `${percentage}%` }} />
            </div>
            <p className="text-[11px] text-emerald-800 font-medium mt-1 text-right">{percentage}% Tercapai</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Setoran Terakhir</span>
          <div className="mt-2 text-lg font-bold text-slate-900">{lastSurah}</div>
          <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Predikat: {lastGrade}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Penguji / Ustadz</span>
          <div className="mt-2 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="text-sm font-bold text-slate-900">{evaluator}</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Halaqah harian: 06:45 - 07:15 WIB</p>
        </div>
      </div>

      {/* Rapor Bulanan & Rapor Akhir Semester Tahfidz */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-white border border-emerald-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-emerald-950">Rapor Bulanan Tahfidz</h2>
              <p className="text-[11px] text-slate-500">Rekap capaian hafalan, tajwid, dan kelancaran per bulan</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
              {monthlyReports.length} Periode
            </span>
          </div>
          {monthlyReports.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 border border-dashed border-slate-200 rounded-lg text-center">
              Belum ada rapor bulanan yang diterbitkan pembina tahfidz.
            </p>
          ) : (
            <div className="space-y-2.5">
              {monthlyReports.slice().reverse().map((r: any, idx: number) => (
                <div key={r.id ?? idx} className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-100 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{r.title || r.period}</span>
                    {r.grade && (
                      <span className="px-2 py-0.5 rounded bg-emerald-800 text-white text-[10px] font-bold">
                        Predikat {r.grade}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700">
                    Periode: <strong>{r.period}</strong> · Surah: {r.surah_range || '-'}
                    {typeof r.juz_achieved === 'number' ? ` · ${r.juz_achieved} Juz` : ''}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Tajwid: {r.tajwid_score ?? '-'} · Kelancaran: {r.fluency_score ?? '-'} · Penguji: {r.evaluator || '-'}
                  </p>
                  {r.summary && <p className="text-[11px] text-slate-600 pt-1">{r.summary}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Rapor Akhir Semester Tahfidz</h2>
              <p className="text-[11px] text-slate-500">Evaluasi akhir semester capaian juz dan mutqin</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
              {semesterReports.length} Semester
            </span>
          </div>
          {semesterReports.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 border border-dashed border-slate-200 rounded-lg text-center">
              Belum ada rapor akhir semester yang diterbitkan pembina tahfidz.
            </p>
          ) : (
            <div className="space-y-2.5">
              {semesterReports.slice().reverse().map((r: any, idx: number) => (
                <div key={r.id ?? idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{r.title || r.period}</span>
                    {(r.grade || typeof r.score === 'number') && (
                      <span className="px-2 py-0.5 rounded bg-emerald-800 text-white text-[10px] font-bold">
                        {typeof r.score === 'number' ? `Nilai ${r.score}` : ''}{r.grade ? ` (${r.grade})` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700">
                    Periode: <strong>{r.period}</strong> · Surah: {r.surah_range || '-'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Tajwid: {r.tajwid_score ?? '-'} · Kelancaran: {r.fluency_score ?? '-'} · Penguji: {r.evaluator || '-'}
                  </p>
                  {r.summary && <p className="text-[11px] text-slate-600 pt-1">{r.summary}</p>}
                  {r.recommendation && (
                    <p className="text-[11px] text-emerald-800 font-medium">Rekomendasi: {r.recommendation}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Nilai Per Surah & Catatan Progres Hafalan */}
      <TahfidzRecordsView
        data={tahfidzQuery?.data}
        isLoading={Boolean(tahfidzQuery?.isLoading)}
        isError={Boolean(tahfidzQuery?.isError)}
        onRetry={() => tahfidzQuery?.refetch?.()}
        showSummaryBanner
      />

      {/* Program Tasks Section */}
      <ProgramTasksCard
        programType="tahfidz"
        title="Tugas Setoran Rekaman & Video Tasmi'"
        subtitle="Kumpulkan rekaman audio/video hafalan mandiri untuk dinilai oleh Ustadz pembina halaqah"
      />

      {/* Grid: Materials and Targets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ProgramMaterialsCard
          programType="tahfidz"
          title="Materi Tajwid & Audio Murottal"
          subtitle="Modul kaidah tajwid, makharijul huruf, dan file audio rekaman qari"
        />

        <ProgramTargetsCard
          programType="tahfidz"
          title="Target Capaian Hafalan"
          subtitle="Daftar target juz, surat, dan kriteria kelulusan tasmi' semester ini"
        />
      </div>
    </div>
  );
}
