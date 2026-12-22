'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CreditCard, Loader2, Printer, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CbtPreparationStepper, CbtStatusNotice } from '@/components/cbt';
import { cbtApi } from '@/features/cbt/cbt-api';
import { ExamItem, ExamParticipantItem, ExamRoomItem } from '@/types/cbt';

function formatSchedule(exam: ExamItem): string {
  const start = new Date(exam.start_at);
  const end = new Date(exam.end_at);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Jadwal belum tersedia';

  const date = start.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const startTime = start.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const endTime = end.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${startTime}–${endTime} WIB`;
}

export default function ParticipantCardsPage() {
  const params = useParams<{ id: string }>();
  const examId = params.id;
  const [exam, setExam] = useState<ExamItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingToken, setIsRefreshingToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadExam = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await cbtApi.getExam(examId);
      setExam(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat kartu peserta.');
    } finally {
      setIsLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (examId) void loadExam();
  }, [examId, loadExam]);

  const rooms = useMemo(() => exam?.rooms ?? [], [exam?.rooms]);
  const participants = useMemo(() => exam?.participants ?? [], [exam?.participants]);
  const roomById = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms]);

  const roomForParticipant = (participant: ExamParticipantItem): ExamRoomItem | undefined => {
    return participant.room_id ? roomById.get(participant.room_id) : rooms[0];
  };

  const handleRegenerateToken = async (room: ExamRoomItem) => {
    setIsRefreshingToken(room.id);
    setError(null);
    try {
      await cbtApi.regenerateExamRoomToken(room.id);
      await loadExam();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui token ruang.');
    } finally {
      setIsRefreshingToken(null);
    }
  };

  if (isLoading) {
    return <div className="flex min-h-[360px] items-center justify-center text-sm text-slate-500">Memuat kartu peserta...</div>;
  }

  if (error || !exam) {
    return (
      <div className="space-y-4">
        <Link href="/admin/cbt/exams" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke jadwal
        </Link>
        <CbtStatusNotice status="disconnected" title="Data kartu belum dapat dimuat" description={error ?? 'Ujian tidak ditemukan.'} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <Link href="/admin/cbt/exams" className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke jadwal
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900"><CreditCard className="h-5 w-5 text-indigo-600" /> Kartu Peserta & Token Ruang</h1>
          <p className="mt-1 text-xs text-slate-500">Cetak nomor peserta untuk siswa dan daftar token untuk pengawas ruang.</p>
        </div>
        <Button onClick={() => window.print()} className="gap-2 bg-indigo-600 text-white hover:bg-indigo-500"><Printer className="h-4 w-4" /> Cetak kartu</Button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card print:hidden">
        <CbtPreparationStepper activeStep={4} completedSteps={[1, 2, 3]} />
      </div>

      <Card className="print:shadow-none">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-lg">{exam.title}</CardTitle>
          <p className="text-xs text-slate-500">{exam.subject?.name ?? 'Mata Pelajaran'} · {formatSchedule(exam)} · {exam.duration_min} menit</p>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <section className="print:hidden" aria-labelledby="token-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 id="token-heading" className="text-sm font-bold text-slate-900">Daftar Token Ruang</h2>
                <p className="text-xs text-slate-500">Token dibagikan kepada pengawas, bukan kepada siswa.</p>
              </div>
              <span className="text-xs font-semibold text-slate-500">{rooms.length} ruang</span>
            </div>
            {rooms.length === 0 ? (
              <CbtStatusNotice status="locked" title="Belum ada ruang ujian" description="Plotkan ruang terlebih dahulu dari halaman jadwal ujian." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {rooms.map((room) => (
                  <div key={room.id} className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{room.room?.name ?? 'Ruang ujian'}</p>
                        <p className="mt-0.5 text-xs text-slate-500">Pengawas: {room.proctor_name ?? 'Belum ditentukan'}</p>
                      </div>
                      <button
                        type="button"
                        className="rounded-md p-1.5 text-indigo-600 hover:bg-white"
                        title="Acak token ruang"
                        onClick={() => void handleRegenerateToken(room)}
                        disabled={isRefreshingToken === room.id}
                      >
                        {isRefreshingToken === room.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="mt-3 rounded-md border border-indigo-200 bg-white px-3 py-2 text-center font-mono text-xl font-bold tracking-[0.25em] text-indigo-700">{room.token}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="cards-heading">
            <div className="mb-3 flex items-center justify-between gap-3 print:hidden">
              <div>
                <h2 id="cards-heading" className="text-sm font-bold text-slate-900">Kartu Peserta</h2>
                <p className="text-xs text-slate-500">Nomor peserta dicetak besar agar mudah dibaca di ruang ujian.</p>
              </div>
              <span className="text-xs font-semibold text-slate-500">{participants.length} peserta</span>
            </div>
            {participants.length === 0 ? (
              <CbtStatusNotice status="locked" title="Belum ada peserta" description="Daftarkan kelas atau siswa dari halaman jadwal ujian sebelum mencetak kartu." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {participants.map((participant, index) => {
                  const room = roomForParticipant(participant);
                  return (
                    <article key={participant.id} className="break-inside-avoid rounded-xl border-2 border-slate-200 bg-white p-5 text-center print:border-slate-400 print:p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Kartu Peserta CBT</p>
                      <p className="mt-2 line-clamp-2 min-h-10 text-sm font-bold text-slate-900">{participant.student?.full_name ?? 'Nama peserta'}</p>
                      <p className="mt-1 text-xs text-slate-500">NIS: {participant.student?.nis ?? '—'}</p>
                      <p className="my-4 font-mono text-3xl font-black tracking-[0.2em] text-indigo-700">{participant.seat_number ?? participant.student?.nis ?? `P-${String(index + 1).padStart(3, '0')}`}</p>
                      <div className="border-t border-dashed border-slate-300 pt-3 text-xs text-slate-600">
                        <p>{room?.room?.name ?? 'Ruang belum ditentukan'}</p>
                        <p className="mt-1 font-medium">{exam.subject?.name ?? 'Mata Pelajaran'}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
