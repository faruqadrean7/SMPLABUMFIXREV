'use client';

import React from 'react';
import Link from 'next/link';
import { FadeIn, StaggerContainer, StaggerItem } from '@/components/ui/Motion';
import { PpdbScheduleBanner } from '@/features/ppdb/public/ppdb-schedule-banner';
import {
  DEFAULT_FLOW_STEPS,
  DEFAULT_FLOW_SUBTITLE,
  DEFAULT_FLOW_TITLE,
  DEFAULT_TRACK_CARDS,
  resolveFlowIcon,
  TRACK_ACCENT_STYLES,
} from '@/features/ppdb/public/spmb-content-defaults';
import type { PublicSpmbSchedule } from '@/features/ppdb/public/spmb-timeline-card';
import { ArrowRight } from 'lucide-react';

function resolveFlowGridCols(count: number): string {
  if (count <= 2) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-2';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  if (count === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  if (count === 6) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';
}

function resolveTracksGridCols(count: number): string {
  if (count <= 1) return 'grid-cols-1 max-w-md';
  if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
}

export function SpmbFlowSection({ schedule }: { schedule: PublicSpmbSchedule | null | undefined }) {
  const steps =
    schedule?.flow_steps && schedule.flow_steps.length > 0
      ? schedule.flow_steps
      : DEFAULT_FLOW_STEPS;
  const title = schedule?.flow_title?.trim() || DEFAULT_FLOW_TITLE;
  const subtitle = schedule?.flow_subtitle?.trim() || DEFAULT_FLOW_SUBTITLE;

  return (
    <section id="alur-pendaftaran" className="py-12 sm:py-16 w-full bg-white border-y border-gray-100 scroll-mt-20">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
        <FadeIn direction="up">
          <div className="mb-10">
            <h2 className="font-pub-heading text-2xl sm:text-3xl font-bold text-[#062940]">
              {title}
            </h2>
            <p className="text-gray-500 text-xs sm:text-sm mt-1 leading-relaxed">
              {subtitle}
            </p>
          </div>
        </FadeIn>

        <StaggerContainer className={`grid ${resolveFlowGridCols(steps.length)} gap-6 sm:gap-4 relative`}>
          {steps.map((item, idx, arr) => {
            const StepIcon = resolveFlowIcon(item.icon);

            return (
              <StaggerItem key={`${item.step}-${idx}`} className="flex flex-col items-center text-center relative group">
                <div className="relative mb-4">
                  <div className="w-16 h-16 rounded-full bg-[#EBF3F8] border-2 border-[#D0E2ED] text-[#0A3D62] flex items-center justify-center group-hover:bg-[#0A3D62] group-hover:text-white transition-all shadow-xs">
                    <StepIcon className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <span className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-[#062940] text-white text-[11px] font-bold flex items-center justify-center font-mono shadow-xs">
                    {item.step || String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <h3 className="font-pub-heading font-bold text-sm text-[#062940] mb-1">
                  {item.title}
                </h3>
                <p className="text-gray-500 text-[11px] leading-relaxed max-w-[220px]">
                  {item.desc}
                </p>

                {idx < arr.length - 1 && (
                  <div className="hidden lg:block absolute top-7 -right-3 w-6 text-gray-300">
                    <ArrowRight className="w-4 h-4 mx-auto" aria-hidden="true" />
                  </div>
                )}
              </StaggerItem>
            );
          })}
        </StaggerContainer>

        <PpdbScheduleBanner />
      </div>
    </section>
  );
}

function resolveProgramDetailHref(code?: string, title?: string): string {
  const normalized = (code || '').trim().toLowerCase();
  if (normalized === 'reguler') return '/akademik/reguler';
  if (normalized === 'icp') return '/akademik/icp';
  if (normalized === 'tahfidz' || normalized === 'tahfiz') return '/akademik/tahfiz';
  if (normalized === 'inklusi') return '/akademik/inklusi';
  const lowerTitle = (title || '').toLowerCase();
  if (lowerTitle.includes('icp')) return '/akademik/icp';
  if (lowerTitle.includes('tahfiz') || lowerTitle.includes('tahfidz')) return '/akademik/tahfiz';
  if (lowerTitle.includes('inklusi')) return '/akademik/inklusi';
  return '/akademik/reguler';
}

export function SpmbTracksSection({ schedule }: { schedule: PublicSpmbSchedule | null | undefined }) {
  const tracks =
    schedule?.track_cards && schedule.track_cards.length > 0
      ? schedule.track_cards
      : DEFAULT_TRACK_CARDS;

  return (
    <section id="program-pendaftaran" aria-label="Program SPMB" className="py-10 sm:py-14 w-full bg-slate-50 scroll-mt-20">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
        <FadeIn direction="up">
          <div className="mb-8">
            <h2 className="font-pub-heading text-2xl sm:text-3xl font-bold text-[#062940]">
              Program
            </h2>
            <p className="text-gray-500 text-xs sm:text-sm mt-1 leading-relaxed">
              Pilih program yang sesuai dengan potensi dan prestasi terbaikmu.
            </p>
          </div>
        </FadeIn>

        <StaggerContainer className={`grid ${resolveTracksGridCols(tracks.length)} gap-6 items-stretch`}>
          {tracks.map((track, idx) => {
            const style = TRACK_ACCENT_STYLES[track.accent] ?? TRACK_ACCENT_STYLES.navy;
            const TrackIcon = style.icon;
            const imageSrc = track.image_url?.trim() || '/images/ppdb-students.jpg';

            return (
              <StaggerItem key={`${track.code || track.title}-${idx}`} className="h-full">
                <article className="group h-full bg-white border border-gray-200/90 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between hover:shadow-md hover:-translate-y-1 transition-all duration-200">
                  <div>
                    {/* Cover Gambar Jalur */}
                    <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageSrc}
                        alt={track.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.src = '/images/ppdb-students.jpg';
                        }}
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-[#062940]/65 via-transparent to-transparent"
                        aria-hidden="true"
                      />
                      {track.quota_label && (
                        <span
                          className={`absolute bottom-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs ${style.badgeBg}`}
                        >
                          {track.quota_label}
                        </span>
                      )}
                    </div>

                    <div className="p-6 pb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-xl ${style.iconBg} text-white flex items-center justify-center shrink-0 shadow-2xs`}>
                          <TrackIcon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <h3 className={`font-pub-heading font-bold text-base tracking-wide ${style.titleText}`}>
                          {track.title}
                        </h3>
                      </div>

                      {track.description && (
                        <p className="text-gray-600 text-xs leading-relaxed mb-4">
                          {track.description}
                        </p>
                      )}

                      {track.highlights && track.highlights.length > 0 && (
                        <ul className="text-xs text-gray-500 space-y-1.5">
                          {track.highlights.map((point, pIdx) => (
                            <li key={`${pIdx}-${point}`} className="flex items-center gap-2">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.bulletDot}`} />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
                    <Link
                      href={`/ppdb/daftar?program=${encodeURIComponent((track.code || 'reguler').toLowerCase())}`}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold tracking-wide transition-colors ${style.ctaText}`}
                    >
                      <span>{track.cta_label || 'DAFTAR'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={resolveProgramDetailHref(track.code, track.title)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-[#0A3D62] transition-colors"
                    >
                      Detail Program
                    </Link>
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      </div>
    </section>
  );
}
