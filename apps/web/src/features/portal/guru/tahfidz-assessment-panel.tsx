'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Save,
  AlertCircle,
  RefreshCw,
  Award,
  X,
} from 'lucide-react';
import {
  useTeacherTahfidzStudents,
  useTeacherTahfidzRecords,
  useCreateTahfidzRecord,
  useUpdateTahfidzRecord,
  useDeleteTahfidzRecord,
  useUpsertTahfidzProfile,
  TeacherTahfidzRecordItem,
} from '@/lib/use-teacher-program-data';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { resolveTahfidzPredicateBadge } from '@/components/shared/tahfidz-records-view';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

interface TahfidzAssessmentPanelProps {
  searchQuery?: string;
}

function previewTahfidzPredicate(score: number): string {
  if (score >= 90) return 'Mumtaz';
  if (score >= 80) return 'Jayyid Jiddan';
  if (score >= 75) return 'Jayyid';
  return 'Perlu Pendampingan';
}

export function TahfidzAssessmentPanel({ searchQuery = '' }: TahfidzAssessmentPanelProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('all');

  const studentsQuery = useTeacherTahfidzStudents();
  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data]);

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [selectedStudentId, students]);

  const activeStudent = students.find((s) => s.id === selectedStudentId) ?? null;

  // Profile Target Juz & Semester Summary states
  const [targetJuz, setTargetJuz] = useState<string>('5');
  const [currentJuz, setCurrentJuz] = useState<string>('0');
  const [progressSummary, setProgressSummary] = useState<string>('');

  useEffect(() => {
    if (activeStudent) {
      setTargetJuz(String(activeStudent.profile?.target_juz ?? 5));
      setCurrentJuz(String(activeStudent.profile?.current_juz ?? 0));
      setProgressSummary(activeStudent.profile?.progress_summary ?? '');
    }
  }, [activeStudent]);

  const recordsQuery = useTeacherTahfidzRecords({
    student_id: selectedStudentId || undefined,
    assessment_type: filterType !== 'all' ? filterType : undefined,
    q: searchQuery || undefined,
    per_page: 50,
  });

  const createMutation = useCreateTahfidzRecord();
  const updateMutation = useUpdateTahfidzRecord();
  const deleteMutation = useDeleteTahfidzRecord();
  const profileMutation = useUpsertTahfidzProfile();

  // Modal Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TeacherTahfidzRecordItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeacherTahfidzRecordItem | null>(null);

  const [juzNumber, setJuzNumber] = useState<number>(30);
  const [surahName, setSurahName] = useState<string>('');
  const [ayahRange, setAyahRange] = useState<string>('Utuh');
  const [assessmentType, setAssessmentType] = useState<'setoran' | 'murajaah' | 'tasmi'>('tasmi');
  const [score, setScore] = useState<number>(90);
  const [assessedAt, setAssessedAt] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [progressNote, setProgressNote] = useState<string>('');

  const handleOpenCreate = () => {
    setEditingRecord(null);
    setJuzNumber(30);
    setSurahName('');
    setAyahRange('Utuh');
    setAssessmentType('tasmi');
    setScore(90);
    setAssessedAt(new Date().toISOString().slice(0, 10));
    setProgressNote('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: TeacherTahfidzRecordItem) => {
    setEditingRecord(rec);
    setJuzNumber(rec.juz_number);
    setSurahName(rec.surah_name);
    setAyahRange(rec.ayah_range ?? '');
    setAssessmentType((rec.assessment_type as 'setoran' | 'murajaah' | 'tasmi') || 'setoran');
    setScore(rec.score);
    setAssessedAt(rec.assessed_at?.slice(0, 10) || new Date().toISOString().slice(0, 10));
    setProgressNote(rec.progress_note ?? '');
    setIsModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    try {
      await profileMutation.mutateAsync({
        studentId: selectedStudentId,
        payload: {
          target_juz: Number(targetJuz) || 0,
          current_juz: Number(currentJuz) || 0,
          progress_summary: progressSummary.trim() || undefined,
        },
      });
      toast.success('Target Juz dan catatan progres hafalan semester berhasil disimpan.');
    } catch {
      toast.error('Gagal menyimpan ringkasan progres Tahfidz.');
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !surahName.trim()) {
      toast.error('Siswa dan nama surah wajib diisi.');
      return;
    }

    try {
      if (editingRecord) {
        await updateMutation.mutateAsync({
          id: editingRecord.id,
          payload: {
            juz_number: Number(juzNumber),
            surah_name: surahName.trim(),
            ayah_range: ayahRange.trim() || undefined,
            assessment_type: assessmentType,
            score: Number(score),
            progress_note: progressNote.trim() || undefined,
            assessed_at: assessedAt || undefined,
          },
        });
        toast.success('Penilaian hafalan surah berhasil diperbarui.');
      } else {
        await createMutation.mutateAsync({
          student_id: selectedStudentId,
          juz_number: Number(juzNumber),
          surah_name: surahName.trim(),
          ayah_range: ayahRange.trim() || undefined,
          assessment_type: assessmentType,
          score: Number(score),
          progress_note: progressNote.trim() || undefined,
          assessed_at: assessedAt || undefined,
        });
        toast.success('Penilaian hafalan surah berhasil disimpan.');
      }
      setIsModalOpen(false);
    } catch {
      toast.error('Gagal menyimpan penilaian surah. Periksa cakupan binaan atau nilai.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success('Penilaian surah berhasil dihapus.');
      setDeleteTarget(null);
    } catch {
      toast.error('Gagal menghapus penilaian surah.');
    }
  };

  const records = recordsQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      {/* Pemilih Siswa & Ringkasan Progres Semester */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Penilaian Tahfidz Per Surah &amp; Progres Hafalan
            </h2>
            <p className="text-[11px] text-slate-500">
              Nilai per surah (0&ndash;100: Mumtaz &ge;90, Jayyid Jiddan 80&ndash;89, Jayyid 75&ndash;79, Perlu Pendampingan &lt;75) terhubung langsung ke E-Rapor Semester.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            disabled={!selectedStudentId}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Nilai Surah
          </button>
        </div>

        {studentsQuery.isLoading ? (
          <div className="h-20 bg-slate-100 rounded-lg animate-pulse" />
        ) : studentsQuery.isError ? (
          <div className="p-4 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" /> Gagal memuat daftar siswa Tahfidz.
            </span>
            <button
              type="button"
              onClick={() => studentsQuery.refetch()}
              className="px-2.5 py-1 rounded bg-white border border-rose-200 font-bold cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            Belum ada siswa terdaftar pada kelas/jalur Tahfidz di bawah binaan Anda.
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end bg-slate-50/70 p-3.5 rounded-xl border border-slate-200">
            <div className="lg:col-span-4">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Siswa Program Tahfidz
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                aria-label="Pilih Siswa Tahfidz"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.nis}) &bull; {s.class_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Target Juz
              </label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.5"
                value={targetJuz}
                onChange={(e) => setTargetJuz(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Capaian Juz
              </label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.5"
                value={currentJuz}
                onChange={(e) => setCurrentJuz(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Catatan Progres Hafalan Semester
              </label>
              <input
                type="text"
                value={progressSummary}
                onChange={(e) => setProgressSummary(e.target.value)}
                placeholder="Catatan kelancaran, tajwid, adab halaqah..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
              />
            </div>

            <div className="lg:col-span-1 flex justify-end">
              <button
                type="submit"
                disabled={profileMutation.isPending || !selectedStudentId}
                className="w-full px-3 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                title="Simpan Target & Catatan Progres"
              >
                <Save className="w-3.5 h-3.5" /> Simpan
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Daftar Nilai Per Surah */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-700" />
            Riwayat Penilaian Per Surah
          </h3>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
          >
            <option value="all">Semua Jenis Penilaian</option>
            <option value="tasmi">Tasmi&apos;</option>
            <option value="setoran">Setoran Baru</option>
            <option value="murajaah">Murajaah</option>
          </select>
        </div>

        {recordsQuery.isLoading ? (
          <div className="space-y-2 py-4">
            <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : recordsQuery.isError ? (
          <div className="py-6 text-center rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700 space-y-2">
            <p className="font-bold">Gagal memuat riwayat nilai surah</p>
            <button
              type="button"
              onClick={() => recordsQuery.refetch()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-white border border-rose-200 font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Coba Lagi
            </button>
          </div>
        ) : records.length === 0 ? (
          <div className="py-10 text-center rounded-lg border border-dashed border-slate-200">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
            <p className="text-xs font-bold text-slate-700">Belum Ada Penilaian Surah</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Klik &ldquo;Tambah Nilai Surah&rdquo; untuk mencatat nilai setoran, murajaah, atau tasmi&apos; siswa ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-bold">Siswa</th>
                  <th className="py-2 px-2 font-bold">Juz &amp; Surah</th>
                  <th className="py-2 px-2 font-bold">Jenis</th>
                  <th className="py-2 px-2 font-bold text-center">Nilai</th>
                  <th className="py-2 px-2 font-bold text-center">Predikat</th>
                  <th className="py-2 px-2 font-bold">Catatan Progres Hafalan</th>
                  <th className="py-2 px-2 font-bold">Tanggal</th>
                  <th className="py-2 pl-2 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {rec.student?.full_name || '-'}
                      <span className="block text-[10px] font-normal text-slate-500">
                        {rec.student?.nis || ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      <span className="font-bold text-slate-900">{rec.surah_name}</span>
                      {rec.ayah_range && (
                        <span className="text-slate-500"> ({rec.ayah_range})</span>
                      )}
                      <span className="block text-[10px] text-slate-500">Juz {rec.juz_number}</span>
                    </td>
                    <td className="py-2.5 px-2 capitalize text-slate-700">{rec.assessment_type}</td>
                    <td className="py-2.5 px-2 text-center font-extrabold text-slate-900">
                      {rec.score}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                          resolveTahfidzPredicateBadge(rec.score)
                        )}
                      >
                        {rec.predicate}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-slate-700 max-w-xs">
                      {rec.progress_note || '-'}
                    </td>
                    <td className="py-2.5 px-2 text-[11px] text-slate-500 whitespace-nowrap">
                      {rec.assessed_at}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(rec)}
                        className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                        title="Edit Nilai Surah"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rec)}
                        className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        title="Hapus Nilai Surah"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Nilai Surah */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-labelledby="tahfidz-record-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 id="tahfidz-record-modal-title" className="text-sm font-extrabold text-slate-900">
                  {editingRecord ? 'Edit Penilaian Surah Tahfidz' : 'Tambah Penilaian Surah Tahfidz'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeStudent ? `${activeStudent.full_name} (${activeStudent.class_name})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Juz (1&ndash;30) *</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={juzNumber}
                    onChange={(e) => setJuzNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Jenis Penilaian *</label>
                  <select
                    value={assessmentType}
                    onChange={(e) => setAssessmentType(e.target.value as 'setoran' | 'murajaah' | 'tasmi')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                  >
                    <option value="tasmi">Tasmi&apos; (Ujian)</option>
                    <option value="setoran">Setoran Baru</option>
                    <option value="murajaah">Murajaah</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Surah *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: An-Naba"
                    value={surahName}
                    onChange={(e) => setSurahName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rentang Ayat / Keterangan</label>
                  <input
                    type="text"
                    placeholder="Contoh: Utuh atau 1-40"
                    value={ayahRange}
                    onChange={(e) => setAyahRange(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nilai (0&ndash;100) * &rarr;{' '}
                    <span className="text-emerald-800">{previewTahfidzPredicate(Number(score) || 0)}</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    required
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Penilaian</label>
                  <input
                    type="date"
                    value={assessedAt}
                    onChange={(e) => setAssessedAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Progres Hafalan (Tajwid, Kelancaran, Makhraj)
                </label>
                <textarea
                  rows={3}
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Contoh: Hafalan lancar dan mutqin, perhatikan bacaan ikhfa di ayat 14."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-900 cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending || updateMutation.isPending ? 'Menyimpan...' : 'Simpan Nilai Surah'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Penilaian Surah"
        description="Penilaian hafalan surah ini akan dihapus dari riwayat & perhitungan E-Rapor draf berikutnya."
        affectedItemName={deleteTarget ? `${deleteTarget.surah_name} (${deleteTarget.score})` : undefined}
        confirmLabel="Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
