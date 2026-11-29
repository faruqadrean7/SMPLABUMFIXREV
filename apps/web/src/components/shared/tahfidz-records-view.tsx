'use client';

import React from 'react';
import { BookOpen, AlertCircle, RefreshCw, Award, MessageSquareText } from 'lucide-react';
import type { TahfidzOverviewData } from '@/lib/use-student-data';
import { cn } from '@/lib/utils';

interface TahfidzRecordsViewProps {
  data?: TahfidzOverviewData | null;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  showSummaryBanner?: boolean;
}

const ASSESSMENT_LABELS: Record<string, string> = {
  setoran: 'Setoran Baru',
  murajaah: 'Murajaah',
  tasmi: "Tasmi'",
};

export function resolveTahfidzPredicateBadge(score: number): string {
  if (score >= 90) return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  if (score >= 80) return 'bg-blue-100 text-blue-900 border-blue-300';
  if (score >= 75) return 'bg-amber-100 text-amber-900 border-amber-300';
  return 'bg-rose-100 text-rose-900 border-rose-300';
}

export function TahfidzRecordsView({
  data,
  isLoading,
  isError,
  onRetry,
  showSummaryBanner = true,
}: TahfidzRecordsViewProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
        <div className="h-14 bg-slate-100 rounded animate-pulse" />
        <div className="h-14 bg-slate-100 rounded animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center space-y-2">
        <AlertCircle className="w-6 h-6 text-rose-600 mx-auto" />
        <p className="text-xs font-bold text-rose-800">Gagal memuat nilai Tahfidz per surah</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-rose-700 bg-white border border-rose-200 hover:bg-rose-100 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Coba Lagi
          </button>
        )}
      </div>
    );
  }

  const records = data?.records ?? [];
  const profile = data?.profile ?? {};
  const stats = data?.stats;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Penilaian Hafalan Per Surah &amp; Progres Tahfidz
            </h3>
            <p className="text-[11px] text-slate-500">
              Skala Resmi: Mumtaz (&ge; 90) &bull; Jayyid Jiddan (80&ndash;89) &bull; Jayyid (75&ndash;79) &bull; Perlu Pendampingan (&lt; 75)
            </p>
          </div>
        </div>

        {stats && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-900 inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-emerald-700" />
              {stats.distinct_surahs} Surah Dinilai
              {stats.average_score !== null ? ` • Rerata ${stats.average_score}` : ''}
            </span>
          </div>
        )}
      </div>

      {showSummaryBanner && (profile.progress_summary || stats) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-3">
            <p className="text-[11px] font-bold text-emerald-800 uppercase">Capaian Juz</p>
            <p className="text-base font-extrabold text-emerald-950 mt-0.5">
              {stats?.current_juz ?? 0} / {stats?.target_juz ?? 0} Juz
            </p>
            {profile.last_tasmi_grade && (
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Tasmi&apos; Terakhir: <strong>{profile.last_tasmi_grade}</strong>
              </p>
            )}
          </div>

          <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 p-3 flex items-start gap-2">
            <MessageSquareText className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold text-slate-600 uppercase">
                Catatan Progres Hafalan Pembina
              </p>
              <p className="text-xs text-slate-800 mt-0.5 leading-relaxed">
                {profile.progress_summary ||
                  'Belum ada catatan ringkasan semester dari pembina Tahfidz.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {records.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
          <p className="text-xs font-bold text-slate-700">Belum Ada Penilaian Hafalan Per Surah</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Daftar nilai per surah dan catatan pembina akan muncul di sini setelah ustadz/ustadzah menginput hasil setoran atau tasmi&apos;.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-bold">Surah &amp; Juz</th>
                <th className="py-2 px-2 font-bold">Jenis</th>
                <th className="py-2 px-2 font-bold text-center">Nilai</th>
                <th className="py-2 px-2 font-bold text-center">Predikat</th>
                <th className="py-2 px-2 font-bold">Catatan Progres Hafalan</th>
                <th className="py-2 pl-2 font-bold">Tanggal &amp; Penguji</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-slate-900">
                      {rec.surah_name}
                      {rec.ayah_range ? (
                        <span className="font-normal text-slate-500"> ({rec.ayah_range})</span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-slate-500">Juz {rec.juz_number}</p>
                  </td>
                  <td className="py-2.5 px-2 text-slate-700">
                    {ASSESSMENT_LABELS[rec.assessment_type] || rec.assessment_type}
                  </td>
                  <td className="py-2.5 px-2 text-center font-extrabold text-slate-900">
                    {rec.score}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                        resolveTahfidzPredicateBadge(rec.score)
                      )}
                    >
                      {rec.predicate}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-slate-700 leading-relaxed max-w-xs">
                    {rec.progress_note || '-'}
                  </td>
                  <td className="py-2.5 pl-2 text-[11px] text-slate-500 whitespace-nowrap">
                    <p className="font-medium text-slate-700">{rec.assessed_at || '-'}</p>
                    <p>{rec.grader_name || '-'}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
