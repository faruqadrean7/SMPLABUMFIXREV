'use client';

import Link from 'next/link';
import { CalendarCheck, ChevronRight, Receipt } from 'lucide-react';
import { useGuardian } from '@/lib/guardian-context';
import type { SchoolAnnouncementItem } from '@/lib/use-student-data';
import { GuardianFamilyArt, GuardianFeatureIcon } from './guardian-mobile-ui';
import { guardianMobileLinks } from './guardian-mobile-navigation';
import { ParentSpmbSummaryCard } from './parent-spmb-summary-card';

function currentSchoolDate() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

const ATTENDANCE_LABELS = { hadir: 'Hadir di sekolah', terlambat: 'Hadir terlambat', sakit: 'Izin sakit', izin: 'Izin tidak masuk', alpa: 'Tanpa keterangan', libur: 'Tidak ada kegiatan belajar' };

export function GuardianMobileDashboard({ announcements, announcementsLoading, announcementsError, onRetryAnnouncements }: {
  announcements: SchoolAnnouncementItem[];
  announcementsLoading: boolean;
  announcementsError: boolean;
  onRetryAnnouncements: () => void;
}) {
  const { guardian, activeChild, activeChildId, activeAttendance, activeGrades, activeFees, activeSchedule } = useGuardian();
  if (!activeChildId || !activeChild.id) return <div className="guardian-mobile-empty"><h1>Belum ada anak tertaut</h1><p>Hubungi tata usaha sekolah untuk menghubungkan data anak dengan akun Anda.</p></div>;
  const today = activeAttendance.find((day) => day.date.slice(0, 10) === currentSchoolDate());
  const needsReview = activeFees.filter((fee) => !['Lunas', 'Lunas / Bebas Tanggungan', 'Dibatalkan'].includes(fee.status));
  const grades = activeGrades.filter((grade) => typeof grade.final_score === 'number' && Number.isFinite(grade.final_score));
  return <div className="guardian-mobile-dashboard lg:hidden">
    <section className="guardian-mobile-welcome"><div><p>Portal orang tua</p><h1>Selamat datang,<br />{guardian.name}.</h1><p>Kabar sekolah dan perkembangan anak, lebih dekat.</p></div><GuardianFamilyArt /></section>
    <Link href="/portal/ortu/presensi" className={`guardian-attendance-ticket ${today ? 'guardian-attendance-known' : ''}`}>
      <GuardianFeatureIcon icon={CalendarCheck} tone="mint" />
      <span className="min-w-0 flex-1"><span className="block text-xs text-slate-600">Presensi hari ini</span><strong className="mt-1 block">{today ? ATTENDANCE_LABELS[today.status] : 'Belum ada catatan hari ini'}</strong><span className="mt-1 block text-xs text-slate-600">{today?.tap_in ? `Tercatat ${today.tap_in}` : 'Lihat riwayat kehadiran anak'}</span></span>
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>

    <section><div className="guardian-section-title"><h2>Dampingi kesehariannya</h2><Link href="/portal/ortu/menu">Semua menu</Link></div><div className="guardian-shortcut-grid">{guardianMobileLinks(activeChildId).map((item) => <Link key={item.href} href={item.href} className="guardian-shortcut"><GuardianFeatureIcon icon={item.icon} tone={item.tone} /><span>{item.name}</span></Link>)}</div></section>

    <Link href="/portal/ortu/biaya" className="guardian-fee-note"><Receipt className="h-6 w-6 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1"><strong>{needsReview.length ? `${needsReview.length} catatan biaya perlu dilihat` : 'Informasi biaya sekolah'}</strong><span className="mt-1 block text-xs">Rincian administrasi dari tata usaha</span></span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>

    <section><div className="guardian-section-title"><h2>Pelajaran anak hari ini</h2><Link href={`/portal/ortu/anak/${activeChildId}`}>Lihat anak</Link></div><div className="guardian-schedule-list">{!activeSchedule.length && <p className="guardian-data-note">Jadwal pelajaran belum tersedia.</p>}{activeSchedule.slice(0, 3).map((session) => <div key={session.id} className="guardian-schedule-row"><span className="guardian-schedule-time">{session.timeRange || '—'}</span><span className="min-w-0"><strong className="block">{session.subject}</strong><span className="text-xs text-slate-600">{[session.teacher, session.room].filter(Boolean).join(' • ')}</span></span></div>)}</div></section>

    <section><div className="guardian-section-title"><h2>Nilai mata pelajaran</h2><Link href="/portal/ortu/nilai">Lihat semua</Link></div><div className="guardian-grades-preview">{!grades.length && <p className="guardian-data-note">Nilai belum diterbitkan oleh sekolah.</p>}{grades.slice(0, 3).map((grade) => <Link href="/portal/ortu/nilai" key={grade.subject_code}><span>{grade.subject_name}</span><strong>{grade.final_score}</strong></Link>)}</div></section>

    <section><div className="guardian-section-title"><h2>Kabar sekolah</h2><Link href="/portal/ortu/pengumuman">Lihat semua</Link></div><div className="guardian-news-list">{announcementsLoading ? <p className="guardian-data-note" role="status">Memuat pengumuman…</p> : announcementsError ? <div className="guardian-data-note" role="status"><p>Pengumuman belum dapat dimuat.</p><button type="button" onClick={onRetryAnnouncements}>Coba lagi</button></div> : !announcements.length ? <p className="guardian-data-note">Belum ada pengumuman sekolah.</p> : announcements.slice(0, 2).map((item) => <Link key={item.id} href="/portal/ortu/pengumuman"><span>{item.title}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>)}</div></section>
    <ParentSpmbSummaryCard childId={activeChildId} />
    <Link href="/portal/ortu/konseling" className="guardian-contact-note"><strong>Butuh berdiskusi dengan sekolah?</strong><span>Hubungi wali kelas atau ajukan konsultasi.</span><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>
  </div>;
}
