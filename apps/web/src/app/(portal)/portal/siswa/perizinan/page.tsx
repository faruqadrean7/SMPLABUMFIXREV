'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Paperclip,
  Send,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/api-client';
import type { ApiResponse } from '@/types/api';
import { useStudentDashboard } from '@/lib/use-student-data';
import { StudentPageHeader, SectionCard } from '@/features/portal/mascot/student-ui';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';

interface LeaveRequestItem {
  id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  decision_notes?: string | null;
  attachment_file?: { id: string; original_name?: string; url?: string } | null;
  created_at?: string;
}

const STATUS_STYLE: Record<string, string> = {
  menunggu: 'bg-amber-50 text-amber-800 border-amber-200',
  disetujui: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ditolak: 'bg-rose-50 text-rose-800 border-rose-200',
};

const STATUS_LABEL: Record<string, string> = {
  menunggu: 'Menunggu persetujuan',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

const TYPE_LABEL: Record<string, string> = {
  sakit: 'Sakit',
  izin: 'Izin',
  dispen: 'Dispensasi',
};

function formatDate(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function StudentPerizinanPage() {
  const queryClient = useQueryClient();
  const { data: dash } = useStudentDashboard();
  const studentId = (dash as { id?: string } | undefined)?.id;

  const [leaveType, setLeaveType] = useState<'sakit' | 'izin' | 'dispen'>('sakit');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const listQuery = useQuery({
    queryKey: ['student-leave-requests'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<LeaveRequestItem[]> & { data: LeaveRequestItem[] }>(
        '/leave-requests',
        { params: { per_page: 20 } }
      );
      const payload = res.data as unknown as { data: LeaveRequestItem[] };
      return payload.data ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!studentId) throw new Error('Data siswa belum termuat. Muat ulang halaman.');
      if (!startDate || !endDate) throw new Error('Tanggal mulai dan selesai wajib diisi.');
      if (!reason.trim()) throw new Error('Alasan izin wajib diisi.');

      const form = new FormData();
      form.append('student_id', studentId);
      form.append('leave_type', leaveType);
      form.append('start_date', startDate);
      form.append('end_date', endDate);
      form.append('reason', reason.trim());
      if (file) form.append('attachment_file', file);

      return apiClient.post('/leave-requests', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      toast.success('Permohonan izin terkirim dan menunggu persetujuan wali kelas.');
      setStartDate('');
      setEndDate('');
      setReason('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['student-leave-requests'] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Gagal mengirim permohonan izin.';
      toast.error(message);
    },
  });

  const requests = listQuery.data ?? [];
  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'menunggu').length,
    [requests]
  );

  return (
    <div className="space-y-4">
      <StudentPageHeader
        title="Perizinan"
        subtitle="Ajukan izin tidak masuk beserta surat, lalu pantau persetujuannya."
        icon={CalendarDays}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionCard title="Ajukan izin baru">
            <div className="space-y-3">
              <div>
                <label htmlFor="leave-type" className="text-xs font-bold text-slate-700">
                  Jenis izin
                </label>
                <select
                  id="leave-type"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as 'sakit' | 'izin' | 'dispen')}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-400 focus:outline-none"
                >
                  <option value="sakit">Sakit</option>
                  <option value="izin">Izin</option>
                  <option value="dispen">Dispensasi</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="start-date" className="text-xs font-bold text-slate-700">
                    Mulai
                  </label>
                  <input
                    id="start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="end-date" className="text-xs font-bold text-slate-700">
                    Selesai
                  </label>
                  <input
                    id="end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reason" className="text-xs font-bold text-slate-700">
                  Alasan
                </label>
                <textarea
                  id="reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: demam dan disarankan istirahat oleh dokter."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="attachment" className="text-xs font-bold text-slate-700">
                  Surat atau keterangan dokter <span className="font-medium text-slate-400">(opsional)</span>
                </label>
                <label
                  htmlFor="attachment"
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate">{file ? file.name : 'Pilih berkas (PDF/JPG, maks. 5 MB)'}</span>
                </label>
                <input
                  id="attachment"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  className="sr-only"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>

              <button
                type="button"
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-950 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {createMutation.isPending ? 'Mengirim...' : 'Kirim permohonan'}
              </button>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Permohonan diteruskan ke wali kelas. Setelah disetujui, izin tercatat pada presensi dan
                terlihat oleh orang tua.
              </p>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-7">
          <SectionCard title={pendingCount > 0 ? `Riwayat izin (${pendingCount} menunggu)` : 'Riwayat izin'}>
            {listQuery.isLoading ? (
              <LoadingSpinner label="Memuat riwayat izin..." size="sm" />
            ) : listQuery.isError ? (
              <EmptyState title="Gagal memuat riwayat" description="Periksa koneksi lalu coba lagi." />
            ) : requests.length === 0 ? (
              <EmptyState
                title="Belum ada permohonan izin"
                description="Permohonan yang kamu ajukan akan tampil di sini beserta statusnya."
              />
            ) : (
              <div className="space-y-2">
                {requests.map((req) => (
                  <div key={req.id} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          {TYPE_LABEL[req.leave_type] ?? req.leave_type}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-600">
                          <Clock className="h-3 w-3" />
                          {formatDate(req.start_date)} – {formatDate(req.end_date)}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          STATUS_STYLE[req.status] ?? 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {req.status === 'disetujui' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : req.status === 'ditolak' ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {STATUS_LABEL[req.status] ?? req.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{req.reason}</p>
                    {req.decision_notes ? (
                      <p className="mt-1 text-[11px] text-slate-500">Catatan wali kelas: {req.decision_notes}</p>
                    ) : null}
                    {req.attachment_file?.url ? (
                      <a
                        href={req.attachment_file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        {req.attachment_file.original_name ?? 'Lihat surat'}
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
