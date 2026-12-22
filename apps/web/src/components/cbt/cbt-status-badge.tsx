import * as React from 'react';
import { AlertCircle, CheckCircle2, Clock3, LockKeyhole, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CbtStatus = 'active' | 'locked' | 'completed' | 'disconnected' | 'pending';

const STATUS_CONFIG: Record<
  CbtStatus,
  { label: string; icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  active: { label: 'Aktif', icon: CheckCircle2, className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  locked: { label: 'Terkunci', icon: LockKeyhole, className: 'border-amber-200 bg-amber-50 text-amber-700' },
  completed: { label: 'Selesai', icon: CheckCircle2, className: 'border-blue-200 bg-blue-50 text-blue-700' },
  disconnected: { label: 'Terputus', icon: WifiOff, className: 'border-red-200 bg-red-50 text-red-700' },
  pending: { label: 'Menunggu', icon: Clock3, className: 'border-slate-200 bg-slate-50 text-slate-600' },
};

export interface CbtStatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: CbtStatus;
  label?: string;
}

export function CbtStatusBadge({ status, label, className, ...props }: CbtStatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        config.className,
        className
      )}
      {...props}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label ?? config.label}</span>
    </span>
  );
}

export interface CbtStatusNoticeProps extends React.HTMLAttributes<HTMLDivElement> {
  status: Extract<CbtStatus, 'disconnected' | 'locked'>;
  title: string;
  description?: string;
}

export function CbtStatusNotice({ status, title, description, className, ...props }: CbtStatusNoticeProps) {
  const isDisconnected = status === 'disconnected';

  return (
    <div
      role="status"
      className={cn(
        'flex gap-3 rounded-lg border p-4 text-sm',
        isDisconnected ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900',
        className
      )}
      {...props}
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">{title}</p>
        {description ? <p className="mt-1 text-sm opacity-90">{description}</p> : null}
      </div>
    </div>
  );
}
