'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  FlaticonBook,
  FlaticonGlobe,
  FlaticonInclusion,
  FlaticonQuran,
} from '@/components/ui/FlaticonIcons';
import {
  ACADEMIC_PROGRAMS,
  type AcademicProgramDetail,
  type AcademicProgramSlug,
} from '@/features/public-site/content/academic';
import type { PublicSpmbSchedule } from '@/features/ppdb/public/spmb-timeline-card';

function ProgramIcon({ slug, size = 26 }: { slug: AcademicProgramSlug; size?: number }) {
  if (slug === 'reguler') return <FlaticonBook size={size} />;
  if (slug === 'icp') return <FlaticonGlobe size={size} />;
  if (slug === 'tahfiz') return <FlaticonQuran size={size} />;
  return <FlaticonInclusion size={size} />;
}

export function AcademicProgramDetailView({ program }: { program: AcademicProgramDetail }) {
  const { data: spmbSchedule } = useQuery<PublicSpmbSchedule | null>({
    queryKey: ['ppdb-public-schedule'],
    queryFn: async () => {
      const res = await fetch('/api/v1/public/ppdb/schedule', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });

  const liveQuota = spmbSchedule?.program_quotas_summary?.find(
    (item) => item.code === program.ppdbCode
  );
  const liveTrackCard = spmbSchedule?.track_cards?.find(
    (item) => item.code?.toLowerCase() === program.ppdbCode
  );

  const rombelText =
    liveQuota && liveQuota.rombel_count > 0
      ? `${liveQuota.rombel_count} Kelas Rombel`
      : program.quotaSummary.rombelLabel;
  const quotaText =
    liveQuota && liveQuota.student_quota > 0
      ? `${liveQuota.student_quota} Murid${
          liveQuota.remaining_quota !== null ? ` (Sisa ${liveQuota.remaining_quota} kursi)` : ''
        }`
      : liveTrackCard?.quota_label?.replace(/siswa/gi, 'Murid') || program.quotaSummary.quotaLabel;

  const otherPrograms = ACADEMIC_PROGRAMS.filter((item) => item.slug !== program.slug);

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none bg-white">
      {/* 1. HERO LAMAN PROGRAM */}
      <section
        aria-labelledby="program-detail-heading"
        className="relative bg-[#062940] text-white overflow-hidden border-b border-white/10 w-full"
      >
        <div className="relative w-full min-h-0 lg:min-h-[420px] flex flex-col lg:flex-row lg:items-center">
          <div className="hidden lg:block absolute inset-y-0 right-0 w-[56%] xl:w-[60%] overflow-hidden pointer-events-none select-none">
            <div className="relative w-full h-full">
              <Image
                src={program.imageSrc}
                alt={program.imageAlt}
                fill
                priority
                unoptimized
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#062940] via-[#062940]/85 via-15% to-transparent to-55%"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="relative z-10 w-full lg:w-[50%] px-4 sm:px-8 lg:px-12 xl:px-16 pt-8 pb-8 lg:py-14">
            <div className="max-w-2xl space-y-4">
              <nav aria-label="Navigasi Halaman">
                <ol className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                  <li>
                    <Link href="/" className="hover:text-white transition-colors">
                      Beranda
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-white/40">
                    &gt;
                  </li>
                  <li>
                    <Link href="/akademik" className="hover:text-white transition-colors">
                      Akademik &amp; Program
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-white/40">
                    &gt;
                  </li>
                  <li aria-current="page" className="font-semibold text-white">
                    {program.shortName}
                  </li>
                </ol>
              </nav>

              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3.5 py-1 text-xs font-semibold text-[#F4E2BD]">
                <span>{program.badge}</span>
                <span aria-hidden="true">&bull;</span>
                <span>{program.category}</span>
              </div>

              <h1
                id="program-detail-heading"
                className="font-pub-heading text-3xl sm:text-4xl lg:text-[42px] font-bold text-white tracking-tight leading-[1.15]"
              >
                {program.name}
              </h1>

              <p className="text-sm sm:text-base font-semibold text-[#F4E2BD]">
                {program.tagline}
              </p>

              <p className="text-white/85 text-xs sm:text-sm leading-relaxed max-w-xl">
                {program.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={`/ppdb/daftar?program=${encodeURIComponent(program.ppdbCode)}`}
                  className="inline-flex items-center gap-2 bg-[#C89332] hover:bg-[#B57C23] text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-xs transition-all"
                >
                  <span>Daftar {program.shortName} (SPMB)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/akademik"
                  className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Semua Program</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:hidden relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
            <Image
              src={program.imageSrc}
              alt={program.imageAlt}
              fill
              priority
              unoptimized
              sizes="100vw"
              className="object-cover object-center"
            />
            <div
              className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#062940] to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* 2. PENJELASAN RINCI & RINGKASAN JALUR SPMB */}
      <section aria-labelledby="overview-heading" className="py-12 sm:py-16 bg-white border-b border-slate-200/80">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#FAF8F5] border border-slate-200 flex items-center justify-center shrink-0">
                  <ProgramIcon slug={program.slug} size={26} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A6B82] block">
                    PENJELASAN RINCI PROGRAM
                  </span>
                  <h2
                    id="overview-heading"
                    className="font-pub-heading text-2xl sm:text-3xl font-bold text-[#062940]"
                  >
                    Mengenal Lebih Dekat {program.shortName}
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                {program.overviewParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <aside className="lg:col-span-4 rounded-2xl border border-[#C8DFEE] bg-[#F5FAFD] p-6 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2 text-[#062940]">
                <Users className="w-5 h-5 text-[#0A3D62]" aria-hidden="true" />
                <h3 className="font-pub-heading font-bold text-base">
                  Ringkasan Jalur SPMB
                </h3>
              </div>

              <dl className="space-y-3 text-xs">
                <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Nama Jalur Program
                  </dt>
                  <dd className="mt-1 font-bold text-sm text-[#062940]">{program.name}</dd>
                </div>
                <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Kapasitas Rombel &amp; Kuota Murid
                  </dt>
                  <dd className="mt-1 font-bold text-sm text-[#0A3D62]">
                    {rombelText} &bull; {quotaText}
                  </dd>
                </div>
                <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Pilar Fokus Utama
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-700">{program.focusPillars}</dd>
                </div>
              </dl>

              <p className="text-[11px] text-slate-600 leading-relaxed">
                {program.quotaSummary.note}
              </p>

              <div className="pt-1 space-y-2">
                <Link
                  href={`/ppdb/daftar?program=${encodeURIComponent(program.ppdbCode)}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#062940] hover:bg-[#0A3D62] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors"
                >
                  <span>Daftar {program.shortName}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/ppdb"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-[#062940] transition-colors"
                >
                  <span>Lihat Alur &amp; Jadwal SPMB</span>
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 3. KEUNGGULAN & PROGRAM KHAS */}
      <section aria-labelledby="highlights-heading" className="py-12 sm:py-16 bg-[#FAF8F5] border-b border-slate-200/80">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="max-w-3xl mb-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A6B82] block">
              KURIKULUM &amp; KEGIATAN KHAS
            </span>
            <h2
              id="highlights-heading"
              className="font-pub-heading text-2xl sm:text-3xl font-bold text-[#062940] mt-1"
            >
              Keunggulan &amp; Program Unggulan {program.shortName}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {program.curriculumHighlights.map((item, idx) => (
              <div
                key={item.title}
                className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-xl bg-[#062940] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </div>
                <div>
                  <h3 className="font-pub-heading font-bold text-base text-[#062940] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[#C89332]" aria-hidden="true" />
              <h3 className="font-pub-heading font-bold text-base text-[#062940]">
                Karakteristik Kunci Pembelajaran
              </h3>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700">
              {program.keyFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#1E7A46] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. EVALUASI & CAPAIAN LULUSAN */}
      <section aria-labelledby="outcomes-heading" className="py-12 sm:py-16 bg-white border-b border-slate-200/80">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <h2 id="outcomes-heading" className="sr-only">
            Sistem Evaluasi dan Capaian Kompetensi Murid
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#062940] text-white p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2.5">
                <ClipboardCheck className="w-5 h-5 text-[#F4E2BD]" aria-hidden="true" />
                <h3 className="font-pub-heading text-xl font-bold">
                  Sistem Evaluasi &amp; Pelaporan Belajar
                </h3>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-white/85">
                {program.evaluationPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F4E2BD] shrink-0 mt-2" />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] border border-slate-200 p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-[#C89332]" aria-hidden="true" />
                <h3 className="font-pub-heading text-xl font-bold text-[#062940]">
                  Capaian &amp; Profil Kompetensi Murid
                </h3>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-slate-700">
                {program.graduateTargets.map((target) => (
                  <li key={target} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0A3D62] shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="leading-relaxed">{target}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. JELAJAHI PROGRAM LAINNYA */}
      <section aria-labelledby="other-programs-heading" className="py-12 sm:py-16 bg-slate-50">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2
                id="other-programs-heading"
                className="font-pub-heading text-2xl font-bold text-[#062940]"
              >
                Jelajahi Jalur Program Unggulan Lainnya
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Bandingkan 4 jalur program pendidikan SPMB SMP Laboratorium UM untuk pilihan terbaik murid.
              </p>
            </div>
            <Link
              href="/akademik"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A3D62] hover:text-[#C89332]"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Ringkasan Akademik</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {otherPrograms.map((other) => (
              <article
                key={other.slug}
                className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-[#FAF8F5] border border-slate-200 flex items-center justify-center shrink-0">
                      <ProgramIcon slug={other.slug} size={22} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#4A6B82] block">
                        {other.badge}
                      </span>
                      <h3 className="font-pub-heading font-bold text-base text-[#062940]">
                        {other.name}
                      </h3>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {other.description}
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                  <Link
                    href={`/akademik/${other.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A3D62] hover:text-[#C89332]"
                  >
                    <span>Detail Program</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/ppdb/daftar?program=${encodeURIComponent(other.ppdbCode)}`}
                    className="text-xs font-bold text-[#C89332] hover:text-[#B57C23]"
                  >
                    Daftar SPMB
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
