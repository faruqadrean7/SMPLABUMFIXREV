'use client';

import React from 'react';
import { Activity, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ActivityFeedData } from '../types';

interface ActivityFeedProps {
  data?: ActivityFeedData;
  loading?: boolean;
  error?: string | null;
  page: number;
  onPageChange: (page: number) => void;
}

function relativeTime(value: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return 'baru saja';
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const hours = Math.round(diffMinutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

const actionLabel: Record<string, string> = {
  create: 'menambahkan',
  update: 'memperbarui',
  delete: 'menghapus',
  login: 'masuk',
  logout: 'keluar',
  approve: 'menyetujui',
  reject: 'menolak',
  verify: 'memverifikasi',
  decision: 'memutuskan',
  export: 'mengekspor',
  import: 'mengimpor',
  restore: 'memulihkan',
};

/** Aksi audit nyata berbentuk `domain.verb` (mis. `executive.approval.decision`). */
function actionText(action: string): string {
  const tail = action.split('.').pop() ?? action;
  return actionLabel[tail] ?? actionLabel[action] ?? action;
}

export function ActivityFeed({ data, loading, error, page, onPageChange }: ActivityFeedProps) {
  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <Card data-testid="activity-feed">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Aktivitas Terbaru</CardTitle>
            <CardDescription className="text-xs text-slate-600">
              Jejak audit resmi, dibatasi pada sekolah dan data yang aman ditampilkan.
            </CardDescription>
          </div>
          <History className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            <span className="sr-only">Memuat aktivitas terbaru…</span>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-lg bg-slate-50 px-3 py-6 text-center">
            <Activity className="h-6 w-6 text-slate-400" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">Belum ada aktivitas tercatat.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-xs text-slate-800">
                    <span className="font-semibold">{item.actor_name}</span>{' '}
                    {actionText(item.action)}{' '}
                    <span className="font-medium text-slate-700">{item.entity}</span>
                    {item.actor_role ? (
                      <span className="ml-1 text-[10px] uppercase tracking-wide text-slate-400">({item.actor_role})</span>
                    ) : null}
                  </p>
                  <p className="text-[10px] text-slate-400">{relativeTime(item.created_at)}</p>
                </div>
                <span className="shrink-0 rounded bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-500">
                  {item.action}
                </span>
              </li>
            ))}
          </ul>
        )}

        {meta && meta.last_page > 1 ? (
          <nav className="flex items-center justify-between border-t border-slate-100 pt-2" aria-label="Navigasi halaman aktivitas">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => onPageChange(Math.max(1, page - 1))}
              disabled={page <= 1 || loading}
              aria-label="Halaman aktivitas sebelumnya"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Sebelumnya
            </Button>
            <span className="text-[11px] text-slate-500" aria-live="polite">
              Halaman {meta.current_page} dari {meta.last_page} • {meta.total} entri
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => onPageChange(Math.min(meta.last_page, page + 1))}
              disabled={page >= meta.last_page || loading}
              aria-label="Halaman aktivitas berikutnya"
            >
              Berikutnya
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </nav>
        ) : null}
      </CardContent>
    </Card>
  );
}
