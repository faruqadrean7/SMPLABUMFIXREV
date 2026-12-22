import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = ['Info & jadwal', 'Soal & paket', 'Ruang & pengawas', 'Peserta & kartu'];

export interface CbtPreparationStepperProps extends React.HTMLAttributes<HTMLOListElement> {
  activeStep: 1 | 2 | 3 | 4;
  completedSteps?: number[];
}

export function CbtPreparationStepper({ activeStep, completedSteps = [], className, ...props }: CbtPreparationStepperProps) {
  return (
    <ol aria-label="Tahapan persiapan ujian" className={cn('grid grid-cols-2 gap-2 sm:grid-cols-4', className)} {...props}>
      {STEPS.map((label, index) => {
        const step = index + 1;
        const isCompleted = completedSteps.includes(step) || step < activeStep;
        const isActive = step === activeStep;

        return (
          <li key={label} className="flex min-w-0 items-center gap-2">
            <span
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                isCompleted && 'border-emerald-600 bg-emerald-600 text-white',
                isActive && !isCompleted && 'border-brand-blue bg-brand-blue text-white',
                !isActive && !isCompleted && 'border-slate-300 bg-white text-slate-500'
              )}
            >
              {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step}
            </span>
            <span className={cn('truncate text-xs font-medium', isActive ? 'text-slate-900' : 'text-slate-500')}>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
