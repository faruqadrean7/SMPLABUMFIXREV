'use client';

import React, { useEffect, useState } from 'react';
import './student-mobile.css';
import './student-fresh-theme.css';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogOut,
  CalendarCheck,
  Menu,
  X,
  LayoutDashboard,
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  Search,
  ShieldAlert,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';
import { RoleGuard } from '@/components/shared/role-guard';
import { RoleSwitcher } from '@/components/shell/shared/role-switcher';
import { MobileBottomNav } from '@/components/shell/shared/mobile-bottom-nav';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { useActiveAcademicYearLabel } from '@/lib/use-active-academic-year';
import { useStudentDashboard } from '@/lib/use-student-data';
import { getStudentNavLinks, STUDENT_NAV_SECTIONS } from '@/lib/student-navigation';
import { Labi } from '@/features/portal/mascot/labi';
import { SchoolLogo } from '@/components/brand/school-logo';

const DEFAULT_TAB: Record<string, string> = {
  '/portal/siswa/jadwal': 'jadwal',
  '/portal/siswa/tugas': 'tugas',
  '/portal/siswa/poin': 'poin',
};

const PROGRAM_DISPLAY: Record<string, { label: string; pillClass: string }> = {
  tahfidz: { label: 'Tahfidz', pillClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  icp: { label: 'ICP · Cambridge', pillClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  inklusi: { label: 'Inklusi · PPI', pillClass: 'bg-violet-50 text-violet-800 border-violet-200' },
  reguler: { label: 'Reguler · P5', pillClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
};

function normalizeStudentPath(pathname: string): string {
  if (pathname === '/siswa') return '/portal/siswa/dashboard';
  if (pathname.startsWith('/siswa/')) return `/portal${pathname}`;
  return pathname;
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const normalizedPathname = normalizeStudentPath(pathname);
  const { user, logout } = useAuth();
  const academicYearLabel = useActiveAcademicYearLabel();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');
  const { data: studentDash } = useStudentDashboard();

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = isSidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isSidebarOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setNavSearch(window.location.search);
  }, [normalizedPathname]);

  // Mode kiosk bebas distraksi untuk sesi ujian CBT aktif
  const isExamTakingSession =
    (normalizedPathname.startsWith('/portal/siswa/cbt/') && normalizedPathname !== '/portal/siswa/cbt') ||
    (normalizedPathname.startsWith('/portal/siswa/ujian/') && normalizedPathname !== '/portal/siswa/ujian');

  if (isExamTakingSession) {
    return (
      <RoleGuard
        portal="siswa"
        loadingMessage="Memverifikasi hak akses sesi ujian CBT..."
        deniedTitle="Akses Ujian Siswa Ditolak"
        deniedDescription="Halaman ini hanya dapat diakses oleh akun Siswa aktif SMP-SMA Laboratorium UM."
      >
        <div className="campus-exam min-h-screen bg-slate-100 font-sans text-slate-900">{children}</div>
      </RoleGuard>
    );
  }

  const studentName =
    studentDash?.name ||
    user?.profile?.fullName ||
    user?.profile?.name ||
    user?.full_name ||
    user?.username ||
    'Siswa SMP Labschool';
  const studentNis = studentDash?.nis || user?.profile?.nis || '-';
  const studentClass = studentDash?.className || user?.profile?.className || 'Siswa Aktif';
  const studentAvatar =
    studentDash?.photoUrl ||
    (user?.profile?.avatarUrl as string) ||
    (user?.profile?.photo_url as string) ||
    user?.avatar_url ||
    '';

  const studentInitials = studentName
    ? studentName
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : 'SW';

  const activeProgramKey = studentDash?.programType || 'reguler';
  const programMeta = PROGRAM_DISPLAY[activeProgramKey] || PROGRAM_DISPLAY.reguler;
  const navLinks = getStudentNavLinks(studentDash?.programType, studentDash?.programProfile);
  const currentTab = new URLSearchParams(navSearch).get('tab') || DEFAULT_TAB[normalizedPathname] || '';

  const mobileNavItems = [
    {
      label: 'Beranda',
      href: '/portal/siswa/dashboard',
      icon: LayoutDashboard,
      isActive: normalizedPathname === '/portal/siswa/dashboard',
    },
    {
      label: 'Belajar',
      href: '/portal/siswa/pembelajaran',
      icon: BookOpen,
      isActive:
        normalizedPathname === '/portal/siswa/pembelajaran' ||
        normalizedPathname.startsWith('/portal/siswa/pembelajaran/'),
    },
    {
      label: 'Tugas',
      href: '/portal/siswa/tugas',
      icon: CheckSquare,
      isActive: normalizedPathname === '/portal/siswa/tugas' || normalizedPathname.startsWith('/portal/siswa/tugas/'),
    },
    {
      label: 'Nilai',
      href: '/portal/siswa/nilai',
      icon: FileSpreadsheet,
      isActive: normalizedPathname === '/portal/siswa/nilai',
    },
  ];

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    if (lower.includes('tugas') || lower.includes('pr')) {
      router.push(`/portal/siswa/tugas?q=${encodeURIComponent(q)}`);
    } else if (lower.includes('buku') || lower.includes('perpus') || lower.includes('ebook')) {
      router.push(`/portal/siswa/perpustakaan?q=${encodeURIComponent(q)}`);
    } else if (lower.includes('catatan') || lower.includes('planner')) {
      router.push(`/portal/siswa/planner-catatan?tab=catatan&q=${encodeURIComponent(q)}`);
    } else if (lower.includes('ujian') || lower.includes('cbt') || lower.includes('kuis')) {
      router.push(`/portal/siswa/cbt?q=${encodeURIComponent(q)}`);
    } else {
      router.push(`/portal/siswa/pembelajaran?q=${encodeURIComponent(q)}`);
    }
  };

  return (
    <RoleGuard
      portal="siswa"
      loadingMessage="Memverifikasi hak akses siswa aktif..."
      deniedTitle="Akses Portal Siswa Ditolak"
      deniedDescription="Halaman ini hanya dapat diakses oleh akun Siswa aktif dan administrator SMP Laboratorium UM."
    >
      <div className="school-ui portal-siswa student-app siswa-bg flex min-h-screen text-slate-900 font-sans">
        <a href="#student-content" className="student-skip-link">Langsung ke konten</a>
        {/* Overlay Drawer Mobile */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar Terang Glassmorphism (Sesuai Prototipe Portal Siswa & LMS) */}
        <aside
          className={`w-72 max-w-[85vw] border-r border-slate-200/90 bg-white/95 backdrop-blur-md text-slate-800 flex flex-col fixed inset-y-0 left-0 z-50 shadow-xl lg:shadow-sm transition-transform duration-300 ease-out lg:z-30 lg:translate-x-0 ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          aria-label="Navigasi Portal Siswa"
        >
          {/* Brand Header */}
          <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center gap-3">
            <SchoolLogo size={40} className="shadow-xs rounded-xl" />
            <div className="min-w-0 flex-1">
              <h1 className="font-extrabold text-sm text-slate-900 tracking-tight leading-tight">SMP Lab Malang</h1>
              <p className="text-[11px] text-slate-500 font-semibold truncate">Portal Siswa · LMS Terpadu</p>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-2 -mr-1 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Kartu Profil Siswa */}
          <div className="mx-3.5 my-3 p-3 rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-indigo-50/70 to-white space-y-2 shadow-2xs">
            <div className="flex items-center gap-2.5">
              {studentAvatar ? (
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-10 h-10 rounded-full object-cover border border-indigo-200 shrink-0 shadow-2xs"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-sky-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0 shadow-xs">
                  {studentInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold text-slate-900 truncate">{studentName}</p>
                <p className="text-[11px] text-slate-500 font-semibold truncate">
                  {studentClass} · NIS {studentNis}
                </p>
              </div>
              <div className="shrink-0 -mr-1 opacity-95 pointer-events-none">
                <Labi expression="wave" size={38} />
              </div>
            </div>

            <div className="pt-2 border-t border-sky-200/60 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 font-semibold shrink-0">Program:</span>
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border truncate ${programMeta.pillClass}`}>
                {programMeta.label}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 font-semibold shrink-0">Kehadiran:</span>
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] border truncate ${
                  studentDash?.attendanceRate != null
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {studentDash?.attendanceRate != null ? `${studentDash.attendanceRate}% Hadir` : 'Belum ada presensi'}
              </span>
            </div>
          </div>

          {/* Menu Navigasi */}
          <nav className="flex-1 px-3 py-1 overflow-y-auto space-y-3">
            {STUDENT_NAV_SECTIONS.map((section) => {
              const sectionLinks = navLinks.filter((link) => link.section === section.id);
              if (sectionLinks.length === 0) return null;
              return (
                <div key={section.id}>
                  <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {section.label}
                  </div>
                  <div className="space-y-0.5">
                    {sectionLinks.map((link) => {
                      const Icon = link.icon;
                      const [linkPath, linkQuery] = link.href.split('?');
                      const linkTab = new URLSearchParams(linkQuery || '').get('tab') || DEFAULT_TAB[linkPath] || '';
                      const isPathActive =
                        normalizedPathname === linkPath ||
                        (linkPath !== '/portal/siswa/dashboard' &&
                          linkPath !== '/portal/siswa' &&
                          normalizedPathname.startsWith(linkPath + '/'));
                      const isActive = isPathActive && (!linkTab || linkTab === currentTab);
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all ${
                            isActive
                              ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-indigo-700 font-bold border border-indigo-200/80 shadow-2xs'
                              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-semibold border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                            <span className="truncate leading-snug">{link.name}</span>
                          </div>
                          {link.badge && (
                            <span
                              className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                isActive ? 'bg-indigo-600 text-white' : link.badgeColor || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {link.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Footer Sidebar: Shortcut Profil, Lapor Aman, RoleSwitcher & Logout */}
          <div className="p-3 border-t border-slate-200/80 bg-slate-50/90 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/portal/siswa/profil"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>Profil</span>
              </Link>
              <Link
                href="/lapor"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                <span>Lapor Aman</span>
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 empty:hidden">
                <RoleSwitcher />
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer"
                aria-label="Keluar Akun Siswa"
                title="Keluar Akun Siswa"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 min-w-0 flex flex-col min-h-screen lg:ml-72">
          {/* Topbar */}
          <header className="h-[68px] border-b border-slate-200/90 bg-white/88 backdrop-blur-md flex items-center justify-between gap-3 px-3 sm:px-6 sticky top-0 z-20">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => router.push('/portal/siswa/menu')}
                className="lg:hidden p-2 -ml-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                aria-label="Buka semua menu siswa"
                aria-expanded={isSidebarOpen}
              >
                <Menu className="w-5 h-5" />
              </button>

              <form onSubmit={handleGlobalSearchSubmit} className="relative flex-1 max-w-md hidden sm:block">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Cari mapel, tugas, materi, buku, atau catatan..."
                  aria-label="Pencarian cepat portal siswa"
                  className="w-full h-10 pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all"
                />
              </form>

              <div className="flex sm:hidden items-center gap-1.5 min-w-0">
                <BookOpen className="h-6 w-6 shrink-0 text-indigo-600" aria-hidden="true" /><span className="font-bold text-sm text-indigo-900">SISTLABUM</span>
                <span className="hidden px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 shrink-0">
                  {studentClass}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${programMeta.pillClass}`}
                title="Program belajar aktif dari data sekolah"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Program: {programMeta.label}</span>
              </div>

              <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <CalendarCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>{academicYearLabel}</span>
              </div>

              <NotificationBell portal="siswa" />

              <Link
                href="/portal/siswa/profil"
                className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
                aria-label="Profil akun siswa"
              >
                {studentAvatar ? (
                  <img
                    src={studentAvatar}
                    alt={studentName}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                    {studentInitials}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-bold text-slate-800">{studentClass}</span>
              </Link>
            </div>
          </header>

          <main id="student-content" className="flex-1 w-full min-w-0 max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 pb-24 lg:pb-6">
            {children}
          </main>
        </div>

        <MobileBottomNav
          theme="siswa"
          menuHref="/portal/siswa/menu"
          menuActive={!mobileNavItems.some((item) => item.isActive)}
          items={mobileNavItems}
          onOpenMenu={() => setIsSidebarOpen(true)}
          menuOpen={isSidebarOpen}
          ariaLabel="Navigasi cepat portal siswa"
        />
      </div>
    </RoleGuard>
  );
}
