'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, Users, type LucideIcon } from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import type { ChildSubjectGrade } from '@/types/guardian';

const MOBILE_QUERY = '(max-width: 1023px)';
function subscribe(callback: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const getSnapshot = () => window.matchMedia(MOBILE_QUERY).matches;
const getServerSnapshot = () => false;
export function useGuardianMobileViewport() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export type GuardianTone = 'mint' | 'sky' | 'honey' | 'coral' | 'lilac' | 'rose';
export function GuardianFeatureIcon({ icon: Icon, tone }: { icon: LucideIcon; tone: GuardianTone }) {
  return <span className={`guardian-feature-icon guardian-tone-${tone}`}><Icon strokeWidth={1.8} aria-hidden="true" /></span>;
}

/** Native select preserves keyboard and touch accessibility on every child-scoped page. */
export function GuardianMobileChildSelector() {
  const pathname = usePathname();
  const router = useRouter();
  const { guardian, activeChild, activeChildId, setActiveChildId, isLoading } = useGuardian();
  const children = guardian.children.filter((child) => child.id);
  const routeChildId = pathname.match(/^\/portal\/ortu\/anak\/([^/]+)$/)?.[1];
  useEffect(() => {
    if (routeChildId && routeChildId !== activeChildId && children.some((child) => child.id === routeChildId)) setActiveChildId(routeChildId);
  }, [routeChildId, activeChildId, children, setActiveChildId]);
  return <div className="guardian-child-context lg:hidden">
    <div className="guardian-child-picker">
      <span className="guardian-child-avatar" aria-hidden="true">{activeChild.avatar_url ? <Image src={activeChild.avatar_url} alt="" width={40} height={40} unoptimized className="h-10 w-10 rounded-xl object-cover" /> : activeChild.initials || <Users />}</span>
      <label htmlFor="guardian-active-child" className="min-w-0 flex-1">
        <span className="block text-xs text-slate-600">Anak yang dipantau</span>
        <select id="guardian-active-child" value={activeChildId} disabled={isLoading || !children.length} onChange={(event) => { if (routeChildId) router.push(`/portal/ortu/anak/${event.target.value}`); else setActiveChildId(event.target.value); }}>
          {!children.length && <option value="">Belum ada anak tertaut</option>}
          {children.map((child) => <option key={child.id} value={child.id}>{child.name} · {child.class_name}</option>)}
        </select>
      </label>
      {activeChildId && <Link href={`/portal/ortu/anak/${activeChildId}`} aria-label="Lihat profil anak aktif" className="guardian-child-profile-link"><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>}
    </div>
  </div>;
}

export function GuardianFamilyArt() {
  return <svg viewBox="0 0 160 140" className="guardian-family-art" fill="none" aria-hidden="true">
    <circle cx="83" cy="68" r="58" fill="#d8efec" />
    <rect x="26" y="45" width="52" height="68" rx="10" fill="#f1c96b" transform="rotate(-12 26 45)" />
    <path d="M38 60 61 55m-20 16 22-5m-20 16 14-3" stroke="#a57a2b" strokeWidth="3" strokeLinecap="round" />
    <path d="M59 51q24-12 48 0v63q-24-12-48 0z" fill="white" stroke="#508e88" strokeWidth="2" />
    <path d="M107 51q19-9 38 0v63q-19-9-38 0z" fill="#b8ded3" stroke="#508e88" strokeWidth="2" />
    <path d="M72 76c-9-9-18 7 11 20 28-14 19-29 10-20l-5 5-5-5" fill="#ec998d" />
    <path d="M117 71h17m-17 12h17m-17 12h10" stroke="#508e88" strokeWidth="3" strokeLinecap="round" />
    <path d="M44 25v13m-6-6h12m92-6v10m-5-5h10" stroke="#d2a54f" strokeWidth="3" strokeLinecap="round" />
    <circle cx="119" cy="20" r="5" fill="#ec998d" />
  </svg>;
}

export function GuardianMobileGrades({ grades }: { grades: ChildSubjectGrade[] }) {
  return <div className="guardian-subject-grades lg:hidden">{grades.map((grade) => <article key={grade.subject_code}>
    <div className="guardian-subject-score"><div className="min-w-0"><h3>{grade.subject_name}</h3><p>{grade.teacher_name}</p></div><span aria-label={`Nilai akhir ${grade.subject_name}`}>{grade.final_score ?? '—'}</span></div>
    <dl><div><dt>Formatif</dt><dd>{grade.formative_avg ?? '—'}</dd></div><div><dt>Sumatif</dt><dd>{grade.summative_avg ?? '—'}</dd></div><div><dt>STS</dt><dd>{grade.sts_score ?? '—'}</dd></div><div><dt>KKTP</dt><dd>{grade.kktp}</dd></div></dl>
    <p className="guardian-subject-status">{grade.status}{grade.predicate ? ` • Predikat ${grade.predicate}` : ''}</p>
  </article>)}</div>;
}
