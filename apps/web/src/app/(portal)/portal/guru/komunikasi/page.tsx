'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Flag,
  Lock,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
  Video,
} from 'lucide-react';
import { safeExternalUrl } from '@/lib/security/safe-url';
import { toast } from 'sonner';
import {
  getApiErrorMessage,
  useCreateTeacherAnnouncement,
  useCreateTeacherDiscussion,
  useCreateTeacherVirtualClass,
  useDeleteTeacherVirtualClass,
  useMarkTeacherMessageRead,
  useModerateTeacherDiscussion,
  useReplyTeacherDirectMessage,
  useReplyTeacherDiscussion,
  useTeacherDirectMessages,
  useTeacherDiscussions,
  useTeacherMessageRecipients,
  useTeacherVirtualClasses,
  useUpdateTeacherVirtualClass,
} from '@/features/portal/guru/teacher-lms-portal-api';
import { useTeacherClasses, useTeacherSubjects } from '@/lib/use-teacher-data';
import { useSchoolAnnouncements } from '@/lib/use-student-data';

type CommTab = 'forum' | 'pesan' | 'virtual' | 'pengumuman';

export default function GuruKomunikasiPage() {
  const [activeTab, setActiveTab] = useState<CommTab>('forum');

  const { data: discussions = [], isLoading: loadingForum, isError: errorForum } = useTeacherDiscussions();
  const { data: threads = [], isLoading: loadingMessages, isError: errorMessages } = useTeacherDirectMessages();
  const { data: messageRecipients = [] } = useTeacherMessageRecipients();
  const { data: virtualClasses = [], isLoading: loadingVirtual, isError: errorVirtual } = useTeacherVirtualClasses();
  const { data: announcements = [], isLoading: loadingAnnouncements } = useSchoolAnnouncements();
  const { data: teacherClasses = [] } = useTeacherClasses();
  const { data: teacherSubjects = [] } = useTeacherSubjects();

  const createDiscussion = useCreateTeacherDiscussion();
  const replyDiscussion = useReplyTeacherDiscussion();
  const moderateDiscussion = useModerateTeacherDiscussion();
  const replyDirect = useReplyTeacherDirectMessage();
  const markMessageRead = useMarkTeacherMessageRead();
  const createVirtual = useCreateTeacherVirtualClass();
  const updateVirtual = useUpdateTeacherVirtualClass();
  const deleteVirtual = useDeleteTeacherVirtualClass();
  const createAnnouncement = useCreateTeacherAnnouncement();

  // Forum state
  const [forumSearch, setForumSearch] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [forumReplyText, setForumReplyText] = useState('');
  const [showNewForumForm, setShowNewForumForm] = useState(false);
  const [newForumClassId, setNewForumClassId] = useState('');
  const [newForumSubjectId, setNewForumSubjectId] = useState('');
  const [newForumTitle, setNewForumTitle] = useState('');
  const [newForumBody, setNewForumBody] = useState('');
  const [newForumPinned, setNewForumPinned] = useState(false);

  const filteredDiscussions = useMemo(() => {
    const q = forumSearch.trim().toLowerCase();
    if (!q) return discussions;
    return discussions.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.class_name.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
    );
  }, [discussions, forumSearch]);

  const activeForum =
    filteredDiscussions.find((d) => d.id === selectedThreadId) ?? filteredDiscussions[0] ?? null;

  // Direct messages state
  const [selectedDirectId, setSelectedDirectId] = useState<string>('');
  const [directReplyText, setDirectReplyText] = useState('');
  const [showNewDmForm, setShowNewDmForm] = useState(false);
  const [newDmStudentId, setNewDmStudentId] = useState('');
  const [newDmSubject, setNewDmSubject] = useState('');
  const [newDmBody, setNewDmBody] = useState('');

  const activeDirect =
    threads.find((t) => t.id === selectedDirectId) ?? threads[0] ?? null;

  // Virtual class modal/form state
  const [showVirtualForm, setShowVirtualForm] = useState(false);
  const [vcTopic, setVcTopic] = useState('');
  const [vcClassId, setVcClassId] = useState('');
  const [vcSubjectId, setVcSubjectId] = useState('');
  const [vcSchedule, setVcSchedule] = useState('');
  const [vcMeetingUrl, setVcMeetingUrl] = useState('');
  const [vcMaterialName, setVcMaterialName] = useState('');
  const [recordingInputs, setRecordingInputs] = useState<Record<string, string>>({});

  // Announcement form state
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [annTargetType] = useState<'kelas'>('kelas');
  const [annTargetClassIds, setAnnTargetClassIds] = useState<string[]>([]);

  const unreadDirectCount = useMemo(
    () => threads.filter((t) => t.unread_by_staff).length,
    [threads]
  );

  const openReportCount = useMemo(
    () => discussions.reduce((sum, item) => sum + (item.open_reports_count ?? 0), 0),
    [discussions]
  );

  const handleSendForumReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForum || !forumReplyText.trim()) return;
    try {
      await replyDiscussion.mutateAsync({
        threadId: activeForum.id,
        body: forumReplyText.trim(),
      });
      setForumReplyText('');
      toast.success('Balasan resmi guru berhasil dikirim ke forum kelas.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengirim balasan forum.'));
    }
  };

  const handleModerate = async (
    threadId: string,
    payload: { is_pinned?: boolean; is_locked?: boolean; resolve_reports?: boolean },
    successMsg: string
  ) => {
    try {
      await moderateDiscussion.mutateAsync({ threadId, ...payload });
      toast.success(successMsg);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui moderasi forum.'));
    }
  };

  const handleSendDirectReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDirect || !directReplyText.trim()) return;
    try {
      await replyDirect.mutateAsync({
        thread_id: activeDirect.id,
        body: directReplyText.trim(),
      });
      setDirectReplyText('');
      toast.success('Pesan pribadi terkirim ke siswa.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengirim pesan pribadi.'));
    }
  };

  const handleCreateVirtual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vcTopic.trim() || !vcClassId || !vcSubjectId || !vcSchedule.trim()) {
      toast.error('Mohon lengkapi topik, kelas, mata pelajaran, dan jadwal.');
      return;
    }
    try {
      await createVirtual.mutateAsync({
        class_id: vcClassId,
        subject_id: vcSubjectId,
        topic: vcTopic.trim(),
        scheduled_label: vcSchedule.trim(),
        meeting_url: vcMeetingUrl.trim() || undefined,
        material_name: vcMaterialName.trim() || undefined,
        status: 'Terjadwal',
      });
      toast.success('Sesi kelas virtual berhasil dijadwalkan dan disinkronkan ke Portal Siswa.');
      setShowVirtualForm(false);
      setVcTopic('');
      setVcSchedule('');
      setVcMeetingUrl('');
      setVcMaterialName('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membuat sesi kelas virtual.'));
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) {
      toast.error('Judul dan isi pengumuman wajib diisi.');
      return;
    }
    if (annTargetClassIds.length === 0) {
      toast.error('Pilih minimal satu kelas tujuan.');
      return;
    }
    try {
      await createAnnouncement.mutateAsync({
        title: annTitle.trim(),
        body: annContent.trim(),
        priority: annPriority,
        target_type: annTargetType,
        target_ids: annTargetClassIds,
      });
      toast.success('Pengumuman berhasil diterbitkan.');
      setShowAnnouncementForm(false);
      setAnnTitle('');
      setAnnContent('');
      setAnnTargetClassIds([]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menerbitkan pengumuman.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="guru-hero rounded-2xl p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-blue-100">
              <MessageSquare className="h-3.5 w-3.5" />
              Pusat Komunikasi &amp; Kelas Virtual
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              Forum Diskusi, Pesan Siswa &amp; Kelas Virtual
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-blue-100/90">
              Kelola diskusi kelas resmi, tanggapi pesan pribadi siswa, jadwalkan kelas tatap muka virtual,
              serta terbitkan pengumuman lintas Portal Siswa.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/guru/notifikasi"
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Bell className="h-4 w-4" />
              Kotak Notifikasi
            </Link>
            <button
              type="button"
              onClick={() => {
                setActiveTab('virtual');
                setShowVirtualForm(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-sm transition hover:bg-blue-50"
            >
              <Video className="h-4 w-4 text-blue-700" />
              + Jadwal Kelas Virtual
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('forum')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'forum'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          Forum Diskusi Kelas
          {openReportCount > 0 && (
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {openReportCount} laporan
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pesan')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'pesan'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="h-4 w-4" />
          Pesan Pribadi Siswa
          {unreadDirectCount > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {unreadDirectCount} baru
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('virtual')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'virtual'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Video className="h-4 w-4" />
          Kelas Virtual ({virtualClasses.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pengumuman')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'pengumuman'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          Pengumuman ({announcements.length})
        </button>
      </div>

      {/* TAB 1: FORUM DISKUSI */}
      {activeTab === 'forum' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Topik diskusi terhubung langsung ke Forum Kelas pada Portal Siswa.
            </p>
            <button
              type="button"
              onClick={() => setShowNewForumForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              {showNewForumForm ? 'Tutup Form Topik' : '+ Buat Topik Diskusi'}
            </button>
          </div>

          {showNewForumForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newForumClassId || !newForumTitle.trim() || !newForumBody.trim()) {
                  toast.error('Kelas, judul, dan isi topik diskusi wajib diisi.');
                  return;
                }
                try {
                  const created = await createDiscussion.mutateAsync({
                    class_id: newForumClassId,
                    subject_id: newForumSubjectId || undefined,
                    title: newForumTitle.trim(),
                    body: newForumBody.trim(),
                    is_pinned: newForumPinned,
                  });
                  if (created?.id) setSelectedThreadId(created.id);
                  setShowNewForumForm(false);
                  setNewForumTitle('');
                  setNewForumBody('');
                  setNewForumPinned(false);
                  toast.success('Topik forum diskusi berhasil diterbitkan ke Portal Siswa.');
                } catch (err) {
                  toast.error(getApiErrorMessage(err, 'Gagal menerbitkan topik forum.'));
                }
              }}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kelas Tujuan *</label>
                <select
                  value={newForumClassId}
                  onChange={(e) => setNewForumClassId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {teacherClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Mata Pelajaran (Opsional)</label>
                <select
                  value={newForumSubjectId}
                  onChange={(e) => setNewForumSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">Forum Umum Kelas</option>
                  {teacherSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Judul Topik Diskusi *</label>
                <input
                  type="text"
                  value={newForumTitle}
                  onChange={(e) => setNewForumTitle(e.target.value)}
                  placeholder="Contoh: Diskusi Persiapan UTS Bab 2"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Pertanyaan / Arahan Diskusi *</label>
                <textarea
                  rows={3}
                  value={newForumBody}
                  onChange={(e) => setNewForumBody(e.target.value)}
                  placeholder="Tuliskan arahan atau pertanyaan pemantik diskusi kelas..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex items-center justify-between md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newForumPinned}
                    onChange={(e) => setNewForumPinned(e.target.checked)}
                  />
                  Sematkan (Pin) di paling atas
                </label>
                <button
                  type="submit"
                  disabled={createDiscussion.isPending}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {createDiscussion.isPending ? 'Menerbitkan...' : 'Terbitkan Topik'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <input
                type="text"
                value={forumSearch}
                onChange={(e) => setForumSearch(e.target.value)}
                placeholder="Cari topik diskusi, kelas, mapel, atau nama siswa..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
            {loadingForum ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                Memuat daftar diskusi kelas...
              </div>
            ) : errorForum ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
                Gagal memuat forum diskusi. Periksa koneksi Anda.
              </div>
            ) : filteredDiscussions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada topik diskusi pada kelas yang Anda ampu.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredDiscussions.map((thread) => {
                  const selected = activeForum?.id === thread.id;
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => setSelectedThreadId(thread.id)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selected
                          ? 'border-blue-600 bg-blue-50/60 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {thread.class_name} · {thread.subject}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {thread.is_pinned && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                              <Pin className="h-3 w-3" /> Pin
                            </span>
                          )}
                          {thread.is_locked && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              <Lock className="h-3 w-3" /> Dikunci
                            </span>
                          )}
                          {thread.open_reports_count > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                              <Flag className="h-3 w-3" /> {thread.open_reports_count}
                            </span>
                          )}
                        </div>
                      </div>
                      <h3 className="mt-2 font-semibold text-slate-900">{thread.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{thread.body}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Oleh: {thread.author}</span>
                        <span>{thread.replies.length} balasan</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {activeForum ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{activeForum.class_name}</span>
                      <span>•</span>
                      <span>{activeForum.subject}</span>
                      <span>•</span>
                      <span>Oleh {activeForum.author}</span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{activeForum.title}</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleModerate(
                          activeForum.id,
                          { is_pinned: !activeForum.is_pinned },
                          activeForum.is_pinned ? 'Pin topik dilepas.' : 'Topik disematkan.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pin className="h-3.5 w-3.5" />
                      {activeForum.is_pinned ? 'Lepas Pin' : 'Sematkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleModerate(
                          activeForum.id,
                          { is_locked: !activeForum.is_locked },
                          activeForum.is_locked ? 'Diskusi dibuka kembali.' : 'Diskusi dikunci.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {activeForum.is_locked ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" /> Buka Diskusi
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" /> Kunci Diskusi
                        </>
                      )}
                    </button>
                    {activeForum.open_reports_count > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleModerate(
                            activeForum.id,
                            { resolve_reports: true },
                            'Laporan topik ditandai selesai.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" /> Selesaikan Laporan
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                  {activeForum.body}
                </div>

                {activeForum.reports.length > 0 && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                    <p className="text-xs font-bold text-rose-800">
                      Laporan Moderasi ({activeForum.reports.length})
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-rose-700">
                      {activeForum.reports.map((rep) => (
                        <li key={rep.id}>
                          • [{rep.status}] {rep.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Riwayat Balasan ({activeForum.replies.length})
                  </h3>
                  {activeForum.replies.length === 0 ? (
                    <p className="text-sm text-slate-500">Belum ada balasan.</p>
                  ) : (
                    activeForum.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`rounded-xl border p-3.5 text-sm ${
                          rep.is_official
                            ? 'border-blue-200 bg-blue-50/70'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {rep.author}
                            {rep.is_official && (
                              <span className="ml-2 rounded-full bg-blue-700 px-2 py-0.5 text-[10px] font-bold text-white">
                                Jawaban Resmi Guru
                              </span>
                            )}
                          </span>
                          <span className="text-slate-400">{rep.created_at ?? ''}</span>
                        </div>
                        <p className="mt-1.5 text-slate-700">{rep.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendForumReply} className="mt-5 border-t border-slate-100 pt-4">
                  <label
                    htmlFor="forum-reply-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tulis Balasan Resmi Guru
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <textarea
                      id="forum-reply-input"
                      rows={2}
                      value={forumReplyText}
                      onChange={(e) => setForumReplyText(e.target.value)}
                      disabled={activeForum.is_locked}
                      placeholder={
                        activeForum.is_locked
                          ? 'Topik dikunci. Buka diskusi terlebih dahulu untuk membalas.'
                          : 'Berikan klarifikasi materi atau jawaban resmi...'
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={
                        activeForum.is_locked ||
                        replyDiscussion.isPending ||
                        !forumReplyText.trim()
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      {replyDiscussion.isPending ? 'Mengirim...' : 'Kirim Balasan'}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                Pilih topik diskusi di sebelah kiri untuk membaca dan memberi balasan resmi.
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: PESAN PRIBADI SISWA */}
      {activeTab === 'pesan' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Pesan pribadi dua arah antara Guru/Wali Kelas dan Siswa pada kelas binaan Anda.
            </p>
            <button
              type="button"
              onClick={() => setShowNewDmForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              {showNewDmForm ? 'Tutup Form Pesan' : '+ Pesan Baru ke Siswa'}
            </button>
          </div>

          {showNewDmForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newDmStudentId || !newDmBody.trim()) {
                  toast.error('Pilih siswa tujuan dan tuliskan pesan.');
                  return;
                }
                try {
                  await replyDirect.mutateAsync({
                    student_id: newDmStudentId,
                    subject: newDmSubject.trim() || 'Pesan dari Guru',
                    body: newDmBody.trim(),
                  });
                  toast.success('Pesan pribadi terkirim ke Portal Siswa.');
                  setShowNewDmForm(false);
                  setNewDmSubject('');
                  setNewDmBody('');
                } catch (err) {
                  toast.error(getApiErrorMessage(err, 'Gagal mengirim pesan baru ke siswa.'));
                }
              }}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">Siswa Tujuan *</label>
                <select
                  value={newDmStudentId}
                  onChange={(e) => setNewDmStudentId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {messageRecipients.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} (NIS {st.nis} · {st.class_name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Subjek / Topik</label>
                <input
                  type="text"
                  value={newDmSubject}
                  onChange={(e) => setNewDmSubject(e.target.value)}
                  placeholder="Contoh: Bimbingan Tugas / Presensi"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Isi Pesan *</label>
                <textarea
                  rows={2}
                  value={newDmBody}
                  onChange={(e) => setNewDmBody(e.target.value)}
                  placeholder="Tuliskan pesan bimbingan atau pemberitahuan ke siswa..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end md:col-span-2">
                <button
                  type="submit"
                  disabled={replyDirect.isPending}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {replyDirect.isPending ? 'Mengirim...' : 'Kirim Pesan Baru'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-5">
              {loadingMessages ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                  Memuat pesan pribadi siswa...
                </div>
              ) : errorMessages ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
                  Gagal memuat kotak masuk pesan siswa.
                </div>
              ) : threads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  Belum ada percakapan pribadi. Klik &ldquo;+ Pesan Baru ke Siswa&rdquo; untuk memulai.
                </div>
              ) : (
                threads.map((thread) => {
                  const selected = activeDirect?.id === thread.id;
                  const lastMsg = thread.messages[thread.messages.length - 1];
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => {
                        setSelectedDirectId(thread.id);
                        if (thread.unread_by_staff) {
                          markMessageRead.mutate(thread.id);
                        }
                      }}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-blue-600 bg-blue-50/60 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{thread.student_name}</span>
                      {thread.unread_by_staff && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Belum Dibalas
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      NIS {thread.student_nis} · {thread.class_name} · {thread.subject}
                    </p>
                    {lastMsg && (
                      <p className="mt-2 line-clamp-1 text-xs text-slate-600">{lastMsg.body}</p>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {activeDirect ? (
              <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">{activeDirect.student_name}</h2>
                  <p className="text-xs text-slate-500">
                    {activeDirect.class_name} · Subjek: {activeDirect.subject}
                  </p>
                </div>

                <div className="my-4 max-h-96 flex-1 space-y-3 overflow-y-auto pr-1">
                  {activeDirect.messages.map((msg) => {
                    const isTeacher =
                      msg.sender_role === 'teacher' ||
                      msg.sender_role === 'staff' ||
                      msg.sender_role === 'bk';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isTeacher ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                            isTeacher
                              ? 'bg-slate-900 text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-3 text-[11px] opacity-75">
                            <span className="font-semibold">{msg.sender_name}</span>
                            <span>{msg.created_at ?? ''}</span>
                          </div>
                          <p className="whitespace-pre-line">{msg.body}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSendDirectReply} className="border-t border-slate-100 pt-4">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={directReplyText}
                      onChange={(e) => setDirectReplyText(e.target.value)}
                      placeholder={`Balas pesan ke ${activeDirect.student_name}...`}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={replyDirect.isPending || !directReplyText.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      {replyDirect.isPending ? 'Mengirim...' : 'Kirim Pesan'}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                Pilih percakapan siswa untuk melihat riwayat pesan dan membalas.
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* TAB 3: KELAS VIRTUAL */}
      {activeTab === 'virtual' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Jadwal Kelas Virtual</h2>
              <p className="text-xs text-slate-500">
                Sesi ini langsung tampil di Portal Siswa pada kelas &amp; mata pelajaran terkait.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowVirtualForm((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              {showVirtualForm ? 'Tutup Form' : 'Buat Sesi Kelas Virtual'}
            </button>
          </div>

          {showVirtualForm && (
            <form
              onSubmit={handleCreateVirtual}
              className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kelas Tujuan</label>
                <select
                  value={vcClassId}
                  onChange={(e) => setVcClassId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {teacherClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Mata Pelajaran</label>
                <select
                  value={vcSubjectId}
                  onChange={(e) => setVcSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">-- Pilih Mata Pelajaran --</option>
                  {teacherSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Topik Pertemuan</label>
                <input
                  type="text"
                  value={vcTopic}
                  onChange={(e) => setVcTopic(e.target.value)}
                  placeholder="Contoh: Pembahasan Kisi-Kisi UAS Bab 4"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Jadwal / Waktu</label>
                <input
                  type="text"
                  value={vcSchedule}
                  onChange={(e) => setVcSchedule(e.target.value)}
                  placeholder="Contoh: Jumat, 09.00 - 10.00 WIB"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tautan Meeting (Zoom / Google Meet)
                </label>
                <input
                  type="url"
                  value={vcMeetingUrl}
                  onChange={(e) => setVcMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/xxx-yyyy-zzz"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Slide / Materi Pendukung (Opsional)
                </label>
                <input
                  type="text"
                  value={vcMaterialName}
                  onChange={(e) => setVcMaterialName(e.target.value)}
                  placeholder="Contoh: Slide Persamaan Kuadrat.pdf"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowVirtualForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createVirtual.isPending}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {createVirtual.isPending ? 'Menyimpan...' : 'Simpan Jadwal Virtual'}
                </button>
              </div>
            </form>
          )}

          {loadingVirtual ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Memuat jadwal kelas virtual...
            </div>
          ) : errorVirtual ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
              Gagal memuat sesi kelas virtual.
            </div>
          ) : virtualClasses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada jadwal kelas virtual. Klik &ldquo;Buat Sesi Kelas Virtual&rdquo; di atas.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {virtualClasses.map((vc) => {
                const recDraft = recordingInputs[vc.id] ?? vc.recording_url ?? '';
                return (
                  <div
                    key={vc.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            vc.status === 'Berlangsung'
                              ? 'bg-emerald-100 text-emerald-800'
                              : vc.status === 'Selesai'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {vc.status}
                        </span>
                        <h3 className="mt-2 font-bold text-slate-900">{vc.topic}</h3>
                        <p className="text-xs text-slate-500">
                          {vc.school_class?.name ?? 'Kelas'} · {vc.subject?.name ?? 'Mapel'}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus sesi ${vc.topic}`}
                        onClick={async () => {
                          try {
                            await deleteVirtual.mutateAsync(vc.id);
                            toast.success('Sesi kelas virtual dihapus.');
                          } catch (err) {
                            toast.error(getApiErrorMessage(err, 'Gagal menghapus sesi.'));
                          }
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p>Waktu: {vc.scheduled_label}</p>
                      {vc.material_name && <p>Materi: {vc.material_name}</p>}
                      {safeExternalUrl(vc.meeting_url) && (
                        <a
                          href={safeExternalUrl(vc.meeting_url)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                        >
                          Buka Tautan Meeting <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {vc.status !== 'Berlangsung' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateVirtual.mutate(
                              { id: vc.id, status: 'Berlangsung' },
                              {
                                onSuccess: () => toast.success('Sesi dimulai (Berlangsung).'),
                              }
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Mulai Sesi
                        </button>
                      )}
                      {vc.status !== 'Selesai' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateVirtual.mutate(
                              { id: vc.id, status: 'Selesai' },
                              {
                                onSuccess: () => toast.success('Sesi ditandai selesai.'),
                              }
                            )
                          }
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Tandai Selesai
                        </button>
                      )}
                    </div>

                    <div className="mt-3 flex gap-2">
                      <input
                        type="url"
                        value={recDraft}
                        onChange={(e) =>
                          setRecordingInputs((prev) => ({ ...prev, [vc.id]: e.target.value }))
                        }
                        placeholder="URL rekaman sesi (opsional)..."
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateVirtual.mutate(
                            { id: vc.id, recording_url: recDraft },
                            {
                              onSuccess: () => toast.success('Tautan rekaman disimpan.'),
                            }
                          )
                        }
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Simpan Rekaman
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PENGUMUMAN */}
      {activeTab === 'pengumuman' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Pengumuman Sekolah &amp; Kelas</h2>
              <p className="text-xs text-slate-500">
                Terbitkan pengumuman penting untuk siswa di kelas binaan Anda atau seluruh sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAnnouncementForm((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              {showAnnouncementForm ? 'Tutup Form' : '+ Terbitkan Pengumuman'}
            </button>
          </div>

          {showAnnouncementForm && (
            <form
              onSubmit={handleCreateAnnouncement}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Judul Pengumuman
                  </label>
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Contoh: Persiapan Praktikum Kimia Pekan Depan"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Prioritas</label>
                    <select
                      value={annPriority}
                      onChange={(e) =>
                        setAnnPriority(e.target.value as 'low' | 'normal' | 'high' | 'urgent')
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="low">Rendah</option>
                      <option value="normal">Normal</option>
                      <option value="high">Penting</option>
                      <option value="urgent">Darurat</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Target</label>
                    <input
                      type="text"
                      readOnly
                      value="Kelas Binaan / Ampuan"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    />
                  </div>
                </div>
              </div>

              {annTargetType === 'kelas' && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700">Pilih Kelas Tujuan</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {teacherClasses.map((cls) => {
                      const checked = annTargetClassIds.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                            checked
                              ? 'border-blue-600 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAnnTargetClassIds((prev) =>
                                prev.includes(cls.id)
                                  ? prev.filter((id) => id !== cls.id)
                                  : [...prev, cls.id]
                              )
                            }
                          />
                          {cls.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">Isi Pengumuman</label>
                <textarea
                  rows={3}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Tuliskan instruksi lengkap untuk siswa..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAnnouncementForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createAnnouncement.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {createAnnouncement.isPending ? 'Menerbitkan...' : 'Terbitkan Pengumuman'}
                </button>
              </div>
            </form>
          )}

          {loadingAnnouncements ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Memuat pengumuman...
            </div>
          ) : announcements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada pengumuman yang diterbitkan.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {announcements.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700">
                      {item.priority || 'normal'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {item.published_at || item.publish_at || ''}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.body || item.content || ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
