'use client';

import React from 'react';
import { Activity, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, History, Bot } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ActivityFeedData } from '../types';
import { actionCategory, humanizeAction, humanizeEntity, isSystemAction } from './activity-labels';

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

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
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
              Jejak audit resmi dalam bahasa yang mudah dibaca.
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
              <div key={i} className="h-11 animate-pulse rounded bg-slate-100" />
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
          <ul className="space-y-1.5">
            {items.map((item) => {
              const system = isSystemAction(item.actor_name);
              const actor = system ? 'Sistem' : item.actor_name;
              const category = actionCategory(item.action);

              return (
                <li
                  key={item.id}
                  className="rounded-lg border border-slate-100 bg-white px-2.5 py-2"
                  title={`${item.action}${item.entity ? ` · ${item.entity}` : ''}`}
                >
                  <p className="text-xs leading-snug text-slate-800">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      {system ? <Bot className="h-3 w-3 text-slate-400" aria-hidden="true" /> : null}
                      {actor}
                    </span>{' '}
                    <span className="text-slate-600">{humanizeAction(item.action)}</span>
                    {humanizeEntity(item.entity) ? (
                      <>
                        {' '}
                        <span className="font-medium text-slate-800">{humanizeEntity(item.entity)}</span>
                      </>
                    ) : null}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {category}
                    </span>
                    {item.actor_role && !system ? (
                      <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-blue-700">
                        {item.actor_role.replace(/_/g, ' ')}
                      </span>
                    ) : null}
                    {system ? (
                      <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                        otomatis
                      </span>
                    ) : null}
                    <span className="text-[10px] text-slate-400">{relativeTime(item.created_at)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {meta && meta.total > 0 ? (
          <nav
            className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2"
            aria-label="Navigasi halaman aktivitas"
          >
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => onPageChange(1)}
                disabled={page <= 1 || loading}
                aria-label="Halaman pertama"
              >
                <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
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
            </div>

            <span className="text-[11px] text-slate-500" aria-live="polite">
              Halaman {formatNumber(meta.current_page)} dari {formatNumber(meta.last_page)} · {formatNumber(meta.total)} entri
            </span>

            <div className="flex items-center gap-1">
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
              <Button
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => onPageChange(meta.last_page)}
                disabled={page >= meta.last_page || loading}
                aria-label="Halaman terakhir"
              >
                <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </nav>
        ) : null}
      </CardContent>
    </Card>
  );
}
