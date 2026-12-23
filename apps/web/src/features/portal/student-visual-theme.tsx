import type { LucideIcon } from 'lucide-react';

export type StudentTone = 'sky' | 'honey' | 'mint' | 'coral' | 'rose' | 'lilac';

const DESTINATION_TONES: Record<string, StudentTone> = {
  pembelajaran: 'sky', tugas: 'honey', jadwal: 'mint', nilai: 'lilac',
  dokumen: 'coral', kehadiran: 'mint', perizinan: 'honey', perpustakaan: 'sky',
  konseling: 'rose', lapor: 'rose', poin: 'honey', pengumuman: 'coral',
  diskusi: 'sky', 'kelas-virtual': 'lilac', 'planner-catatan': 'coral',
};

export function studentDestinationTone(href: string): StudentTone {
  const segment = href.split('?')[0].split('/').filter(Boolean).pop() || '';
  return DESTINATION_TONES[segment] || 'mint';
}

export function StudentFeatureIcon({ icon: Icon, tone = 'mint' }: { icon: LucideIcon; tone?: StudentTone }) {
  return <span className={`student-feature-icon student-tone-${tone}`}><Icon aria-hidden="true" strokeWidth={1.8} /></span>;
}

const SUBJECT_STYLES = [
  { tone: 'sky', art: 'math', label: 'Angka & logika' },
  { tone: 'mint', art: 'science', label: 'Temukan hal baru' },
  { tone: 'coral', art: 'language', label: 'Kata & cerita' },
  { tone: 'honey', art: 'world', label: 'Kenali duniamu' },
] as const;

/** Subject identity remains stable when the course list is filtered or reordered. */
export function studentSubjectStyle(name: string, code = '') {
  const key = `${name} ${code}`.toLowerCase();
  if (/matematika|mathematics|\bmtk\b|\bmath\b/.test(key)) return SUBJECT_STYLES[0];
  if (/\bipa\b|science|biologi|fisika|kimia/.test(key)) return SUBJECT_STYLES[1];
  if (/bahasa|english|indonesia|\bbing\b|\bbind\b/.test(key)) return SUBJECT_STYLES[2];
  if (/\bips\b|geografi|sejarah|social/.test(key)) return SUBJECT_STYLES[3];
  const hash = Array.from(key).reduce((total, character) => total + character.charCodeAt(0), 0);
  return SUBJECT_STYLES[hash % SUBJECT_STYLES.length];
}

/** Original classroom illustrations; no third-party artwork or brand assets. */
export function StudentSubjectArt({ kind }: { kind: ReturnType<typeof studentSubjectStyle>['art'] }) {
  return <svg className="student-subject-art" viewBox="0 0 140 100" fill="none" aria-hidden="true">
    <circle cx="83" cy="49" r="42" fill="currentColor" opacity=".07" />
    {kind === 'math' && <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><rect x="38" y="20" width="54" height="67" rx="10" fill="white" /><path d="M49 35h32M49 46h18M53 61v14m-7-7h14m13-7 12 12m0-12L73 73" /><path d="m101 22 14 7-7 14-14-7z" fill="#f5ca60" stroke="none" /><circle cx="24" cy="57" r="6" fill="#f19a8e" stroke="none" /></g>}
    {kind === 'science' && <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M63 18h24m-19 0v25L45 76q-5 10 7 10h48q12 0 7-10L82 43V18" fill="white" /><path d="M58 61h36l12 17q3 7-5 7H52q-8 0-4-7z" fill="#a8ddc7" stroke="none" /><circle cx="72" cy="68" r="4" fill="white" stroke="none" /><circle cx="88" cy="76" r="3" fill="white" stroke="none" /><path d="M30 23v14m-7-7h14m73 18v12m-6-6h12" /><circle cx="104" cy="20" r="5" fill="#f5ca60" stroke="none" /></g>}
    {kind === 'language' && <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M24 34q23-13 46 0v48q-23-13-46 0zm46 0q23-13 46 0v48q-23-13-46 0z" fill="white" /><path d="M35 45q12-5 23 0m-23 10q12-5 23 0m24-10q12-5 23 0m-23 10q12-5 23 0" /><path d="m94 7 8 3-10 26-8-3z" fill="#f5ca60" stroke="none" /><circle cx="34" cy="15" r="5" fill="#a8ddc7" stroke="none" /></g>}
    {kind === 'world' && <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="72" cy="44" r="31" fill="white" /><ellipse cx="72" cy="44" rx="14" ry="31" /><path d="M42 44h60M47 28h50M47 60h50M44 13q-26 40 12 66m16-4v13m-20 0h40" /><circle cx="115" cy="26" r="5" fill="#f19a8e" stroke="none" /></g>}
  </svg>;
}

export function StudentLearningScene() {
  return <svg className="student-learning-scene" viewBox="0 0 180 160" fill="none" aria-hidden="true">
    <circle cx="98" cy="79" r="66" fill="#ffffff" opacity=".09" />
    <path d="m33 49 41-10 26 94-41 10z" fill="#f5c85b" />
    <path d="m45 63 29-7m-24 23 29-7m-24 23 17-4" stroke="#a2731e" strokeWidth="3" strokeLinecap="round" />
    <path d="M88 40q0-16 14-16h5q14 0 14 16" stroke="#b5e8ce" strokeWidth="8" />
    <rect x="70" y="40" width="81" height="100" rx="27" fill="#b5e8ce" />
    <path d="M82 67h57" stroke="#619e80" strokeWidth="3" strokeLinecap="round" />
    <rect x="83" y="87" width="55" height="37" rx="11" fill="#137a63" />
    <path d="M96 99h28m-28 10h17" stroke="#e4f4e9" strokeWidth="3" strokeLinecap="round" />
    <path d="m143 30 9-5 15 43-9 4z" fill="#f29a8e" /><path d="m158 72 9-4-1 12z" fill="#f9e3c4" />
    <path d="M31 25v12m-6-6h12m120 67v10m-5-5h10" stroke="#f5c85b" strokeWidth="3" strokeLinecap="round" />
    <circle cx="64" cy="19" r="4" fill="#f29a8e" />
  </svg>;
}
