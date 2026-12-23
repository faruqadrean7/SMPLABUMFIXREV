import * as React from 'react';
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
      className={cn('rounded-lg border border-slate-200 bg-white', className)}
      {...props}
    >
      <div className="flex flex-col divide-y divide-slate-200 sm:flex-row sm:items-center sm:justify-between sm:divide-y-0">
        <div className="flex-1 min-w-0 px-5 py-3.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 id="cbt-student-motivation-title" className="text-sm font-semibold text-slate-900">
              Semangat, kamu bisa!
            </h2>
            <span className="text-xs font-medium text-slate-500">{motivation.badge}</span>
          </div>
          <p className="mt-0.5 text-sm font-normal text-slate-600">{motivation.message}</p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-slate-200 sm:w-80 sm:shrink-0 sm:border-l sm:border-slate-200">
          <div className="px-4 py-3">
            <span className="block text-xs font-normal text-slate-500">Selesai</span>
            <strong className="mt-0.5 block text-sm font-semibold text-slate-900">{completedExams} ujian</strong>
          </div>
          <div className="px-4 py-3 min-w-0">
            <span className="block text-xs font-normal text-slate-500">Berikutnya</span>
            <strong className="mt-0.5 block truncate text-sm font-semibold text-slate-900" title={nextExamTitle ?? undefined}>
              {nextExamTitle || 'Belum ada jadwal'}
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}
