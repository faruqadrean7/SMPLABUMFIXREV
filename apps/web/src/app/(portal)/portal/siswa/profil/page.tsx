'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  GraduationCap,
  KeyRound,
  Settings,
  Shield,
  Smartphone,
  User,
  Users,
  X,
} from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/api-client';
import {
  useAuthSessions,
  useRevokeAuthSession,
  useStudentCourses,
  useStudentFullProfile,
} from '@/features/student-portal/student-portal-api';
import {
  useStudentDashboard,
  useStudentExtracurriculars,
  useStudentGrades,
  useStudentPoints,
} from '@/lib/use-student-data';
import { StudentLoading, StudentError } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

type ProfileTabId = 'pribadi' | 'akademik' | 'ortu' | 'prestasi' | 'akun';

const PROFILE_TABS: Array<{ id: ProfileTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'pribadi', label: 'Data Pribadi', icon: User },
  { id: 'akademik', label: 'Data Akademik', icon: GraduationCap },
  { id: 'ortu', label: 'Orang Tua / Wali', icon: Users },
  { id: 'prestasi', label: 'Riwayat & Prestasi', icon: Award },
  { id: 'akun', label: 'Pengaturan Akun', icon: Settings },
];

export default function StudentProfilPage() {
  const [activeTab, setActiveTab] = useState<ProfileTabId>('pribadi');
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionField, setCorrectionField] = useState('Alamat / Nomor HP');
  const [correctionNote, setCorrectionNote] = useState('');

  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { data: profile, isLoading, isError, refetch } = useStudentFullProfile();
  const { data: dash } = useStudentDashboard();
  const { data: courses = [] } = useStudentCourses();
  const { data: grades = [] } = useStudentGrades();
  const { data: points } = useStudentPoints();
  const { data: ekskul } = useStudentExtracurriculars();
  const { data: sessions = [] } = useAuthSessions();
  const revokeSession = useRevokeAuthSession();

  const submitTuCorrection = useMutation({
    mutationFn: async () => {
      return apiClient.post('/me/tu-requests', {
        service_type: 'pengajuan_lain',
        purpose: `Permohonan Koreksi Data: ${correctionField}`.slice(0, 255),
        notes: correctionNote.trim(),
      });
    },
    onSuccess: () => {
      toast.success('Pengajuan koreksi data berhasil dikirim ke Tata Usaha!', 'Terkirim');
      setCorrectionOpen(false);
      setCorrectionNote('');
    },
    onError: () => {
      toast.error('Gagal mengirim pengajuan koreksi data.', 'Error');
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (newPassword !== confirmPassword) {
        throw new Error('Konfirmasi kata sandi baru tidak cocok.');
      }
      return apiClient.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      });
    },
    onSuccess: () => {
      toast.success('Kata sandi akun berhasil diperbarui!', 'Keamanan Akun');
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.', 'Gagal');
    },
  });

  if (isLoading) return <StudentLoading label="Memuat profil resmi siswa..." />;
  if (isError || !profile) {
    return (
      <StudentError
        message="Gagal memuat profil siswa. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const gradedScores = grades.filter((g) => typeof g.finalScore === 'number');
  const avgScore = gradedScores.length
    ? (gradedScores.reduce((sum, g) => sum + g.finalScore, 0) / gradedScores.length).toFixed(2)
    : '—';

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Profil &amp; Pengaturan Akun Siswa
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Data resmi bersumber dari Modul Kesiswaan (perubahan data resmi memerlukan verifikasi Tata Usaha).
          </p>
        </div>
        <div className="text-xs font-semibold text-slate-500">
          <Link href="/portal/siswa/dashboard" className="text-indigo-600 hover:underline">Beranda</Link> / Profil Siswa
        </div>
      </div>

      {/* Hero Card Profil Siswa */}
      <section className="portal-card overflow-hidden">
        <div className="bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 p-5 sm:p-6 text-white flex flex-col sm:flex-row items-center gap-4">
          {profile.photoUrl ? (
            <img
              src={profile.photoUrl}
              alt={profile.name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-white/60 shadow-lg shrink-0"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-white/20 border-2 border-white/50 flex items-center justify-center text-2xl font-black shrink-0">
              {profile.name
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div className="text-center sm:text-left space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-xl font-extrabold">{profile.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-200/40 text-[11px] font-bold">
                {profile.status}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100 font-mono">
              NIS: {profile.nis || '-'} &nbsp;|&nbsp; NISN: {profile.nisn || '-'}
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-3 bg-white">
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <p className="text-slate-500 font-semibold">Tempat, Tanggal Lahir</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.birthPlaceDate || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <p className="text-slate-500 font-semibold">Tahun Masuk</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.entryYear || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <p className="text-slate-500 font-semibold">Kelas &amp; Jenjang</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.className} &middot; {profile.gradeLevel}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <p className="text-slate-500 font-semibold">Wali Kelas</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.homeroomTeacher || '-'}</p>
          </div>
        </div>
      </section>

      {/* 5 Pill Tabs Profil */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Bagian profil siswa">
        {PROFILE_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'pribadi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="portal-card p-5 space-y-2.5 text-xs">
            <h3 className="text-sm font-extrabold mb-3">Informasi Pribadi</h3>
            {[
              ['Nama Lengkap', profile.name],
              ['NIS', profile.nis],
              ['NISN', profile.nisn],
              ['Tempat, Tanggal Lahir', profile.birthPlaceDate],
              ['Jenis Kelamin', profile.gender],
              ['Agama', profile.religion],
              ['Alamat', profile.address],
              ['No. HP', profile.phone],
              ['Email', profile.email],
            ].map(([label, val]) => (
              <div key={label} className="grid grid-cols-12 gap-2 py-1 border-b border-slate-100">
                <span className="col-span-5 text-slate-500 font-semibold">{label}</span>
                <span className="col-span-7 font-bold text-slate-900">{val || '-'}</span>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="portal-card p-5 space-y-2.5 text-xs">
              <h3 className="text-sm font-extrabold mb-2">Statistik Akademik</h3>
              <div className="grid grid-cols-3 gap-2">
                <Link href="/portal/siswa/nilai" className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-center">
                  <div className="text-lg font-black text-sky-800">{avgScore}</div>
                  <div className="text-[11px] font-bold text-sky-700">Rata-rata</div>
                </Link>
                <Link href="/portal/siswa/kehadiran" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                  <div className="text-lg font-black text-emerald-800">
                    {dash?.attendanceRate != null ? `${dash.attendanceRate}%` : '—'}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700">Kehadiran</div>
                </Link>
                <Link href="/portal/siswa/poin" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center">
                  <div className="text-lg font-black text-amber-800">{points?.achievementsCount ?? 0}</div>
                  <div className="text-[11px] font-bold text-amber-700">Prestasi</div>
                </Link>
              </div>
            </div>

            <div className="portal-card p-5 space-y-2.5 text-xs">
              <h3 className="text-sm font-extrabold">Dokumen &amp; Berkas Cepat</h3>
              <div className="flex flex-wrap gap-2">
                <Link href="/portal/siswa/dokumen" className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold">
                  Lihat Semua Dokumen &amp; Kartu Pelajar
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'akademik' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="portal-card p-5 space-y-2.5 text-xs">
            <h3 className="text-sm font-extrabold">Detail Akademik &amp; Penempatan Kelas</h3>
            <p><strong>Tahun Ajaran:</strong> {profile.academicYear} ({profile.semester})</p>
            <p><strong>Rombongan Belajar:</strong> {profile.className} &middot; {profile.gradeLevel}</p>
            <p><strong>Program Belajar:</strong> {dash?.programBadge || 'Reguler'}</p>
            <p><strong>Wali Kelas:</strong> {profile.homeroomTeacher}</p>
            <p><strong>Jumlah Mapel Aktif:</strong> {courses.length} Mata Pelajaran</p>
          </div>
          <div className="portal-card p-5 space-y-2 text-xs">
            <h3 className="text-sm font-extrabold">Daftar Mata Pelajaran Diikuti</h3>
            {courses.map((c) => (
              <div key={c.subjectId || c.id} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span><strong>{c.name}</strong> &middot; {c.teacher}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-submitted">{c.jp}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'ortu' && (
        <div className="portal-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <h3 className="text-sm font-extrabold">Data Orang Tua / Wali Terhubung</h3>
            <p><strong>Nama Ayah:</strong> {profile.fatherName || '-'}</p>
            <p><strong>Nama Ibu:</strong> {profile.motherName || '-'}</p>
            <p><strong>Wali Utama Akun:</strong> {profile.guardianName || '-'}</p>
            <p><strong>No. HP Orang Tua:</strong> {profile.guardianPhone || '-'}</p>
            <p><strong>Alamat Orang Tua:</strong> {profile.guardianAddress || '-'}</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-900 self-start">
            Orang tua memantau kehadiran, nilai terpublikasi, poin karakter, dan pengumuman resmi melalui <strong>Portal Orang Tua SISTLABUM</strong>. Perubahan kontak wali diverifikasi oleh Tata Usaha.
          </div>
        </div>
      )}

      {activeTab === 'prestasi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="portal-card p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Riwayat Prestasi &amp; Poin Karakter</h3>
              <Link href="/portal/siswa/poin" className="text-indigo-600 font-bold hover:underline">Detail &rarr;</Link>
            </div>
            {(points?.items ?? []).length === 0 ? (
              <p className="text-slate-500">Belum ada catatan poin atau prestasi.</p>
            ) : (
              (points?.items ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <div>
                    <p className="font-bold">{r.title}</p>
                    <p className="text-slate-500">{r.category} &middot; {r.point_date}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${r.kind === 'prestasi' ? 'siswa-pill-graded' : 'siswa-pill-late'}`}>
                    {r.kind === 'prestasi' ? `+${r.points}` : `-${r.points}`}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="portal-card p-5 space-y-2.5">
            <h3 className="text-sm font-extrabold">Ekstrakurikuler Diikuti</h3>
            {(ekskul?.myExtracurriculars ?? []).length === 0 ? (
              <p className="text-slate-500">Belum terdaftar pada ekstrakurikuler.</p>
            ) : (
              (ekskul?.myExtracurriculars ?? []).map((ex) => (
                <div key={ex.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <strong>{ex.name}</strong>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-graded">{ex.role}</span>
                  </div>
                  <p className="text-slate-500 mt-0.5">{ex.schedule} &middot; {ex.coach}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'akun' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="portal-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Preferensi Akun &amp; Keamanan</h3>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sky-900">
              Login menggunakan kredensial akun (NIS/email &amp; kata sandi) tanpa tantangan 2FA/TOTP sesuai aturan sistem SISTLABUM.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPwModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Ganti Kata Sandi
              </button>
              <button
                type="button"
                onClick={() => setCorrectionOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold cursor-pointer"
              >
                Ajukan Koreksi Data ke TU
              </button>
            </div>
          </div>

          <div className="portal-card p-5 space-y-2.5">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-indigo-600" /> Riwayat Login &amp; Sesi Aktif
            </h3>
            {sessions.length === 0 ? (
              <p className="text-slate-500">Hanya sesi perangkat saat ini yang aktif.</p>
            ) : (
              sessions.map((ses) => (
                <div key={ses.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{ses.device}</p>
                    <p className="text-slate-500">
                      {ses.location || ses.ip_address || '-'} &middot; {ses.last_active_at || 'Aktif'}
                    </p>
                  </div>
                  {ses.is_current ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-graded">Sesi Ini</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await revokeSession.mutateAsync(ses.id);
                          toast.success('Sesi perangkat tersebut telah dikeluarkan.', 'Sesi Dicabut');
                        } catch {
                          toast.error('Gagal mencabut sesi perangkat.', 'Error');
                        }
                      }}
                      className="px-2.5 py-1 rounded-xl border border-rose-200 text-rose-700 font-bold hover:bg-rose-50 cursor-pointer"
                    >
                      Keluarkan
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Footer Koreksi TU */}
      <div className="portal-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <Shield className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Jika terdapat data yang tidak sesuai, ajukan koreksi ke bagian Tata Usaha sekolah.</span>
          <button
            type="button"
            onClick={() => setCorrectionOpen(true)}
            className="px-3 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Ajukan Koreksi
          </button>
        </div>
        <span className="text-slate-500">Terakhir diperbarui: <strong>{profile.lastUpdated}</strong></span>
      </div>

      {/* Modal Koreksi Data ke TU */}
      {correctionOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Ajukan Koreksi Data Resmi ke TU</h3>
              <button type="button" onClick={() => setCorrectionOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Perubahan data identitas resmi (Nama, NISN, TTL, Data Orang Tua) diverifikasi terlebih dahulu oleh staf Tata Usaha.
            </p>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Bagian yang Perlu Dikoreksi</label>
              <select value={correctionField} onChange={(e) => setCorrectionField(e.target.value)} className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs bg-white">
                <option>Alamat / Nomor HP</option>
                <option>Ejaan Nama / TTL</option>
                <option>Data Orang Tua / Wali</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Keterangan Koreksi</label>
              <textarea rows={3} value={correctionNote} onChange={(e) => setCorrectionNote(e.target.value)} placeholder="Tuliskan data yang benar sesuai dokumen resmi..." className="w-full rounded-xl border border-slate-200 p-3 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCorrectionOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">Batal</button>
              <button
                type="button"
                disabled={submitTuCorrection.isPending || !correctionNote.trim()}
                onClick={() => submitTuCorrection.mutate()}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Kirim Pengajuan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ganti Kata Sandi */}
      {pwModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Ganti Kata Sandi Akun</h3>
              <button type="button" onClick={() => setPwModalOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              <div>
                <label className="text-xs font-bold block mb-1">Kata Sandi Saat Ini</label>
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Kata Sandi Baru (min. 8 karakter)</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Konfirmasi Kata Sandi Baru</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPwModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">Batal</button>
              <button
                type="button"
                disabled={changePasswordMutation.isPending || newPassword.length < 8}
                onClick={() => changePasswordMutation.mutate()}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Simpan Kata Sandi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
