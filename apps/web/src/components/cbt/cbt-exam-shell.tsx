import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CbtExamShellProps extends React.HTMLAttributes<HTMLDivElement> {
  header: React.ReactNode;
  sidebar?: React.ReactNode;
  sidebarLabel?: string;
  children: React.ReactNode;
}

/** Shared responsive frame for the student exam and proctor screens. */
export function CbtExamShell({ header, sidebar, sidebarLabel = 'Navigasi ujian', children, className, ...props }: CbtExamShellProps) {
  return (
    <div className={cn('min-h-screen bg-slate-50 text-slate-900', className)} {...props}>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">{header}</header>
      <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6 lg:px-8">
        <main className="min-w-0">{children}</main>
        {sidebar ? (
          <aside aria-label={sidebarLabel} className="min-w-0 lg:order-last">
            {sidebar}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
