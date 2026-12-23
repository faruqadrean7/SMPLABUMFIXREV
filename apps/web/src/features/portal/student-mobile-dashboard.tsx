import Link from 'next/link';
import { BookOpen, CalendarDays, ChevronRight, ClipboardList, MonitorPlay, QrCode, ChartNoAxesCombined, Library, MessagesSquare, CalendarCheck } from 'lucide-react';
import { StudentFeatureIcon, StudentLearningScene } from './student-visual-theme';
import type { SchoolAnnouncementItem, StudentDashboardData, StudentTaskItem } from '@/lib/use-student-data';

export function StudentMobileDashboard({ name, data, tasks, announcements, tasksLoading, tasksError, onRetryTasks }: {
  name: string;
  data?: StudentDashboardData;
  tasks: StudentTaskItem[];
  announcements: SchoolAnnouncementItem[];
  tasksLoading: boolean;
  tasksError: boolean;
  onRetryTasks: () => void;
}) {
  const pending = tasks.filter((task) => ['aktif', 'draf', 'terlambat'].includes(task.status));
  const nextTask = [...pending].sort((a, b) => `${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`))[0];
  const due = nextTask?.dueDate ? new Date(nextTask.dueDate) : null;
  const dueLabel = due && !Number.isNaN(due.getTime()) ? due.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }) : null;
  const schedule = data?.todaySchedule ?? [];

  const shortcuts = [
    { name: 'Belajar', href: '/portal/siswa/pembelajaran', icon: BookOpen, tone: 'sky' },
    { name: 'Tugas', href: '/portal/siswa/tugas', icon: ClipboardList, tone: 'honey' },
    { name: 'Jadwal', href: '/portal/siswa/jadwal', icon: CalendarDays, tone: 'mint' },
    { name: 'Nilai', href: '/portal/siswa/nilai', icon: ChartNoAxesCombined, tone: 'lilac' },
    { name: 'Kehadiran', href: '/portal/siswa/kehadiran', icon: CalendarCheck, tone: 'mint' },
    { name: 'Perpustakaan', href: '/portal/siswa/perpustakaan', icon: Library, tone: 'coral' },
    { name: 'Diskusi', href: '/portal/siswa/diskusi', icon: MessagesSquare, tone: 'sky' },
    { name: 'Kartu pelajar digital', href: '/portal/siswa/dokumen', icon: QrCode, tone: 'honey', label: 'Kartu pelajar' },
  ] as const;

  return (
    <div className="student-mobile-dashboard student-fresh-dashboard lg:hidden">
      <section className="student-welcome-scene">
        <div><span className="student-welcome-class">{data?.className || 'Portal siswa'}</span>
          <h1>Selamat belajar,<br />{name.split(' ')[0]}!</h1>
          <p>Siap menemukan hal baru hari ini?</p>
        </div>
        <StudentLearningScene />
      </section>

      <Link href="/portal/siswa/jadwal" className="student-today-ticket">
        <span className="student-date-icon"><CalendarDays aria-hidden="true" /></span>
        <span className="min-w-0 flex-1"><span className="block text-xs text-slate-600">Jadwal hari ini</span><strong className="mt-1 block text-sm">{schedule[0] ? `${schedule[0].startTime} • ${schedule[0].subjectName}` : 'Tidak ada jadwal pelajaran'}</strong></span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>

      <section className="student-home-hub" aria-labelledby="learning-hub-title">
        <div className="student-section-title"><h2 id="learning-hub-title">Ruang belajarmu</h2><Link href="/portal/siswa/menu">Semua menu</Link></div>
        <div className="student-shortcut-grid">
          {shortcuts.map((item) => <Link key={item.href} href={item.href} aria-label={item.name} className="student-shortcut"><StudentFeatureIcon icon={item.icon} tone={item.tone} /><span>{'label' in item ? item.label : item.name}</span></Link>)}
        </div>
      </section>

      <section className="student-task-nudge" aria-label="Ringkasan tugas">
        <span className="student-task-nudge-icon"><ClipboardList aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          {tasksLoading ? <p role="status">Memuat tugas…</p> : tasksError ? <><h2>Tugas belum dapat dimuat</h2><button type="button" onClick={onRetryTasks}>Coba lagi</button></> : <>
            <h2>{pending.length ? `${pending.length} tugas menunggu` : 'Tugas sudah tertangani'}</h2>
            <p>{nextTask ? `${dueLabel ? `Terdekat: ${dueLabel}` : 'Tenggat belum tersedia'}${nextTask.dueTime ? `, ${nextTask.dueTime} WIB` : ''}` : 'Lihat daftar pengumpulan tugasmu.'}</p>
          </>}
        </div>
        {!tasksLoading && !tasksError && <Link href="/portal/siswa/tugas" aria-label="Lihat tugas"><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>}
      </section>

      <section>
        <div className="student-section-title"><h2>Pelajaran hari ini</h2><Link href="/portal/siswa/jadwal">Lihat jadwal</Link></div>
        <div className="student-schedule-list">
          {!schedule.length && <p className="p-4 text-sm text-slate-600">Jadwal masih kosong. Kamu bisa mengecek kalender sekolah.</p>}
          {schedule.slice(0, 3).map((session) => <div key={session.id} className="student-schedule-row">
            <span className="student-schedule-time">{session.startTime}<span>{session.endTime}</span></span>
            <span className="student-schedule-subject"><strong>{session.subjectName}</strong><span>{[session.teacherName, session.roomName].filter(Boolean).join(' • ')}</span></span>
          </div>)}
        </div>
      </section>

      <Link href="/portal/siswa/pembelajaran" className="student-material-link"><StudentFeatureIcon icon={BookOpen} tone="sky" /><span className="flex-1"><strong>{data?.newMaterialsCount ? `${data.newMaterialsCount} materi baru` : 'Lanjutkan belajar'}</strong><span className="block text-sm">Ada hal baru untuk dipelajari</span></span><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>
      {announcements.length > 0 && <section><div className="student-section-title"><h2>Kabar sekolah</h2><Link href="/portal/siswa/pengumuman">Lihat semua</Link></div><div className="student-news-list">{announcements.slice(0, 2).map((item) => <Link key={item.id} href="/portal/siswa/pengumuman" className="student-news-row"><span className="min-w-0 flex-1 font-semibold">{item.title}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>)}</div></section>}
      <div className="student-browser-note"><MonitorPlay className="h-5 w-5 shrink-0" aria-hidden="true" /><p><strong className="block">Informasi ujian sekolah</strong>CBT diakses melalui browser perangkat. <Link href="/portal/siswa/cbt" className="underline underline-offset-2">Lihat informasi ujian</Link></p></div>
    </div>
  );
}
