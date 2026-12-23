'use client';

import React, { useState } from 'react';
import { Check, Megaphone } from 'lucide-react';
import { useSchoolAnnouncements } from '@/lib/use-student-data';
import { useMarkAnnouncementRead } from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

const CATEGORIES = ['Semua', 'Sekolah', 'Akademik', 'Kelas', 'Mata pelajaran', 'Kesiswaan', 'Kegiatan'];

function formatDate(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function StudentPengumumanPage() {
  const { data: announcements = [], isLoading, isError, refetch } = useSchoolAnnouncements();
  const markReadMutation = useMarkAnnouncementRead();
  const [activeCat, setActiveCat] = useState('Semua');
  const [readLocalIds, setReadLocalIds] = useState<Record<string, boolean>>({});

  if (isLoading) return <StudentLoading label="Memuat pengumuman resmi..." />;
  if (isError) {
    return (
      <StudentError
        message="Gagal memuat pengumuman. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const filtered = announcements.filter((a) => {
    if (activeCat === 'Semua') return true;
    const cat = ((a as { category?: string }).category || 'Sekolah').toLowerCase();
    return cat.includes(activeCat.toLowerCase());
  });

  const handleMarkRead = async (id: string) => {
    try {
      await markReadMutation.mutateAsync(id);
      setReadLocalIds((prev) => ({ ...prev, [id]: true }));
      toast.success('Pengumuman ditandai sudah dibaca.', 'Terbaca');
    } catch {
      toast.error('Gagal memperbarui status pengumuman.', 'Error');
    }
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Megaphone className="w-6 h-6 text-indigo-600" />
          <span>Pengumuman Resmi</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Informasi terkurasi dari Admin Sekolah, Kurikulum, Wali Kelas, Guru Mapel, dan Kesiswaan.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setActiveCat(c)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              activeCat === c
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <StudentEmpty
          title="Belum ada pengumuman pada kategori ini"
          hint="Pengumuman resmi sekolah dan kelas akan tampil di sini secara real-time."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((a) => {
            const extra = a as { category?: string; publisher?: string; is_read?: boolean; expires_at?: string };
            const isRead = Boolean(extra.is_read || readLocalIds[a.id]);
            const isHigh = (a.priority || '').toLowerCase() === 'tinggi' || (a.priority || '').toLowerCase() === 'penting' || a.is_pinned;

            return (
              <article
                key={a.id}
                className="p-5 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-medium text-slate-600">
                      {extra.category || 'Sekolah'}
                    </span>
                    {isHigh && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="font-medium text-rose-700">
                          Prioritas Tinggi
                        </span>
                      </>
                    )}
                    {!isRead && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="font-medium text-blue-700">Belum dibaca</span>
                      </>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {formatDate(a.publish_at || a.published_at || a.created_at)}
                    {extra.expires_at ? ` · Berlaku s.d. ${formatDate(extra.expires_at)}` : ''}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-slate-900 leading-snug">{a.title}</h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {a.content || a.body}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-slate-500">
                    Penerbit: <span className="font-medium text-slate-700">{extra.publisher || 'Sekolah'}</span>
                  </span>
                  <button
                    type="button"
                    disabled={isRead || markReadMutation.isPending}
                    onClick={() => handleMarkRead(a.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isRead
                        ? 'border border-slate-200 bg-slate-50 text-slate-500 cursor-default'
                        : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isRead ? 'Sudah Dibaca' : 'Tandai Dibaca'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
