import * as React from 'react';
import { Award, CalendarClock, Sparkles, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CbtStudentMotivationCardProps extends React.HTMLAttributes<HTMLDivElement> {
  completedExams: number;
  averageScore?: number | null;
  nextExamTitle?: string | null;
}

function getMotivation(completedExams: number, averageScore?: number | null) {
  if (typeof averageScore === 'number' && averageScore >= 85) {
    return { badge: 'Lencana Konsisten', message: 'Hebat! Pertahankan ritme belajarmu dan tetap teliti.' };
  }
  if (completedExams > 0) {
    return { badge: 'Lencana Penjelajah', message: 'Satu ujian selesai adalah satu langkah lebih dekat ke targetmu.' };
  }
  return { badge: 'Lencana Pemanasan', message: 'Siapkan diri dengan tenang. Setiap usaha kecil berarti.' };
}

export function CbtStudentMotivationCard({ completedExams, averageScore, nextExamTitle, className, ...props }: CbtStudentMotivationCardProps) {
  const motivation = getMotivation(completedExams, averageScore);

  return (
    <section
      aria-labelledby="cbt-student-motivation-title"
      className={cn('rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-4 shadow-xs', className)}
      {...props}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="cbt-student-motivation-title" className="text-sm font-bold text-slate-900">Semangat, kamu bisa!</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                <Award className="h-3 w-3" aria-hidden="true" /> {motivation.badge}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{motivation.message}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:min-w-[18rem]">
          <div className="rounded-lg border border-white/80 bg-white/80 p-2.5">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500"><Target className="h-3 w-3" aria-hidden="true" /> Selesai</span>
            <strong className="mt-1 block text-base text-slate-900">{completedExams} ujian</strong>
          </div>
          <div className="rounded-lg border border-white/80 bg-white/80 p-2.5">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500"><CalendarClock className="h-3 w-3" aria-hidden="true" /> Berikutnya</span>
            <strong className="mt-1 block truncate text-xs text-slate-900" title={nextExamTitle ?? undefined}>{nextExamTitle || 'Belum ada jadwal'}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
