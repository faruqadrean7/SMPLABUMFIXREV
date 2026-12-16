'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Library, Search, X } from 'lucide-react';
import {
  StudentLibraryBook,
  useRecordEbookRead,
  useRequestBookLoan,
  useStudentLibrary,
} from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

const CATEGORIES = ['Semua', 'Pelajaran', 'Sains', 'Fiksi', 'Teknologi', 'Referensi'];

export default function StudentPerpustakaanPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');
  const [activeEbook, setActiveEbook] = useState<StudentLibraryBook | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);
  }, []);

  const { data, isLoading, isError, refetch } = useStudentLibrary({
    q: query.trim() || undefined,
    category: category === 'Semua' ? undefined : category,
  });
  const requestLoan = useRequestBookLoan();
  const recordRead = useRecordEbookRead();

  if (isLoading) return <StudentLoading label="Memuat katalog perpustakaan digital..." />;
  if (isError || !data) {
    return (
      <StudentError
        message="Gagal memuat katalog perpustakaan. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const books = data.books.filter((b) => {
    const qLower = query.trim().toLowerCase();
    const matchCat = category === 'Semua' || b.category.toLowerCase() === category.toLowerCase();
    const matchQ =
      !qLower ||
      b.title.toLowerCase().includes(qLower) ||
      b.author.toLowerCase().includes(qLower);
    return matchCat && matchQ;
  });

  const handleOpenEbook = async (book: StudentLibraryBook) => {
    setActiveEbook(book);
    try {
      await recordRead.mutateAsync(book.id);
    } catch {
      // Abaikan jika gagal mencatat counter baca
    }
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Library className="w-6 h-6 text-indigo-600" />
          <span>Perpustakaan Digital SMP Lab</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Terintegrasi dengan Modul Sarpras &amp; Perpustakaan (Katalog, E-Book, Peminjaman &amp; Keterlambatan).
        </p>
      </div>

      <div className="portal-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul buku atau nama penulis..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-medium"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                category === c
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8">
          {books.length === 0 ? (
            <StudentEmpty
              title="Belum ada buku ditemukan"
              hint="Coba kata kunci atau kategori buku lain."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {books.map((b) => (
                <div key={b.id} className="portal-card p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">
                        {b.category}
                      </span>
                      {b.recommended && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-graded">
                          Rekomendasi
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-extrabold text-slate-900">{b.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Penulis: {b.author} &middot; {b.format}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {b.format.includes('E-Book') && (
                      <button
                        type="button"
                        onClick={() => handleOpenEbook(b)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Baca E-Book</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!b.available || requestLoan.isPending}
                      onClick={async () => {
                        try {
                          await requestLoan.mutateAsync(b.id);
                          toast.success('Permintaan pinjam buku dikirim ke pustakawan.', 'Berhasil');
                        } catch {
                          toast.error('Gagal mengajukan peminjaman buku.', 'Kesalahan');
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      {b.available ? 'Pinjam Buku' : 'Sedang Dipinjam'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 portal-card p-5 space-y-3">
          <h2 className="text-base font-extrabold">Riwayat &amp; Status Peminjaman</h2>
          {data.loans.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada riwayat peminjaman buku cetak.</p>
          ) : (
            <div className="space-y-2.5">
              {data.loans.map((ln) => {
                const isLate = ln.status.toLowerCase().includes('terlambat');
                return (
                  <div
                    key={ln.id}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      isLate ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900">{ln.title}</strong>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isLate ? 'siswa-pill-late' : 'siswa-pill-graded'}`}>
                        {ln.status}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Pinjam: {ln.borrowDate} &middot; Batas: {ln.dueDate}
                    </p>
                    <p className={`font-bold ${isLate ? 'text-rose-700' : 'text-slate-500'}`}>{ln.fineNote}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {activeEbook && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-extrabold text-base">{activeEbook.title}</h3>
                <p className="text-xs text-slate-500">Penulis: {activeEbook.author}</p>
              </div>
              <button type="button" onClick={() => setActiveEbook(null)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">
              <p>
                Pembaca E-Book Perpustakaan Digital SMP Lab Malang siap digunakan untuk membaca koleksi literasi sekolah.
              </p>
              {activeEbook.fileUrl && activeEbook.fileUrl.startsWith('https://') && (
                <a
                  href={activeEbook.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka Dokumen E-Book Penuh
                </a>
              )}
            </div>
            <div className="text-right">
              <button type="button" onClick={() => setActiveEbook(null)} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                Tutup E-Book
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
