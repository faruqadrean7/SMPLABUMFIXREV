'use client';

import React, { useMemo, useState } from 'react';
import {
  Flag,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  useCreateDiscussionThread,
  usePostDiscussionReply,
  useReportDiscussion,
  useSendDirectMessage,
  useStudentCourses,
  useStudentDirectMessages,
  useStudentDiscussions,
} from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

export default function StudentDiskusiPage() {
  const [tab, setTab] = useState<'forum' | 'pesan'>('forum');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [pmText, setPmText] = useState('');

  // Modal buat topik baru
  const [newThreadOpen, setNewThreadOpen] = useState(false);
  const [newSubjectId, setNewSubjectId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');

  // Modal mulai pesan privat baru
  const [newPmOpen, setNewPmOpen] = useState(false);
  const [newPmRecipientId, setNewPmRecipientId] = useState('');
  const [newPmSubject, setNewPmSubject] = useState('');
  const [newPmBody, setNewPmBody] = useState('');

  const { data: threads = [], isLoading, isError, refetch } = useStudentDiscussions();
  const { data: courses = [] } = useStudentCourses();
  const { data: pmData, isLoading: isPmLoading } = useStudentDirectMessages();
  const createThread = useCreateDiscussionThread();
  const postReply = usePostDiscussionReply();
  const reportThread = useReportDiscussion();
  const sendMessage = useSendDirectMessage();

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || threads[0] || null,
    [threads, selectedThreadId]
  );

  const pmThreads = useMemo(() => pmData?.threads ?? [], [pmData?.threads]);
  const recipients = pmData?.recipients ?? [];
  const activePm = useMemo(
    () => pmThreads.find((m) => m.id === selectedMsgId) || pmThreads[0] || null,
    [pmThreads, selectedMsgId]
  );

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) {
      toast.error('Mohon isi judul dan detail pertanyaan.', 'Validasi');
      return;
    }
    const chosenCourse = courses.find((c) => (c.subjectId || c.id) === newSubjectId);
    try {
      const created = await createThread.mutateAsync({
        subject_id: chosenCourse?.subjectId || newSubjectId || undefined,
        subject_name: chosenCourse?.name || undefined,
        title: newTitle.trim(),
        body: newBody.trim(),
      });
      if (created?.id) setSelectedThreadId(created.id);
      setNewThreadOpen(false);
      setNewTitle('');
      setNewBody('');
      toast.success('Pertanyaan berhasil diterbitkan di forum!', 'Diskusi Dibuat');
    } catch {
      toast.error('Gagal menerbitkan topik diskusi.', 'Kesalahan');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    try {
      await postReply.mutateAsync({ threadId: activeThread.id, body: replyText.trim() });
      setReplyText('');
      toast.success('Balasan diskusi terkirim!', 'Diskusi');
    } catch {
      toast.error('Gagal mengirim balasan diskusi.', 'Kesalahan');
    }
  };

  const handleSendPm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePm || !pmText.trim()) return;
    try {
      await sendMessage.mutateAsync({
        thread_id: activePm.id,
        recipient_id: activePm.recipientId,
        body: pmText.trim(),
      });
      setPmText('');
      toast.success('Pesan terkirim ke guru (tercatat audit moderasi).', 'Pesan Terkirim');
    } catch {
      toast.error('Gagal mengirim pesan pribadi.', 'Kesalahan');
    }
  };

  const handleCreateNewPm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPmRecipientId || !newPmBody.trim()) {
      toast.error('Pilih guru/wali kelas penerima dan tulis pesan.', 'Validasi');
      return;
    }
    try {
      const created = await sendMessage.mutateAsync({
        recipient_id: newPmRecipientId,
        subject: newPmSubject.trim() || 'Konsultasi Belajar',
        body: newPmBody.trim(),
      });
      if (created?.id) setSelectedMsgId(created.id);
      setNewPmOpen(false);
      setNewPmSubject('');
      setNewPmBody('');
      toast.success('Percakapan baru dimulai dan tercatat di audit moderasi.', 'Terkirim');
    } catch {
      toast.error('Gagal mengirim pesan baru.', 'Kesalahan');
    }
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-indigo-600" />
            <span>Diskusi &amp; Pesan</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Forum belajar per mata pelajaran &amp; komunikasi aman terbatas dengan guru/wali kelas/BK.
          </p>
        </div>

        {tab === 'forum' ? (
          <button
            type="button"
            onClick={() => setNewThreadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Pertanyaan Baru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setNewPmOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Tulis Pesan ke Guru</span>
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('forum')}
          className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
            tab === 'forum'
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
          }`}
        >
          Forum Diskusi Mapel
        </button>
        <button
          type="button"
          onClick={() => setTab('pesan')}
          className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
            tab === 'pesan'
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
          }`}
        >
          Pesan Pribadi ke Guru
        </button>
      </div>

      {tab === 'forum' ? (
        isLoading ? (
          <StudentLoading label="Memuat forum diskusi mapel..." />
        ) : isError ? (
          <StudentError message="Gagal memuat forum diskusi." onRetry={() => refetch()} />
        ) : threads.length === 0 ? (
          <StudentEmpty
            title="Belum ada topik diskusi"
            hint="Jadilah yang pertama bertanya materi pelajaran kepada guru dan teman sekelas."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedThreadId(t.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    activeThread?.id === t.id
                      ? 'border-indigo-500 bg-indigo-50/40 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${t.locked ? 'siswa-pill-todo' : 'siswa-pill-submitted'}`}>
                      {t.pinned ? (
                        <>
                          <Pin className="w-3 h-3" /> Disematkan
                        </>
                      ) : t.locked ? (
                        <>
                          <Lock className="w-3 h-3" /> Dikunci
                        </>
                      ) : (
                        'Aktif'
                      )}
                    </span>
                    {t.unread > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-late">
                        {t.unread} baru
                      </span>
                    )}
                  </div>
                  <p className="font-extrabold text-sm text-slate-900">{t.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {t.subjectName} &middot; {t.replies.length} balasan
                  </p>
                </button>
              ))}
            </div>

            {activeThread && (
              <div className="lg:col-span-7 portal-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">
                      {activeThread.subjectName}
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1.5">
                      {activeThread.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Oleh {activeThread.author} &middot; {activeThread.time}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await reportThread.mutateAsync({
                          threadId: activeThread.id,
                          reason: 'Perlu tinjauan moderasi guru',
                        });
                        toast.info('Konten ditandai untuk ditinjau moderator guru.', 'Laporan Terkirim');
                      } catch {
                        toast.error('Gagal melaporkan konten.', 'Error');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-600" />
                    <span>Laporkan Konten</span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {activeThread.body}
                </div>

                <div className="space-y-2.5">
                  {activeThread.replies.map((r) => (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${
                        r.isOfficial ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">{r.author}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.isOfficial ? 'siswa-pill-graded' : 'siswa-pill-todo'}`}>
                            {r.isOfficial ? 'Jawaban Resmi Guru' : r.role}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">{r.time}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{r.text}</p>
                    </div>
                  ))}
                </div>

                {activeThread.locked ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Diskusi ini telah dikunci oleh guru karena pembahasan sudah final.</span>
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Tulis komentar atau pertanyaan lanjutan yang sopan..."
                      className="flex-1 h-10 rounded-xl border border-slate-200 px-3 text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                    />
                    <button
                      type="submit"
                      disabled={postReply.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              <strong>Kebijakan Keamanan SMP &amp; SISTLABUM:</strong> Pesan pribadi dibatasi hanya kepada guru/wali kelas/konselor berwenang dan tercatat dalam audit moderasi sekolah (bukan chat bebas antarsiswa).
            </span>
          </div>

          {isPmLoading ? (
            <StudentLoading label="Memuat pesan pribadi..." />
          ) : pmThreads.length === 0 ? (
            <StudentEmpty
              title="Belum ada percakapan dengan guru"
              hint="Klik tombol 'Tulis Pesan ke Guru' untuk berkonsultasi mengenai materi atau tugas."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 space-y-2.5">
                {pmThreads.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMsgId(m.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                      activePm?.id === m.id
                        ? 'border-indigo-500 bg-indigo-50/40 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-200'
                    }`}
                  >
                    <p className="font-extrabold text-sm text-slate-900">{m.recipient}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{m.subject}</p>
                    {m.unread && (
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-doing">
                        Pesan Baru
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {activePm && (
                <div className="lg:col-span-7 portal-card p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-extrabold">{activePm.recipient}</h2>
                    <p className="text-xs text-slate-500">Topik: {activePm.subject}</p>
                  </div>

                  <div className="flex flex-col gap-2.5 max-h-96 overflow-y-auto pr-1">
                    {activePm.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`max-w-[82%] rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                          msg.from === 'student'
                            ? 'self-end bg-indigo-50 border-indigo-200 text-slate-900'
                            : 'self-start bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <p>{msg.text}</p>
                        <p className="text-[10px] text-slate-500 mt-1">{msg.time}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendPm} className="flex gap-2">
                    <input
                      type="text"
                      value={pmText}
                      onChange={(e) => setPmText(e.target.value)}
                      placeholder="Tulis pesan sopan kepada guru..."
                      className="flex-1 h-10 rounded-xl border border-slate-200 px-3 text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                    />
                    <button
                      type="submit"
                      disabled={sendMessage.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal Buat Pertanyaan Diskusi */}
      {newThreadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateThread} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Buat Pertanyaan Diskusi Baru</h3>
              <button type="button" onClick={() => setNewThreadOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Mata Pelajaran</label>
              <select
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="">-- Umum / Semua Mapel --</option>
                {courses.map((c) => (
                  <option key={c.subjectId || c.id} value={c.subjectId || c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Judul Pertanyaan</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tuliskan topik pertanyaanmu..."
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Detail Pertanyaan</label>
              <textarea
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Jelaskan bagian materi yang belum kamu pahami..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewThreadOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={createThread.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                Terbitkan Pertanyaan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tulis Pesan Pribadi ke Guru */}
      {newPmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateNewPm} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Pesan Baru ke Guru / Wali Kelas / BK</h3>
              <button type="button" onClick={() => setNewPmOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Penerima Berwenang</label>
              <select
                value={newPmRecipientId}
                onChange={(e) => setNewPmRecipientId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="">-- Pilih Guru / Wali Kelas / Konselor --</option>
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.roleLabel})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Topik Singkat</label>
              <input
                type="text"
                value={newPmSubject}
                onChange={(e) => setNewPmSubject(e.target.value)}
                placeholder="Misal: Konsultasi Tugas IPA"
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Isi Pesan</label>
              <textarea
                rows={4}
                value={newPmBody}
                onChange={(e) => setNewPmBody(e.target.value)}
                placeholder="Tulis pesan dengan bahasa yang sopan..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewPmOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={sendMessage.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                Kirim Pesan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
