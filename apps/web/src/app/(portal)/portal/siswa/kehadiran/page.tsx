'use client';

import React, { useState } from 'react';
import { CalendarDays, Plus, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/api-client';
import { useStudentDashboard } from '@/lib/use-student-data';
import { useStudentAttendance } from '@/features/student-portal/student-portal-api';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

const STATUS_LABEL: Record<string, string> = {
  H: 'Hadir',
  S: 'Sakit',
  I: 'Izin',
  T: 'Terlambat',
  A: 'Alpa',
  L: 'Libur / Belum Ada Catatan',
};

export default function StudentKehadiranPage() {
  const queryClient = useQueryClient();
  const { data: dash } = useStudentDashboard();
  const studentId = (dash as { id?: string } | undefined)?.id;
  const { data, isLoading, isError, refetch } = useStudentAttendance();

  const [modalOpen, setModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'izin' | 'sakit' | 'dispen'>('izin');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const submitLeaveMutation = useMutation({
    mutationFn: async () => {
      if (!studentId) throw new Error('Profil siswa belum termuat.');
      if (!startDate || !reason.trim()) throw new Error('Tanggal dan alasan wajib diisi.');
      const form = new FormData();
      form.append('student_id', studentId);
      form.append('leave_type', leaveType);
      form.append('start_date', startDate);
      form.append('end_date', endDate || startDate);
      form.append('reason', reason.trim());
      return apiClient.post('/leave-requests', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      toast.success('Pengajuan izin berhasil dikirim ke Wali Kelas!', 'Terkirim');
      setModalOpen(false);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['student-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['student-leave-requests'] });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan izin.', 'Gagal');
    },
  });

  if (isLoading) return <StudentLoading label="Memuat rekap kehadiran dan perizinan..." />;
  if (isError || !data) {
    return (
      <StudentError
        message="Gagal memuat data kehadiran. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const s = data.summary;
  const pct = s.persentase ?? 0;
  const dashOffset = Math.round((pct / 100) * 289);

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-indigo-600" />
            <span>Kehadiran &amp; Perizinan Siswa</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Terintegrasi langsung dengan modul Absensi &middot; Siswa tidak dapat mengubah status kehadiran sendiri.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Ajukan Izin / Koreksi</span>
        </button>
      </div>

      {/* 6 Kartu Ringkasan */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Hadir</p><p className="text-2xl font-black text-emerald-600 mt-1">{s.hadir}</p></div>
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Sakit</p><p className="text-2xl font-black text-sky-600 mt-1">{s.sakit}</p></div>
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Izin</p><p className="text-2xl font-black text-violet-600 mt-1">{s.izin}</p></div>
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Alpa</p><p className="text-2xl font-black text-rose-600 mt-1">{s.alpa}</p></div>
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Terlambat</p><p className="text-2xl font-black text-amber-600 mt-1">{s.terlambat}</p></div>
        <div className="portal-card p-3.5"><p className="text-xs font-bold text-slate-500">Persentase</p><p className="text-2xl font-black text-indigo-600 mt-1">{s.persentase != null ? `${s.persentase}%` : '—'}</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Heatmap Bulanan */}
        <div className="lg:col-span-7 portal-card p-5 space-y-3">
          <div>
            <h2 className="text-base font-extrabold">Heatmap Kehadiran ({data.month})</h2>
            <p className="text-xs text-slate-500">Tampilan bulanan ramah layar HP (Mobile-First)</p>
          </div>
          {data.calendarDays.length === 0 ? (
            <StudentEmpty title="Belum ada catatan presensi bulan ini" hint="Heatmap akan terisi otomatis saat presensi kelas dicatat." />
          ) : (
            <div className="grid grid-cols-7 gap-1.5">
              {data.calendarDays.map((d) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${STATUS_LABEL[d.status] || d.status}`}
                  className={`aspect-square rounded-lg flex flex-col items-center justify-center text-[11px] font-bold siswa-heat-${d.status}`}
                >
                  <span>{d.day}</span>
                  <span className="text-[9px] opacity-85">{d.status}</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-full siswa-heat-H">H: Hadir</span>
            <span className="px-2 py-0.5 rounded-full siswa-heat-S">S: Sakit</span>
            <span className="px-2 py-0.5 rounded-full siswa-heat-I">I: Izin</span>
            <span className="px-2 py-0.5 rounded-full siswa-heat-T">T: Terlambat</span>
            <span className="px-2 py-0.5 rounded-full siswa-heat-A">A: Alpa</span>
            <span className="px-2 py-0.5 rounded-full siswa-heat-L">L: Libur</span>
          </div>
        </div>

        {/* Ringkasan Donut + Riwayat Pengajuan */}
        <div className="lg:col-span-5 portal-card p-5 space-y-4">
          <h2 className="text-base font-extrabold">Ringkasan Proporsi Semester</h2>
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
              <circle cx="60" cy="60" r="46" fill="none" stroke="#e2e8f0" strokeWidth="14" />
              <circle
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke="#10b981"
                strokeWidth="14"
                strokeDasharray={`${dashOffset} 289`}
                transform="rotate(-90 60 60)"
              />
              <text x="60" y="65" textAnchor="middle" fontSize="17" fontWeight="800" fill="#0f172a">
                {s.persentase != null ? `${s.persentase}%` : '—'}
              </text>
            </svg>
            <div className="text-xs space-y-1.5 text-slate-700">
              <div>Hadir: <strong>{s.hadir} kali</strong></div>
              <div>Sakit / Izin: <strong>{s.sakit + s.izin} kali</strong></div>
              <div>Terlambat: <strong>{s.terlambat} kali</strong></div>
              <div>Alpa: <strong>{s.alpa} kali</strong></div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Riwayat Pengajuan Perizinan
            </h3>
            {data.permissionRequests.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada pengajuan izin atau koreksi.</p>
            ) : (
              data.permissionRequests.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong>{p.type} &middot; {p.date}</strong>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold siswa-pill-graded">{p.status}</span>
                  </div>
                  <p className="text-slate-500">{p.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Tabel Riwayat Harian */}
      <div className="portal-card p-5 space-y-3">
        <h2 className="text-base font-extrabold">Riwayat Kehadiran Harian</h2>
        {data.dailyLogs.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada riwayat presensi harian tercatat.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2 pr-3 font-bold">Tanggal</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 pr-3 font-bold">Waktu</th>
                  <th className="py-2 pr-3 font-bold">Cakupan Mapel</th>
                  <th className="py-2 font-bold">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.dailyLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-bold">{l.date}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${l.status === 'hadir' ? 'siswa-pill-graded' : l.status === 'terlambat' ? 'siswa-pill-doing' : 'siswa-pill-submitted'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{l.checkIn}</td>
                    <td className="py-2.5 pr-3">{l.subject}</td>
                    <td className="py-2.5 text-slate-600">{l.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Ajukan Izin / Koreksi Kehadiran</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Jenis Pengajuan</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as 'izin' | 'sakit' | 'dispen')}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="izin">Izin Kegiatan / Keluarga</option>
                <option value="sakit">Sakit</option>
                <option value="dispen">Dispensasi / Koreksi Presensi</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Tanggal Mulai</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Tanggal Selesai</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Alasan / Keterangan</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Tuliskan alasan izin atau detail koreksi untuk diperiksa Wali Kelas..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                disabled={submitLeaveMutation.isPending}
                onClick={() => submitLeaveMutation.mutate()}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Kirim ke Wali Kelas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
