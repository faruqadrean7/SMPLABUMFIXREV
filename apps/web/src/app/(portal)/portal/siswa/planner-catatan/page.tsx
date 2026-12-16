'use client';

import React, { useEffect, useState } from 'react';
import { Award, CheckSquare, NotebookPen, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  useAddPlannerItem,
  useCreateStudyNote,
  useDeletePlannerItem,
  useDeleteStudyNote,
  useStudentCourses,
  useStudentGamification,
  useStudentPlanner,
  useStudentStudyNotes,
  useTogglePlannerItem,
} from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

export default function StudentPlannerCatatanPage() {
  const [tab, setTab] = useState<'gamifikasi' | 'planner' | 'catatan'>('gamifikasi');
  const [newPlanText, setNewPlanText] = useState('');
  const [noteQuery, setNoteQuery] = useState('');
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteSubject, setNoteSubject] = useState('');
  const [noteChapter, setNoteChapter] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    const q = sp.get('q');
    if (t === 'gamifikasi' || t === 'planner' || t === 'catatan') setTab(t);
    if (q) setNoteQuery(q);
  }, []);

  const gamificationQuery = useStudentGamification();
  const plannerQuery = useStudentPlanner();
  const notesQuery = useStudentStudyNotes();
  const { data: courses = [] } = useStudentCourses();

  const addPlan = useAddPlannerItem();
  const togglePlan = useTogglePlannerItem();
  const deletePlan = useDeletePlannerItem();
  const createNote = useCreateStudyNote();
  const deleteNote = useDeleteStudyNote();

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanText.trim()) return;
    try {
      await addPlan.mutateAsync({ text: newPlanText.trim(), subject: 'Target Pribadi' });
      setNewPlanText('');
      toast.success('Target belajar ditambahkan!', 'Planner');
    } catch {
      toast.error('Gagal menambahkan target belajar.', 'Error');
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) {
      toast.error('Lengkapi judul dan isi catatan.', 'Validasi');
      return;
    }
    try {
      await createNote.mutateAsync({
        subject: noteSubject || courses[0]?.name || 'Umum',
        chapter: noteChapter.trim() || 'Ringkasan Materi',
        title: noteTitle.trim(),
        content: noteContent.trim(),
      });
      setNoteModalOpen(false);
      setNoteTitle('');
      setNoteContent('');
      setNoteChapter('');
      toast.success('Catatan belajar tersimpan!', 'Catatan');
    } catch {
      toast.error('Gagal menyimpan catatan belajar.', 'Error');
    }
  };

  const filteredNotes = (notesQuery.data ?? []).filter((n) => {
    const q = noteQuery.trim().toLowerCase();
    return (
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-indigo-600" />
          <span>Gamifikasi Positif, Learning Planner &amp; Catatan Belajar</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Motivasi personal tanpa leaderboard publik yang mempermalukan siswa.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('gamifikasi')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
            tab === 'gamifikasi' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Badge &amp; Target Mingguan</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('planner')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
            tab === 'planner' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Personal Learning Planner</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('catatan')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
            tab === 'catatan' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <NotebookPen className="w-3.5 h-3.5" />
          <span>Catatan Belajar</span>
        </button>
      </div>

      {tab === 'gamifikasi' && (
        gamificationQuery.isLoading ? (
          <StudentLoading label="Memuat pencapaian belajarmu..." />
        ) : gamificationQuery.isError || !gamificationQuery.data ? (
          <StudentError message="Gagal memuat data gamifikasi." onRetry={() => gamificationQuery.refetch()} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 portal-card p-5 space-y-3">
              <h2 className="text-base font-extrabold">Koleksi Badge Pencapaian Pribadi</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {gamificationQuery.data.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3.5 ${
                      b.unlocked ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="text-2xl">{b.icon}</div>
                    <p className="font-extrabold text-sm mt-1">{b.name}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{b.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 portal-card p-5 space-y-3.5">
              <h2 className="text-base font-extrabold">
                Target Belajar Mingguan ({gamificationQuery.data.activityPoints} Poin)
              </h2>
              {gamificationQuery.data.weeklyTargets.map((t) => {
                const pct = t.target > 0 ? Math.min(100, Math.round((t.current / t.target) * 100)) : 0;
                return (
                  <div key={t.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{t.label}</span>
                      <span>{t.current}/{t.target}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                Poin dan badge bersifat personal untuk memotivasi dirimu sendiri tanpa ranking publik antarsiswa.
              </div>
            </div>
          </div>
        )
      )}

      {tab === 'planner' && (
        <div className="portal-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Daftar Target Belajar Pribadi</h2>
            <form onSubmit={handleAddPlan} className="flex gap-2">
              <input
                type="text"
                value={newPlanText}
                onChange={(e) => setNewPlanText(e.target.value)}
                placeholder="Tambah target belajar baru..."
                className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-60"
              />
              <button
                type="submit"
                disabled={addPlan.isPending}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah
              </button>
            </form>
          </div>

          {plannerQuery.isLoading ? (
            <StudentLoading label="Memuat planner..." />
          ) : (plannerQuery.data ?? []).length === 0 ? (
            <StudentEmpty title="Belum ada target di planner" hint="Tambahkan target belajar pribadimu di atas." />
          ) : (
            <div className="space-y-2">
              {(plannerQuery.data ?? []).map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                    p.done ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200'
                  }`}
                >
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={p.done}
                      onChange={() => togglePlan.mutate({ id: p.id, done: !p.done })}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span className={`text-xs sm:text-sm font-bold truncate ${p.done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      {p.text}
                    </span>
                  </label>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">
                      {p.subject} &middot; {p.due}
                    </span>
                    <button
                      type="button"
                      onClick={() => deletePlan.mutate(p.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Hapus target"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'catatan' && (
        <div className="portal-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="search"
              value={noteQuery}
              onChange={(e) => setNoteQuery(e.target.value)}
              placeholder="Cari catatan berdasarkan mapel atau kata kunci..."
              className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-full sm:w-80"
            />
            <button
              type="button"
              onClick={() => setNoteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer self-start"
            >
              <Plus className="w-3.5 h-3.5" /> Tulis Catatan Baru
            </button>
          </div>

          {notesQuery.isLoading ? (
            <StudentLoading label="Memuat catatan belajar..." />
          ) : filteredNotes.length === 0 ? (
            <StudentEmpty title="Belum ada catatan belajar" hint="Tulis rangkuman belajarmu agar mudah diulang sebelum ujian." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredNotes.map((n) => (
                <div key={n.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-doing">
                        {n.subject} &middot; {n.chapter}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteNote.mutate(n.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Hapus catatan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h3 className="font-extrabold text-sm text-slate-900 mt-2">{n.title}</h3>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-line">{n.content}</p>
                  </div>
                  <p className="text-[10px] text-slate-500">Diperbarui: {n.updatedAt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {noteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveNote} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Tambah Catatan Belajar</h3>
              <button type="button" onClick={() => setNoteModalOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Mata Pelajaran</label>
              <select
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="">Umum</option>
                {courses.map((c) => (
                  <option key={c.subjectId || c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Bab / Topik</label>
              <input type="text" value={noteChapter} onChange={(e) => setNoteChapter(e.target.value)} placeholder="Misal: Bab 2 - Aljabar" className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Judul Catatan</label>
              <input type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Ringkasan materi..." className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Isi Rangkuman</label>
              <textarea rows={4} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNoteModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">Batal</button>
              <button type="submit" disabled={createNote.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">Simpan Catatan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
