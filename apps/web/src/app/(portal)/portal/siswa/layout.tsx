'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  School,
  LogOut,
  Wifi,
  CalendarCheck,
  Menu,
  X,
  LayoutDashboard,
  Calendar,
  CheckSquare,
  FileSpreadsheet,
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

// Tab bawaan tiap halaman, dipakai agar menu bertab tidak semuanya tampak aktif.
const DEFAULT_TAB: Record<string, string> = {
  '/portal/siswa/jadwal': 'jadwal',
  '/portal/siswa/tugas': 'tugas',
  '/portal/siswa/poin': 'poin',
};

function normalizeStudentPath(pathname: string): string {
  if (pathname === '/siswa') return '/portal/siswa/dashboard';
  if (pathname.startsWith('/siswa/')) return `/portal${pathname}`;
  return pathname;
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalizedPathname = normalizeStudentPath(pathname);
  const { user, logout } = useAuth();
  const academicYearLabel = useActiveAcademicYearLabel();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const { data: studentDash } = useStudentDashboard();

  // Drawer mobile: tutup otomatis setiap kali rute berubah
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  // Kunci scroll body saat drawer terbuka di layar kecil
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

  // Distraction-free full-screen kiosk mode for active CBT exam session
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
        <div className="min-h-screen bg-slate-100 font-sans text-slate-900">{children}</div>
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
      label: 'Jadwal',
      href: '/portal/siswa/jadwal',
      icon: Calendar,
      isActive: normalizedPathname === '/portal/siswa/jadwal' || normalizedPathname.startsWith('/portal/siswa/jadwal/'),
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
      isActive: normalizedPathname === '/portal/siswa/nilai' || normalizedPathname.startsWith('/portal/siswa/nilai/'),
    },
  ];

  return (
    <RoleGuard
      portal="siswa"
      loadingMessage="Memverifikasi hak akses siswa aktif..."
      deniedTitle="Akses Portal Siswa Ditolak"
      deniedDescription="Halaman ini hanya dapat diakses oleh akun Siswa aktif dan administrator SMP Laboratorium UM."
    >
      <div className="portal-siswa siswa-bg flex min-h-screen text-slate-900 font-sans">
        {/* ─── OVERLAY DRAWER (mobile) ─── */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* ─── SIDEBAR ─── */}
        <aside
          className={`w-72 max-w-[85vw] border-r border-white/10 bg-gradient-to-b from-[#132347] via-[#172b58] to-[#112042] text-white flex flex-col fixed inset-y-0 left-0 z-50 shadow-2xl transition-transform duration-300 ease-out lg:z-30 lg:translate-x-0 ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          aria-label="Menu navigasi siswa"
        >
          {/* Brand Header */}
          <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
            <SchoolLogo size={40} className="shadow-md" />
            <div className="min-w-0 flex-1">
              <h1 className="font-extrabold text-sm text-white tracking-tight leading-tight">LABSCHOOL UM</h1>
              <p className="text-xs text-sky-300 font-medium truncate">Portal Belajar Siswa</p>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-2 -mr-1 rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-colors"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Profil Siswa Card with Real Avatar */}
          <div className="mx-4 my-3.5 p-3.5 rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xs space-y-2.5">
            <div className="flex items-center gap-2.5">
              {studentAvatar ? (
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-10 h-10 rounded-xl object-cover border border-white/25 shrink-0 shadow-sm"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/25 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                  {studentInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white truncate">{studentName}</p>
                <p className="text-xs text-sky-200/80 font-medium truncate">
                  NIS: {studentNis} • {studentClass}
                </p>
              </div>
              <div className="shrink-0 -mr-1 opacity-90 pointer-events-none">
                <Labi expression="wave" size={40} />
              </div>
            </div>

            {/* Status Program Belajar */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
              <span className="text-sky-200/70 font-medium shrink-0">Program:</span>
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] tracking-wide border truncate ${
                  studentDash?.programType === 'tahfidz'
                    ? 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30'
                    : studentDash?.programType === 'icp'
                    ? 'bg-sky-400/15 text-sky-200 border-sky-300/30'
                    : studentDash?.programType === 'inklusi'
                    ? 'bg-violet-400/15 text-violet-200 border-violet-300/30'
                    : 'bg-white/10 text-slate-200 border-white/20'
                }`}
              >
                {studentDash?.programType === 'tahfidz' && 'Tahfidz'}
                {studentDash?.programType === 'icp' && 'ICP Cambridge'}
                {studentDash?.programType === 'inklusi' && 'Inklusi'}
                {(!studentDash?.programType || studentDash?.programType === 'reguler') && 'Reguler'}
              </span>
            </div>

            {/* Status Presensi Siswa */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
              <span className="text-sky-200/70 font-medium shrink-0">Tingkat Hadir:</span>
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] tracking-wide border truncate ${
                  studentDash?.attendanceRate != null
                    ? 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30'
                    : 'bg-white/10 text-slate-300 border-white/20'
                }`}
              >
                {studentDash?.attendanceRate != null ? `${studentDash.attendanceRate}% Hadir` : 'Belum ada presensi'}
              </span>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="flex-1 px-3 py-2 overflow-y-auto">
            {STUDENT_NAV_SECTIONS.map((section) => {
              const sectionLinks = navLinks.filter((link) => link.section === section.id);
              if (sectionLinks.length === 0) return null;
              return (
                <div key={section.id} className="pt-2 first:pt-0">
                  <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400/90">
                    {section.label}
                  </div>
                  <div className="space-y-1">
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
                          className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                            isActive
                              ? 'bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white font-semibold shadow-md shadow-blue-950/40'
                              : 'text-slate-200/85 hover:bg-white/10 hover:text-white font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-300'}`} />
                            <span className="leading-snug">{link.name}</span>
                          </div>
                          {link.badge && (
                            <span
                              className={`ml-2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                                isActive ? 'bg-white text-blue-950 font-bold shadow-2xs' : link.badgeColor || 'bg-white/15 text-white'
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

          {/* Bottom Sidebar Profil, RoleSwitcher Berbasis Izin, & Logout */}
          <div className="p-3 border-t border-white/10 bg-[#0f1c3a]/80 space-y-2.5">
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/10 border border-white/15">
              {studentAvatar ? (
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0 shadow-2xs"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                  {studentInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{studentName}</p>
                <p className="text-[11px] text-slate-300 truncate">{studentClass}</p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 transition-colors shrink-0 cursor-pointer"
                aria-label="Keluar Akun Siswa"
                title="Keluar Akun Siswa"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <RoleSwitcher />
            </div>
          </div>
        </aside>

        {/* ─── MAIN CONTENT VIEWPORT ─── */}
        <div className="flex-1 min-w-0 flex flex-col min-h-screen lg:ml-72">
          {/* Top Navbar Bar */}
          <header className="h-16 border-b border-slate-200/90 bg-white/95 backdrop-blur-md flex items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 sticky top-0 z-20 shadow-xs">
            {/* Left: hamburger (mobile) + breadcrumb */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 active:bg-slate-200 transition-colors shrink-0"
                aria-label="Buka menu navigasi"
                aria-expanded={isSidebarOpen}
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex sm:hidden items-center gap-1.5 min-w-0">
                <span className="font-bold text-xs text-slate-900 truncate max-w-[8rem]">{studentName}</span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 shrink-0">
                  {studentClass}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
                <span className="font-medium text-slate-400 uppercase tracking-wider text-[11px]">Portal Siswa</span>
                <span className="text-slate-300 font-light">/</span>
                <span className="font-semibold text-slate-900 text-xs truncate max-w-[9rem]">{studentName}</span>
                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 font-mono border border-slate-200 shrink-0">
                  {studentClass}
                </span>
              </div>
            </div>

            {/* Right: Dynamic Academic Year Pill, Lab Status, Real Notifications, & Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <CalendarCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>{academicYearLabel}</span>
              </div>

              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span>Lab Komputer Online</span>
              </div>

              <NotificationBell portal="siswa" />

              <div className="flex items-center gap-2.5 pl-2 sm:pl-3 sm:border-l border-slate-200">
                {studentAvatar ? (
                  <img
                    src={studentAvatar}
                    alt={studentName}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {studentInitials}
                  </div>
                )}
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-slate-900 leading-tight">{studentName}</p>
                  <p className="text-[11px] text-slate-500 font-normal leading-tight">Siswa ({studentClass})</p>
                </div>
              </div>
            </div>
          </header>

          {/* Fluid Page Body Container */}
          <main className="flex-1 w-full min-w-0 px-3 sm:px-6 xl:px-8 py-3 sm:py-4 xl:py-5 pb-20 lg:pb-5">{children}</main>
        </div>

        <MobileBottomNav
          theme="siswa"
          items={mobileNavItems}
          onOpenMenu={() => setIsSidebarOpen(true)}
          menuOpen={isSidebarOpen}
          ariaLabel="Navigasi cepat portal siswa"
        />
      </div>
    </RoleGuard>
  );
}
