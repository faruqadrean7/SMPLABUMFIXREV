'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BookOpen, Edit3, Save, X } from 'lucide-react';
import {
  TeacherCurriculumPlanItem,
  useTeacherCurriculumPlans,
  useUpsertCurriculumPlan,
} from '@/features/portal/guru/teacher-lms-portal-api';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { toast } from 'sonner';

export default function GuruMapelPage() {
  const { data: plans = [], isLoading, isError, refetch } = useTeacherCurriculumPlans();
  const upsertPlan = useUpsertCurriculumPlan();

  const [editingItem, setEditingItem] = useState<TeacherCurriculumPlanItem | null>(null);
  const [cpText, setCpText] = useState('');
  const [tpText, setTpText] = useState('');
  const [planSummary, setPlanSummary] = useState('');

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingSpinner label="Memuat mata pelajaran & perangkat CP/TP..." />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-16">
        <ErrorState message="Gagal memuat daftar mata pelajaran." onRetry={() => refetch()} />
      </div>
    );
  }

  const openEditor = (item: TeacherCurriculumPlanItem) => {
    setEditingItem(item);
    setCpText(item.cp_summary || '');
    setTpText((item.tp_items || []).join('\n'));
    setPlanSummary(item.plan_summary || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await upsertPlan.mutateAsync({
        subject_id: editingItem.subject_id,
        cp_summary: cpText.trim(),
        tp_items: tpText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        plan_summary: planSummary.trim(),
      });
      toast.success(`CP & TP untuk ${editingItem.subject_name} berhasil disimpan!`);
      setEditingItem(null);
    } catch {
      toast.error('Gagal menyimpan CP & TP mata pelajaran.');
    }
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="portal-card p-5">
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-blue-800" />
          <span>Mata Pelajaran &amp; Capaian Pembelajaran (CP / TP)</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Data relasi mata pelajaran dan kelas bersumber dari Penugasan Mengajar &amp; Modul Akademik.
        </p>
      </div>

      {plans.length === 0 ? (
        <EmptyState
          title="Belum ada mata pelajaran ditugaskan"
          description="Admin Akademik menetapkan penugasan mata pelajaran per rombel pada tahun ajaran aktif."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((mp) => (
            <div key={mp.subject_id} className="portal-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold text-slate-900">{mp.subject_name}</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold guru-pill-blue">
                    Kelas: {mp.classes.map((c) => c.name).join(', ') || '-'}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                  <p className="font-extrabold text-blue-900">Capaian Pembelajaran (CP)</p>
                  <p className="text-slate-700 leading-relaxed">
                    {mp.cp_summary || 'Belum diisi. Klik Sunting CP/TP untuk melengkapi ringkasan capaian.'}
                  </p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-extrabold text-slate-800">Tujuan Pembelajaran (TP):</p>
                  {mp.tp_items.length === 0 ? (
                    <p className="text-slate-500 italic">Belum ada daftar TP tersimpan.</p>
                  ) : (
                    <ul className="list-disc pl-5 space-y-1 text-slate-700">
                      {mp.tp_items.map((tp, idx) => (
                        <li key={idx}>{tp}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {mp.plan_summary && (
                  <p className="text-[11px] text-slate-500">Rencana Pembelajaran: {mp.plan_summary}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEditor(mp)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Sunting CP / TP</span>
                </button>
                <Link
                  href="/portal/guru/materi"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  Kelola Materi Bab
                </Link>
                <Link
                  href="/portal/guru/ujian"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  Lihat Bank Soal
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-sm text-slate-900">
                Sunting CP &amp; TP — {editingItem.subject_name}
              </h3>
              <button type="button" onClick={() => setEditingItem(null)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Capaian Pembelajaran (CP)</label>
              <textarea
                rows={3}
                value={cpText}
                onChange={(e) => setCpText(e.target.value)}
                placeholder="Ringkasan Capaian Pembelajaran fase semester ini..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Tujuan Pembelajaran (satu TP per baris)</label>
              <textarea
                rows={4}
                value={tpText}
                onChange={(e) => setTpText(e.target.value)}
                placeholder="Menjelaskan konsep dasar...&#10;Menerapkan rumus pada pemecahan masalah..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Ringkasan Rencana / Alokasi JP</label>
              <input
                type="text"
                value={planSummary}
                onChange={(e) => setPlanSummary(e.target.value)}
                placeholder="Contoh: 16 minggu aktif · 4 JP/minggu · 4 Modul Bab"
                className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingItem(null)} className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Batal
              </button>
              <button
                type="submit"
                disabled={upsertPlan.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-900 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{upsertPlan.isPending ? 'Menyimpan...' : 'Simpan CP / TP'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
