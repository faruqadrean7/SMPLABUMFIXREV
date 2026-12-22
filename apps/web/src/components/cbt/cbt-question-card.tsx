import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CbtQuestionCardProps extends React.HTMLAttributes<HTMLElement> {
  questionNumber: number;
  totalQuestions?: number;
  questionType?: string;
  points?: number;
  required?: boolean;
  children: React.ReactNode;
}

export function CbtQuestionCard({
  questionNumber,
  totalQuestions,
  questionType,
  points,
  required = false,
  children,
  className,
  ...props
}: CbtQuestionCardProps) {
  const questionLabel = totalQuestions ? `Soal ${questionNumber} dari ${totalQuestions}` : `Soal ${questionNumber}`;

  return (
    <article
      aria-labelledby={`cbt-question-${questionNumber}`}
      className={cn('rounded-xl border border-slate-200 bg-white shadow-card', className)}
      {...props}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-brand-blue px-2 text-sm font-bold text-white">
            {questionNumber}
          </span>
          <div>
            <h2 id={`cbt-question-${questionNumber}`} className="text-sm font-semibold text-slate-900">
              {questionLabel}
            </h2>
            {questionType ? <p className="mt-0.5 text-xs text-slate-500">{questionType}</p> : null}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {required ? <span className="font-medium text-red-600">Wajib dijawab</span> : <span>Opsional</span>}
          {points !== undefined ? <span aria-label={`${points} poin`}>• {points} poin</span> : null}
        </div>
      </header>
      <div className="px-5 py-5 text-sm leading-6 text-slate-800 sm:px-6 sm:py-6">{children}</div>
    </article>
  );
}
