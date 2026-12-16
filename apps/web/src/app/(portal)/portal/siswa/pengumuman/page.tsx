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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((a) => {
            const extra = a as { category?: string; publisher?: string; is_read?: boolean; expires_at?: string };
            const isRead = Boolean(extra.is_read || readLocalIds[a.id]);
            const isHigh = (a.priority || '').toLowerCase() === 'tinggi' || (a.priority || '').toLowerCase() === 'penting' || a.is_pinned;

            return (
              <article
                key={a.id}
                className={`portal-card p-5 border-l-4 flex flex-col justify-between gap-3 ${
                  isHigh ? 'border-l-rose-500' : 'border-l-indigo-600'
                } ${isRead ? 'bg-white' : 'bg-sky-50/40'}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">
                        {extra.category || 'Sekolah'}
                      </span>
                      {isHigh && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-late">
                          Prioritas Tinggi
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {formatDate(a.publish_at || a.published_at || a.created_at)}
                      {extra.expires_at ? ` · Berlaku s.d. ${formatDate(extra.expires_at)}` : ''}
                    </span>
                  </div>

                  <h2 className="text-base font-extrabold text-slate-900 leading-snug">{a.title}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {a.content || a.body}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">
                    Penerbit: <strong className="text-slate-800">{extra.publisher || 'Sekolah'}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={isRead || markReadMutation.isPending}
                    onClick={() => handleMarkRead(a.id)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      isRead
                        ? 'border border-slate-200 bg-slate-50 text-slate-500 cursor-default'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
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
