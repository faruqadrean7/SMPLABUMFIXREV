'use client';

import React, { useEffect, useState } from 'react';
import { absensiApi } from '@/features/absensi/absensi-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, QrCode } from 'lucide-react';

export function AbsensiSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [recap, setRecap] = useState<Record<string, number>>({});
  const [qrSessions, setQrSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [numA, setNumA] = useState('');
  const [numB, setNumB] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isWritable = submoduleSlug !== 'rekap-kehadiran';

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (submoduleSlug === 'rekap-kehadiran') {
        setRecap(await absensiApi.getRecap());
      } else if (submoduleSlug === 'qr-code') {
        const [sessions, logs] = await Promise.all([
          absensiApi.listQrSessions(),
          absensiApi.listScanLogs({ source: 'qr_code' }),
        ]);
        setQrSessions(sessions);
        setRows(logs);
      } else if (submoduleSlug === 'fingerprint') {
        setRows(await absensiApi.listScanLogs({ source: 'fingerprint' }));
      } else if (submoduleSlug === 'keterlambatan') {
        setRows(await absensiApi.listScanLogs({ late_only: true }));
      } else if (submoduleSlug === 'kegiatan') {
        setRows(await absensiApi.listEventLogs());
      } else if (submoduleSlug === 'notifikasi-orang-tua') {
        setRows(await absensiApi.listParentNotifications());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Absensi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (submoduleSlug === 'qr-code') {
        await absensiApi.createQrSession({ title: fieldA, valid_date: dateVal });
      } else if (submoduleSlug === 'fingerprint' || submoduleSlug === 'keterlambatan') {
        await absensiApi.recordScan({
          source: submoduleSlug === 'fingerprint' ? 'fingerprint' : 'qr_code',
          person_name: fieldA,
          person_identifier: fieldB || undefined,
          late_minutes: Number(numA || (submoduleSlug === 'keterlambatan' ? 15 : 0)),
        });
      } else if (submoduleSlug === 'kegiatan') {
        await absensiApi.createEventLog({
          event_name: fieldA,
          event_date: dateVal,
          total_participants: Number(numA || 0),
          present_count: Number(numB || 0),
        });
      } else if (submoduleSlug === 'notifikasi-orang-tua') {
        await absensiApi.sendParentNotification({
          student_name: fieldA,
          guardian_phone: fieldB || undefined,
          attendance_status: 'alpha',
          message: `Pemberitahuan ketidakhadiran ananda ${fieldA} pada tanggal ${dateVal}.`,
        });
      }
      setFieldA('');
      setFieldB('');
      setNumA('');
      setNumB('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data absensi.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">06. Absensi</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">
            {submoduleSlug.replace(/-/g, ' ')}
          </h1>
        </div>
        {isWritable && (
          <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {submoduleSlug === 'qr-code' ? 'Buat Sesi QR Baru' : 'Tambah / Catat'}
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}

      {submoduleSlug === 'qr-code' && qrSessions.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {qrSessions.slice(0, 3).map((s) => (
            <Card key={s.id} className="border-blue-200 bg-blue-50/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 text-blue-600" />
                  {s.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                <p className="font-mono font-bold text-blue-800">{s.session_code}</p>
                <p className="text-slate-500 mt-1">Berlaku: {s.valid_date}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && isWritable && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Input Absensi</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'qr-code'
                    ? 'Judul Sesi QR'
                    : submoduleSlug === 'kegiatan'
                      ? 'Nama Kegiatan'
                      : 'Nama Siswa / Pegawai'}
                </label>
                <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
              </div>
              {submoduleSlug !== 'qr-code' && submoduleSlug !== 'kegiatan' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {submoduleSlug === 'notifikasi-orang-tua' ? 'No. WhatsApp Orang Tua' : 'NIS / NIP / ID Mesin'}
                  </label>
                  <Input value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                </div>
              )}
              {(submoduleSlug === 'fingerprint' || submoduleSlug === 'keterlambatan') && (
                <div>
                  <label className="block text-xs font-medium mb-1">Menit Terlambat (0 jika tepat waktu)</label>
                  <Input type="number" value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                </div>
              )}
              {submoduleSlug === 'kegiatan' && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">Total Peserta</label>
                    <Input type="number" required value={numA} onChange={(e) => setNumA(e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jumlah Hadir</label>
                    <Input type="number" required value={numB} onChange={(e) => setNumB(e.target.value)} className="text-xs" />
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Tanggal</label>
                <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" size="sm" className="text-xs">Simpan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {submoduleSlug === 'rekap-kehadiran' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Presensi KBM</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{recap.kbm_attendance_records ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Presensi Staf/Guru</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{recap.staff_attendance_records ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Scan QR / Fingerprint</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{recap.scan_logs_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Catatan Terlambat</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-amber-600">{recap.late_logs_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Absensi Kegiatan</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{recap.event_logs_total ?? 0}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-slate-500">Notifikasi Ortu Terkirim</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-emerald-600">{recap.parent_notifications_sent ?? 0}</CardContent></Card>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Riwayat Data Absensi</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data absensi...</p>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Nama / Kegiatan</th>
                      <th className="px-3 py-2">Detail</th>
                      <th className="px-3 py-2">Waktu / Tanggal</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((r: any) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {r.person_name || r.event_name || r.student_name || '-'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {r.late_minutes > 0
                            ? `Terlambat ${r.late_minutes} menit`
                            : r.present_count !== undefined
                              ? `Hadir ${r.present_count}/${r.total_participants}`
                              : r.guardian_phone || r.source || '-'}
                        </td>
                        <td className="px-3 py-2">{r.scanned_at || r.event_date || r.sent_at || '-'}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{r.status || 'aktif'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
