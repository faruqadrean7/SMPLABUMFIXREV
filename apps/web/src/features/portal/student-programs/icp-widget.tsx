'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Globe,
  Award,
  ChevronRight,
  BookOpen,
  Sparkles,
  Calendar,
  ClipboardList,
  Target,
} from 'lucide-react';
import { IcpProfileData } from '@/lib/use-student-data';
import { ProgramMaterialsCard } from './program-materials-card';
import { ProgramTargetsCard } from './program-targets-card';
import { ProgramTasksCard } from './program-tasks-card';

interface IcpWidgetProps {
  profile?: IcpProfileData | Record<string, any>;
}

export function IcpWidget({ profile }: IcpWidgetProps) {
  const [activeTab, setActiveTab] = useState<'ringkasan' | 'materi' | 'tugas' | 'target'>(
    'ringkasan'
  );

  // Anti-fabrikasi (AGENTS.md 6.2/9): tanpa data API, tampilkan state kosong jujur,
  // JANGAN mengarang skor checkpoint, kosakata, atau candidate ID.
  const readiness = profile?.checkpoint_readiness ?? null;
  const specialSubjects = Array.isArray(profile?.special_subjects) && profile.special_subjects.length > 0
    ? profile.special_subjects
    : readiness
    ? ['English', 'Mathematics', 'Science'].map((subject) => ({
        subject,
        checkpoint_score: readiness[subject]?.score ?? null,
        target_score: readiness[subject]?.target ?? 6.0,
        status: readiness[subject]?.status ?? null,
        academic_score: null,
        letter_grade: null,
      }))
    : [];
  const hasSpecialSubjects = specialSubjects.some(
    (s: any) => s.checkpoint_score !== null && s.checkpoint_score !== undefined || s.academic_score !== null && s.academic_score !== undefined
  );

  const vocab = profile?.vocab_of_day ?? null;

  const candidateId = profile?.cambridge_candidate_id ?? null;

  return (
    <div className="bg-white border border-blue-200 rounded-xl p-4 sm:p-5 shadow-xs relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-bl-full -z-0 opacity-70 pointer-events-none" />

      {/* Header bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-blue-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">
              Cambridge Checkpoint &amp; Global Learning
            </h2>
            <p className="text-[11px] text-slate-500">
              International Class Program{candidateId ? ` • Candidate: ${candidateId}` : ''}
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1 bg-blue-50/80 p-1 rounded-lg border border-blue-200/70 text-xs font-bold">
          <button
            onClick={() => setActiveTab('ringkasan')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              activeTab === 'ringkasan'
                ? 'bg-blue-900 text-white shadow-2xs'
                : 'text-blue-900 hover:bg-blue-100/70'
            }`}
          >
            Ringkasan
          </button>
          <button
            onClick={() => setActiveTab('materi')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
              activeTab === 'materi'
                ? 'bg-blue-900 text-white shadow-2xs'
                : 'text-blue-900 hover:bg-blue-100/70'
            }`}
          >
            <BookOpen className="w-3 h-3" /> Past Papers
          </button>
          <button
            onClick={() => setActiveTab('tugas')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
              activeTab === 'tugas'
                ? 'bg-blue-900 text-white shadow-2xs'
                : 'text-blue-900 hover:bg-blue-100/70'
            }`}
          >
            <ClipboardList className="w-3 h-3" /> Tasks
          </button>
          <button
            onClick={() => setActiveTab('target')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
              activeTab === 'target'
                ? 'bg-blue-900 text-white shadow-2xs'
                : 'text-blue-900 hover:bg-blue-100/70'
            }`}
          >
            <Target className="w-3 h-3" /> Targets
          </button>
        </div>

        <Link
          href="/siswa/cambridge"
          className="text-xs font-bold text-blue-900 hover:text-blue-950 inline-flex items-center gap-1 hover:underline"
        >
          Lihat Portofolio <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Main Tab Content */}
      <div className="relative z-10 mt-3.5">
        {activeTab === 'ringkasan' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {/* Mapel Khusus ICP: English, Mathematics, Science */}
            <div className="md:col-span-7">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wide">
                  Mapel Khusus ICP (English, Mathematics, Science)
                </span>
                <span className="text-[10px] font-semibold text-slate-500">Cambridge Track</span>
              </div>
              {hasSpecialSubjects ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {specialSubjects.map((item: any) => (
                    <div
                      key={item.subject}
                      className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/80 flex flex-col justify-between"
                    >
                      <div>
                        <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wide">
                          {item.subject}
                        </span>
                        <div className="mt-1.5 text-xl font-black text-slate-900">
                          {item.checkpoint_score ?? '-'}
                          <span className="text-[11px] text-slate-400 font-normal"> / {item.target_score ?? 6.0}</span>
                        </div>
                        {typeof item.academic_score === 'number' && (
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Nilai Akademik: <strong>{item.academic_score}</strong> ({item.letter_grade ?? '-'})
                          </p>
                        )}
                      </div>
                      <div className="mt-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-blue-900 border border-blue-200 shadow-2xs">
                          {item.status ?? 'Aktif'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full p-4 rounded-xl bg-blue-50/40 border border-dashed border-blue-200 flex items-center justify-center text-center">
                  <p className="text-xs text-slate-500">
                    Belum Ada Data Nilai Mapel Khusus ICP (English, Mathematics, Science)
                  </p>
                </div>
              )}
            </div>

            {/* Vocab of the Day */}
            <div className="md:col-span-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              {vocab ? (
                <>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Vocabulary of the Day
                      </span>
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <h3 className="text-base font-extrabold text-blue-900">{vocab.word}</h3>
                      {vocab.phonetic && (
                        <span className="text-[11px] font-mono text-slate-500">{vocab.phonetic}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {vocab.definition}
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                    <span>{vocab.subject}</span>
                    <span className="text-[10px] text-blue-800 font-semibold">Active Daily</span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-4">
                  <Sparkles className="w-4 h-4 text-slate-300 mb-1.5" />
                  <p className="text-xs text-slate-500">Belum ada kosakata hari ini</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'materi' && (
          <ProgramMaterialsCard
            programType="icp"
            title="Past Papers & Revision Notes"
            subtitle="Materi silabus Cambridge Lower Secondary (English, Math, Science)"
            limit={3}
            showAllHref="/siswa/cambridge"
            className="border-none p-0 shadow-none"
          />
        )}

        {activeTab === 'tugas' && (
          <ProgramTasksCard
            programType="icp"
            title="Cambridge Practice Tasks & Essays"
            subtitle="Kumpulkan lembar latihan mandiri, mini project, atau essay bahasa Inggris"
            limit={3}
            showAllHref="/siswa/cambridge"
            className="border-none p-0 shadow-none"
          />
        )}

        {activeTab === 'target' && (
          <ProgramTargetsCard
            programType="icp"
            title="Target Band Score Checkpoint"
            subtitle="Target capaian band score (0 - 6.0) untuk persiapan ujian kelulusan Cambridge"
            limit={3}
            showAllHref="/siswa/cambridge"
            className="border-none p-0 shadow-none"
          />
        )}
      </div>
    </div>
  );
}
