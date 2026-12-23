'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  KeyRound,
  MonitorSmartphone,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getApiErrorMessage,
  useTeacherFullProfile,
  useTeacherSessions,
} from '@/features/portal/guru/teacher-lms-portal-api';
import { useRevokeAuthSession } from '@/features/student-portal/student-portal-api';
import { apiClient } from '@/lib/api/api-client';

type ProfileTab = 'pribadi' | 'mengajar' | 'kepegawaian' | 'kinerja' | 'keamanan';

export default function GuruProfilPage() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('pribadi');
  const { data: profile, isLoading, isError } = useTeacherFullProfile();
  const { data: sessions = [], isLoading: loadingSessions } = useTeacherSessions();
  const revokeSession = useRevokeAuthSession();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Semua kolom kata sandi wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    try {
      await apiClient.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      });
      toast.success('Kata sandi berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui kata sandi.'));
    } finally {
      setSavingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Memuat profil lengkap guru...
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-10 text-center text-sm text-rose-700">
        Gagal memuat data profil guru. Pastikan sesi Anda masih aktif.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Navy Header */}
      <div className="guru-hero rounded-2xl p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold text-white">
              {profile.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{profile.name}</h1>
                {profile.homeroomClass && profile.homeroomClass !== '-' && (
                  <span className="rounded-full bg-emerald-500/25 px-3 py-0.5 text-xs font-semibold text-emerald-100">
                    Wali Kelas {profile.homeroomClass}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-blue-100/90">
                NIP: {profile.nip} · NUPTK: {profile.nuptk} · {profile.subjectsLabel}
              </p>
              <p className="mt-0.5 text-xs text-blue-200/80">
                Tahun Ajaran {profile.academicYear} ({profile.semester}) · Diperbarui {profile.lastUpdated}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/guru/presensi-saya"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              Presensi &amp; Izin Saya
            </Link>
            <Link
              href="/portal/guru/slip-gaji"
              className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-blue-50"
            >
              Slip Gaji
            </Link>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'pribadi' as ProfileTab, label: 'Data Pribadi', icon: UserCircle2 },
          { id: 'mengajar' as ProfileTab, label: 'Data Mengajar & Kelas', icon: BookOpen },
          { id: 'kepegawaian' as ProfileTab, label: 'Kepegawaian & SK', icon: Briefcase },
          { id: 'kinerja' as ProfileTab, label: 'Kinerja & Aktivitas', icon: Award },
          { id: 'keamanan' as ProfileTab, label: 'Pengaturan Akun', icon: KeyRound },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DATA PRIBADI */}
      {activeTab === 'pribadi' && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
          <InfoRow label="Nama Lengkap" value={profile.name} />
          <InfoRow label="Email Kedinasan" value={profile.email} />
          <InfoRow label="Nomor Telepon / WA" value={profile.phone} />
          <InfoRow label="Tempat, Tanggal Lahir" value={profile.birthPlaceDate} />
          <InfoRow label="Jenis Kelamin" value={profile.gender} />
          <InfoRow label="Agama" value={profile.religion} />
          <div className="md:col-span-2">
            <InfoRow label="Alamat Domisili" value={profile.address} />
          </div>
        </div>
      )}

      {/* TAB 2: DATA MENGAJAR & KELAS */}
      {activeTab === 'mengajar' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <InfoRow label="Mata Pelajaran Diampu" value={profile.subjectsLabel} />
            <InfoRow label="Beban Mengajar" value={profile.teachingLoad} />
            <InfoRow label="Wali Kelas" value={profile.homeroomClass} />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h2 className="text-sm font-bold text-slate-900">
              Kelas Ampuan Semester Ini ({profile.assignedClasses.length})
            </h2>
            {profile.assignedClasses.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Belum ada kelas terdaftar pada semester aktif.</p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {profile.assignedClasses.map((cls) => (
                  <Link
                    key={cls.id}
                    href={`/portal/guru/kelas/${cls.id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-500 hover:bg-blue-50/40"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{cls.name}</p>
                      <p className="text-xs text-slate-500">{cls.studentCount} siswa aktif</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-700">Buka Kelas &rarr;</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: KEPEGAWAIAN & SK */}
      {activeTab === 'kepegawaian' && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
          <InfoRow label="NIP" value={profile.nip} />
          <InfoRow label="NUPTK" value={profile.nuptk} />
          <InfoRow label="Status Kepegawaian" value={profile.employmentStatus} />
          <InfoRow label="Pendidikan Terakhir" value={profile.education} />
          <InfoRow label="Sertifikasi Pendidik" value={profile.certification} />
          <InfoRow label="Tahun Mulai Bertugas" value={profile.entryYear} />
        </div>
      )}

      {/* TAB 4: KINERJA & AKTIVITAS */}
      {activeTab === 'kinerja' && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard label="Kelas Diampu" value={profile.stats.classesCount} />
          <StatCard label="Materi Ajar" value={profile.stats.materialsCount} />
          <StatCard label="Tugas LMS" value={profile.stats.assignmentsCount} />
          <StatCard label="Sesi Ujian CBT" value={profile.stats.examsCount} />
        </div>
      )}

      {/* TAB 5: PENGATURAN AKUN (TANPA 2FA SESUAI AGENTS.md §6.11) */}
      {activeTab === 'keamanan' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-emerald-900">
                  Status Keamanan: Login Langsung Tanpa 2FA
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  Sesuai kebijakan keamanan sekolah, autentikasi dua faktor (2FA / TOTP / MFA)
                  dinonaktifkan untuk akun Guru &amp; Staf. Masuk sistem cukup menggunakan email/NIP
                  dan kata sandi aktif.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Ganti Password */}
            <form
              onSubmit={handleChangePassword}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-base font-bold text-slate-900">Ubah Kata Sandi</h2>
              <div>
                <label
                  htmlFor="current-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi Baru (min. 8 karakter)
                </label>
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingPassword ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
              </button>
            </form>

            {/* Sesi Aktif */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Sesi Login Aktif</h2>
                <MonitorSmartphone className="h-5 w-5 text-slate-400" />
              </div>
              {loadingSessions ? (
                <p className="text-sm text-slate-500">Memuat daftar perangkat...</p>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-slate-500">Tidak ada sesi tambahan tercatat.</p>
              ) : (
                <div className="space-y-2.5">
                  {sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {sess.device}
                          {sess.is_current && (
                            <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                              Perangkat Ini
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">Aktivitas: {sess.last_active_at}</p>
                      </div>
                      {!sess.is_current && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await revokeSession.mutateAsync(sess.id);
                              toast.success('Sesi perangkat dihentikan.');
                            } catch (err) {
                              toast.error(getApiErrorMessage(err, 'Gagal menghentikan sesi.'));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Cabut
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-900">{value || '-'}</p>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
