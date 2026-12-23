'use client';

import './guardian-mobile.css';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  LayoutDashboard,
  CalendarCheck,
  FileSpreadsheet,
  Award,
  Receipt,
  HeartHandshake,
  School,
  Bell,
  Users,
  CheckCircle2,
  ChevronDown,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { GuardianProvider, useGuardian } from '@/lib/guardian-context';
import { useAuth } from '@/providers/auth-provider';
import { RoleGuard } from '@/components/shared/role-guard';
import { SchoolLogo } from '@/components/brand/school-logo';
import { RoleSwitcher } from '@/components/shell/shared/role-switcher';
import { MobileBottomNav } from '@/components/shell/shared/mobile-bottom-nav';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { GuardianMobileChildSelector } from '@/features/portal/ortu/guardian-mobile-ui';
import { useActiveAcademicYearLabel } from '@/lib/use-active-academic-year';

function normalizeOrtuPath(pathname: string): string {
  if (pathname === '/ortu') return '/portal/ortu/dashboard';
  if (pathname.startsWith('/ortu/')) return `/portal${pathname}`;
  return pathname;
}

function GuardianShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalizedPathname = normalizeOrtuPath(pathname);
  const { logout } = useAuth();
  const { guardian, activeChild, setActiveChildId } = useGuardian();
  const academicYearLabel = useActiveAcademicYearLabel();
  const [isChildDropdownOpen, setIsChildDropdownOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Drawer mobile: tutup otomatis saat rute berubah
  useEffect(() => {
    setIsSidebarOpen(false);
    setIsChildDropdownOpen(false);
  }, [pathname]);

  // Kunci scroll body saat drawer terbuka
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = isSidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isSidebarOpen]);

  const navLinks = [
    {
      name: 'Ringkasan & Beranda',
      href: '/portal/ortu/dashboard',
      icon: LayoutDashboard,
    },
    {
      name: 'Daftar Anak Asuh',
      href: '/portal/ortu/anak',
      icon: Users,
    },
    {
      name: 'Presensi & Izin Anak',
      href: '/portal/ortu/presensi',
      icon: CalendarCheck,
      badge:
        activeChild.gate_attendance_today.status === 'hadir'
          ? 'Hadir'
          : activeChild.gate_attendance_today.status === 'sakit'
          ? 'Sakit'
          : activeChild.gate_attendance_today.status === 'izin'
          ? 'Izin'
          : 'Terlambat',
      badgeColor:
        activeChild.gate_attendance_today.status === 'hadir'
          ? 'bg-emerald-800 text-white'
          : activeChild.gate_attendance_today.status === 'sakit' || activeChild.gate_attendance_today.status === 'izin'
          ? 'bg-amber-600 text-white'
          : 'bg-rose-700 text-white',
    },
    {
      name: 'Capaian Nilai & Rapor',
      href: '/portal/ortu/nilai',
      icon: FileSpreadsheet,
    },
    {
      name: 'Poin & Tata Tertib',
      href: '/portal/ortu/poin',
      icon: Award,
      badge: activeChild.points_balance && activeChild.points_balance > 0 ? `+${activeChild.points_balance}` : undefined,
      badgeColor: activeChild.points_balance >= 0 ? 'bg-slate-800 text-white' : 'bg-rose-700 text-white',
    },
    {
      name: 'Biaya & SPP Sekolah',
      href: '/portal/ortu/biaya',
      icon: Receipt,
      badge:
        activeChild.admin_fee_status === 'Menunggu Pembayaran'
          ? 'Tagihan'
          : activeChild.admin_fee_status === 'Lunas / Bebas Tanggungan'
          ? 'Lunas'
          : 'Verifikasi',
      badgeColor:
        activeChild.admin_fee_status === 'Lunas / Bebas Tanggungan'
          ? 'bg-emerald-800 text-white'
          : activeChild.admin_fee_status === 'Menunggu Verifikasi TU'
          ? 'bg-blue-800 text-white'
          : 'bg-amber-600 text-white',
    },
    {
      name: 'Konseling Walas & BK',
      href: '/portal/ortu/konseling',
      icon: HeartHandshake,
    },
    {
      name: 'Notifikasi',
      href: '/portal/ortu/notifikasi',
      icon: Bell,
    },
  ];

  const mobileNavItems = [
    {
      label: 'Beranda',
      href: '/portal/ortu/dashboard',
      icon: LayoutDashboard,
      isActive: normalizedPathname === '/portal/ortu/dashboard',
    },
    {
      label: 'Presensi',
      href: '/portal/ortu/presensi',
      icon: CalendarCheck,
      isActive: normalizedPathname === '/portal/ortu/presensi' || normalizedPathname.startsWith('/portal/ortu/presensi/'),
    },
    {
      label: 'Nilai',
      href: '/portal/ortu/nilai',
      icon: FileSpreadsheet,
      isActive: normalizedPathname === '/portal/ortu/nilai' || normalizedPathname.startsWith('/portal/ortu/nilai/'),
    },
    {
      label: 'Biaya',
      href: '/portal/ortu/biaya',
      icon: Receipt,
      isActive: normalizedPathname === '/portal/ortu/biaya' || normalizedPathname.startsWith('/portal/ortu/biaya/'),
      hasDot: activeChild.admin_fee_status === 'Menunggu Pembayaran',
    },
  ];

  return (
    <div className="school-ui portal-ortu guardian-app ortu-bg flex min-h-screen text-slate-900 font-sans">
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
        className={`w-72 max-w-[85vw] border-r border-emerald-900/50 bg-emerald-950 flex flex-col fixed inset-y-0 left-0 z-50 shadow-xl transition-transform duration-300 ease-out lg:z-30 lg:translate-x-0 lg:shadow-xs ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Menu navigasi orang tua"
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <SchoolLogo size={40} className="shadow-xs" />
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold leading-tight tracking-tight text-white">LABSCHOOL UM</h1>
            <p className="truncate text-xs font-medium text-emerald-200/80">Portal Wali Murid</p>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="-mr-1 rounded-xl p-2 text-emerald-100 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Child Selector in Sidebar */}
        <div className="border-b border-white/10 px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/80">Siswa Dipantau</span>
            <span className="text-xs font-medium text-emerald-200/80">{guardian.children.length} Anak</span>
          </div>

          <div className="relative">
            <button
              onClick={() => setIsChildDropdownOpen(!isChildDropdownOpen)}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/10 p-2 text-left transition-colors hover:bg-white/15"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {activeChild.avatar_url ? (
                  <img
                    src={activeChild.avatar_url}
                    alt={activeChild.name}
                    className="h-8 w-8 shrink-0 rounded-full border border-white/20 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                    {activeChild.initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{activeChild.name}</p>
                  <p className="truncate text-xs font-normal text-emerald-200/80">
                    {activeChild.class_name} • NIS: {activeChild.nis}
                  </p>
                </div>
              </div>
              <ChevronDown className="ml-1 h-4 w-4 shrink-0 text-emerald-200" />
            </button>

            {isChildDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40">
                {guardian.children.map((child) => (
                  <button
                    key={child.id}
                    onClick={() => {
                      setActiveChildId(child.id);
                      setIsChildDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 transition-colors ${
                      child.id === activeChild.id ? 'bg-emerald-50 text-emerald-900 font-semibold' : 'text-slate-700 font-normal'
                    }`}
                  >
                    {child.avatar_url ? (
                      <img
                        src={child.avatar_url}
                        alt={child.name}
                        className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-7 h-7 rounded-full text-white font-bold text-[11px] flex items-center justify-center shrink-0 ${
                          child.id === activeChild.id ? 'bg-emerald-800' : 'bg-slate-600'
                        }`}
                      >
                        {child.initials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 truncate">{child.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {child.class_name} • NIS: {child.nis}
                      </p>
                    </div>
                    {child.id === activeChild.id && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2.5">
          <div className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300/70">Menu Utama Ortu</div>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              normalizedPathname === link.href ||
              (link.href !== '/portal/ortu/dashboard' && normalizedPathname.startsWith(link.href + '/'));

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                  isActive
                    ? 'bg-emerald-800 font-semibold text-white shadow-sm ring-1 ring-white/10'
                    : 'font-medium text-emerald-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-emerald-300/90'}`} />
                  <span className="leading-snug">{link.name}</span>
                </div>
                {link.badge && (
                  <span
                    className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      isActive ? 'bg-white font-bold text-emerald-950 shadow-2xs' : link.badgeColor
                    }`}
                  >
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Sidebar Profil, RoleSwitcher Berbasis Izin, & Logout */}
        <div className="space-y-2.5 border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-2">
            {guardian.avatar_url ? (
              <img
                src={guardian.avatar_url}
                alt={guardian.name}
                className="h-9 w-9 shrink-0 rounded-full border border-white/20 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                {guardian.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{guardian.name}</p>
              <p className="truncate text-[11px] text-emerald-200/80">Wali Murid</p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="shrink-0 cursor-pointer rounded-lg p-1.5 text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
              aria-label="Keluar Sesi Orang Tua"
              title="Keluar Sesi Orang Tua"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="flex justify-center">
            <RoleSwitcher />
          </div>
        </div>
      </aside>

      {/* ─── MAIN CONTENT AREA ─── */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen lg:ml-72">
        {/* Top Header Bar */}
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
            <div className="guardian-mobile-brand flex sm:hidden items-center gap-1.5 min-w-0"><BookOpen className="h-6 w-6" aria-hidden="true" /><strong>SISTLABUM</strong>
              <span className="hidden font-bold text-xs text-slate-900 truncate max-w-[8.5rem]">{activeChild.name}</span>
              <span className="hidden px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                {activeChild.class_name}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
              <span className="font-medium text-slate-400 uppercase tracking-wider text-[11px]">Portal Orang Tua</span>
              <span className="text-slate-300 font-light">/</span>
              <span className="font-semibold text-slate-900 text-xs">{activeChild.name}</span>
              <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 font-mono border border-slate-200">
                {activeChild.class_name}
              </span>
            </div>
          </div>

          {/* Right: Dynamic Academic Year Pill & Real Notifications */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <CalendarCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>{academicYearLabel}</span>
            </div>

            <NotificationBell portal="ortu" />

            <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
              {guardian.avatar_url ? (
                <img
                  src={guardian.avatar_url}
                  alt={guardian.name}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {guardian.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-slate-900 leading-tight">{guardian.name}</p>
                <p className="text-[11px] text-slate-500 font-normal leading-tight">Wali Murid</p>
              </div>
            </div>
          </div>
        </header>

        <GuardianMobileChildSelector />
        {/* Fluid Page Body Container */}
        <main className="flex-1 w-full min-w-0 px-3 sm:px-6 xl:px-8 py-3 sm:py-4 xl:py-5 pb-20 lg:pb-5">{children}</main>
      </div>

      <MobileBottomNav
        theme="ortu"
        menuHref="/portal/ortu/menu"
        menuActive={!mobileNavItems.some((item) => item.isActive)}
        items={mobileNavItems}
        onOpenMenu={() => setIsSidebarOpen(true)}
        menuOpen={isSidebarOpen}
        ariaLabel="Navigasi cepat portal orang tua"
      />
    </div>
  );
}

export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard
      portal="ortu"
      loadingMessage="Memverifikasi hak akses orang tua / wali murid..."
      deniedTitle="Akses Portal Orang Tua Ditolak"
      deniedDescription="Halaman ini hanya dapat diakses oleh akun Orang Tua / Wali Murid sah dan administrator SMP Laboratorium UM."
    >
      <GuardianProvider>
        <GuardianShell>{children}</GuardianShell>
      </GuardianProvider>
    </RoleGuard>
  );
}
