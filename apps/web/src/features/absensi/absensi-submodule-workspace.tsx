'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  absensiApi,
  AbsensiRecapSummary,
  AbsensiStudentLookup,
  AttendanceEventLog,
  AttendanceParentNotification,
  AttendanceQrSession,
  AttendanceScanLog,
} from '@/features/absensi/absensi-api';
import { AbsensiQrVisual } from '@/features/absensi/absensi-qr-preview';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Copy,
  Edit2,
  ExternalLink,
  Plus,
  Power,
  QrCode,
  ScanLine,
  Search,
  Send,
  Trash2,
} from 'lucide-react';

const ABSENSI_WRITE_PERMISSION = 'academic.attendance.write';

const TARGET_ROLE_LABELS: Record<'siswa' | 'guru_staf' | 'semua', string> = {
  semua: 'Semua (Siswa, Guru & Staf)',
  siswa: 'Khusus Siswa',
  guru_staf: 'Guru & Staf',
};

const ATTENDANCE_STATUS_LABELS: Record<'alpha' | 'terlambat' | 'izin' | 'sakit', string> = {
  alpha: 'Alpha / Tanpa Keterangan',
  terlambat: 'Terlambat Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
};

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string } }; message?: string };
    return maybe.response?.data?.message || maybe.message || fallback;
  }
  return fallback;
}

function formatTime(val?: string | null): string {
  if (!val) return '-';
  if (val.length <= 10) return val;
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function defaultParentMessage(
  status: 'alpha' | 'terlambat' | 'izin' | 'sakit',
  studentName: string,
  dateVal: string
): string {
  const cleanName = studentName.trim() || 'Ananda';
  switch (status) {
    case 'terlambat':
      return `Pemberitahuan kepada Orang Tua/Wali: ${cleanName} tercatat hadir terlambat ke sekolah pada tanggal ${dateVal}. Mohon perhatian dan pembinaannya.`;
    case 'izin':
      return `Konfirmasi kepada Orang Tua/Wali: ${cleanName} tercatat izin pada tanggal ${dateVal}.`;
    case 'sakit':
      return `Konfirmasi kepada Orang Tua/Wali: ${cleanName} tercatat sakit pada tanggal ${dateVal}. Semoga lekas sembuh.`;
    case 'alpha':
    default:
      return `Pemberitahuan ketidakhadiran (Alpha) ${cleanName} pada tanggal ${dateVal}. Mohon konfirmasi kepada wali kelas atau admin absensi.`;
  }
}

type DeleteTarget =
  | { kind: 'qr_session'; id: string; label: string }
  | { kind: 'scan_log'; id: string; label: string }
  | { kind: 'event_log'; id: string; label: string }
  | { kind: 'parent_notif'; id: string; label: string };

export function AbsensiSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const submoduleMeta = ECOSYSTEM_MODULES.absensi?.submodules?.[submoduleSlug];

  const [qrSessions, setQrSessions] = useState<AttendanceQrSession[]>([]);
  const [scanLogs, setScanLogs] = useState<AttendanceScanLog[]>([]);
  const [eventLogs, setEventLogs] = useState<AttendanceEventLog[]>([]);
  const [parentNotifs, setParentNotifs] = useState<AttendanceParentNotification[]>([]);
  const [students, setStudents] = useState<AbsensiStudentLookup[]>([]);
  const [recap, setRecap] = useState<AbsensiRecapSummary>({
    kbm_attendance_records: 0,
    staff_attendance_records: 0,
    scan_logs_total: 0,
    late_logs_total: 0,
    event_logs_total: 0,
    parent_notifications_sent: 0,
    monthly_classes: [],
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [notifStatusFilter, setNotifStatusFilter] = useState('');

  // Form visibility & modes
  const [showForm, setShowForm] = useState(false);
  const [showQrCheckInForm, setShowQrCheckInForm] = useState(false);
  const [editingScan, setEditingScan] = useState<AttendanceScanLog | null>(null);
  const [editingEvent, setEditingEvent] = useState<AttendanceEventLog | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Shared form fields
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedQrSessionId, setSelectedQrSessionId] = useState('');
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [roleLabel, setRoleLabel] = useState<'Siswa' | 'Guru' | 'Staf'>('Siswa');
  const [qrTargetRole, setQrTargetRole] = useState<'siswa' | 'guru_staf' | 'semua'>('semua');
  const [lateSource, setLateSource] = useState<'qr_code' | 'fingerprint'>('qr_code');
  const [numA, setNumA] = useState('');
  const [numB, setNumB] = useState('');
  const [notesVal, setNotesVal] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  // Parent Notification specific fields
  const [attendanceStatus, setAttendanceStatus] = useState<'alpha' | 'terlambat' | 'izin' | 'sakit'>('alpha');
  const [channel, setChannel] = useState<'whatsapp' | 'push'>('whatsapp');
  const [customMessage, setCustomMessage] = useState('');
  const [messageDirty, setMessageDirty] = useState(false);

  const isWritable = submoduleSlug !== 'rekap-kehadiran';

  const resetFormState = useCallback(() => {
    setSelectedStudentId('');
    setSelectedQrSessionId('');
    setFieldA('');
    setFieldB('');
    setRoleLabel('Siswa');
    setQrTargetRole('semua');
    setLateSource('qr_code');
    setNumA('');
    setNumB('');
    setNotesVal('');
    const today = new Date().toISOString().slice(0, 10);
    setDateVal(today);
    setAttendanceStatus('alpha');
    setChannel('whatsapp');
    setCustomMessage(defaultParentMessage('alpha', '', today));
    setMessageDirty(false);
    setEditingScan(null);
    setEditingEvent(null);
  }, []);

  // Reset form/filter states when switching between submodules
  useEffect(() => {
    setShowForm(false);
    setShowQrCheckInForm(false);
    setError(null);
    setNotice(null);
    setSearchQuery('');
    setDateFilter('');
    setNotifStatusFilter('');
    resetFormState();
  }, [submoduleSlug, resetFormState]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const searchParam = searchQuery.trim() || undefined;
      const dateParam = dateFilter || undefined;

      if (submoduleSlug === 'rekap-kehadiran') {
        setRecap(await absensiApi.getRecap(monthFilter));
      } else if (submoduleSlug === 'qr-code') {
        const [sessions, logs, studentList] = await Promise.all([
          absensiApi.listQrSessions({ search: searchParam, valid_date: dateParam }),
          absensiApi.listScanLogs({ source: 'qr_code', search: searchParam, date: dateParam }),
          absensiApi.listStudents(),
        ]);
        setQrSessions(sessions);
        setScanLogs(logs);
        setStudents(studentList);
        const firstActive = sessions.find((s) => s.is_active);
        if (firstActive && !selectedQrSessionId) {
          setSelectedQrSessionId(firstActive.id);
        }
      } else if (submoduleSlug === 'fingerprint') {
        setScanLogs(
          await absensiApi.listScanLogs({
            source: 'fingerprint',
            search: searchParam,
            date: dateParam,
          })
        );
      } else if (submoduleSlug === 'keterlambatan') {
        const [logs, studentList] = await Promise.all([
          absensiApi.listScanLogs({ late_only: true, search: searchParam, date: dateParam }),
          absensiApi.listStudents(),
        ]);
        setScanLogs(logs);
        setStudents(studentList);
      } else if (submoduleSlug === 'kegiatan') {
        setEventLogs(await absensiApi.listEventLogs({ search: searchParam, date: dateParam }));
      } else if (submoduleSlug === 'notifikasi-orang-tua') {
        const [notifs, studentList] = await Promise.all([
          absensiApi.listParentNotifications({
            search: searchParam,
            attendance_status: notifStatusFilter || undefined,
          }),
          absensiApi.listStudents(),
        ]);
        setParentNotifs(notifs);
        setStudents(studentList);
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memuat data Absensi.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, searchQuery, dateFilter, monthFilter, notifStatusFilter, selectedQrSessionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeQrSessions = useMemo(
    () => qrSessions.filter((s) => s.is_active),
    [qrSessions]
  );

  function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    const picked = students.find((s) => s.id === studentId);
    if (!picked) return;

    setFieldA(picked.full_name);
    if (submoduleSlug === 'notifikasi-orang-tua') {
      setFieldB(picked.guardian_phone ?? '');
      if (!messageDirty) {
        setCustomMessage(defaultParentMessage(attendanceStatus, picked.full_name, dateVal));
      }
    } else {
      setFieldB(picked.class_name || picked.nis || '');
      setRoleLabel('Siswa');
    }
  }

  function handleChangeNotifStatus(nextStatus: 'alpha' | 'terlambat' | 'izin' | 'sakit') {
    setAttendanceStatus(nextStatus);
    if (!messageDirty) {
      setCustomMessage(defaultParentMessage(nextStatus, fieldA, dateVal));
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setNotice(`Kode QR siap disalin: ${code}`);
    }
  }

  async function handleToggleQrActive(session: AttendanceQrSession) {
    setError(null);
    setNotice(null);
    try {
      await absensiApi.updateQrSession(session.id, { is_active: !session.is_active });
      setNotice(
        session.is_active
          ? `Sesi QR "${session.title}" telah dinonaktifkan.`
          : `Sesi QR "${session.title}" diaktifkan kembali.`
      );
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal mengubah status sesi QR.'));
    }
  }

  function handleStartEditScan(log: AttendanceScanLog) {
    setEditingScan(log);
    setShowForm(true);
    setShowQrCheckInForm(false);
    setFieldA(log.person_name);
    setFieldB(log.person_identifier ?? '');
    const normalizedRole =
      log.role_label === 'Guru' || log.role_label === 'Staf' ? log.role_label : 'Siswa';
    setRoleLabel(normalizedRole);
    setNumA(String(log.late_minutes ?? 0));
  }

  function handleStartEditEvent(ev: AttendanceEventLog) {
    setEditingEvent(ev);
    setShowForm(true);
    setFieldA(ev.event_name);
    setDateVal(ev.event_date.slice(0, 10));
    setNumA(String(ev.total_participants));
    setNumB(String(ev.present_count));
    setNotesVal(ev.notes ?? '');
  }

  async function handleCheckInQrSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await absensiApi.checkInQr({
        qr_session_id: selectedQrSessionId || undefined,
        student_id: selectedStudentId || undefined,
        person_name: fieldA || undefined,
        person_identifier: fieldB || undefined,
        role_label: roleLabel,
        late_minutes: Number(numA || 0),
      });
      setNotice('Check-in QR berhasil dicatat.');
      resetFormState();
      setShowQrCheckInForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal mencatat check-in QR.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (submoduleSlug === 'qr-code') {
        await absensiApi.createQrSession({
          title: fieldA,
          target_role: qrTargetRole,
          valid_date: dateVal,
        });
        setNotice('Sesi QR absensi baru berhasil dibuat.');
      } else if (submoduleSlug === 'fingerprint' || submoduleSlug === 'keterlambatan') {
        if (editingScan) {
          await absensiApi.updateScanLog(editingScan.id, {
            person_name: fieldA,
            person_identifier: fieldB || null,
            role_label: roleLabel,
            late_minutes: Number(numA || 0),
          });
          setNotice('Catatan presensi berhasil diperbarui.');
        } else {
          await absensiApi.recordScan({
            student_id: selectedStudentId || undefined,
            source: submoduleSlug === 'fingerprint' ? 'fingerprint' : lateSource,
            person_name: fieldA,
            person_identifier: fieldB || undefined,
            role_label: roleLabel,
            late_minutes: Number(numA || (submoduleSlug === 'keterlambatan' ? 15 : 0)),
          });
          setNotice(
            submoduleSlug === 'keterlambatan'
              ? 'Catatan keterlambatan berhasil disimpan.'
              : 'Log fingerprint berhasil dicatat.'
          );
        }
      } else if (submoduleSlug === 'kegiatan') {
        const total = Number(numA || 0);
        const present = Number(numB || 0);
        if (present > total) {
          setError('Jumlah hadir tidak boleh melebihi total peserta.');
          setSubmitting(false);
          return;
        }
        if (editingEvent) {
          await absensiApi.updateEventLog(editingEvent.id, {
            event_name: fieldA,
            event_date: dateVal,
            total_participants: total,
            present_count: present,
            notes: notesVal || null,
          });
          setNotice('Absensi kegiatan berhasil diperbarui.');
        } else {
          await absensiApi.createEventLog({
            event_name: fieldA,
            event_date: dateVal,
            total_participants: total,
            present_count: present,
            notes: notesVal || undefined,
          });
          setNotice('Absensi kegiatan berhasil disimpan.');
        }
      } else if (submoduleSlug === 'notifikasi-orang-tua') {
        const res = await absensiApi.sendParentNotification({
          student_id: selectedStudentId || undefined,
          student_name: fieldA,
          guardian_phone: fieldB || undefined,
          attendance_status: attendanceStatus,
          channel,
          message: customMessage.trim() || defaultParentMessage(attendanceStatus, fieldA, dateVal),
        });
        setNotice(
          res.status === 'terkirim'
            ? `Notifikasi ${channel === 'whatsapp' ? 'WhatsApp' : 'Push Portal'} berhasil diproses untuk ${res.student_name}.`
            : `Notifikasi tersimpan dengan status gagal — periksa nomor WA / akun Wali Murid.`
        );
      }

      resetFormState();
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menyimpan data absensi.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      if (deleteTarget.kind === 'qr_session') {
        await absensiApi.deleteQrSession(deleteTarget.id);
      } else if (deleteTarget.kind === 'scan_log') {
        await absensiApi.deleteScanLog(deleteTarget.id);
      } else if (deleteTarget.kind === 'event_log') {
        await absensiApi.deleteEventLog(deleteTarget.id);
      } else if (deleteTarget.kind === 'parent_notif') {
        await absensiApi.deleteParentNotification(deleteTarget.id);
      }
      setNotice(`Data "${deleteTarget.label}" berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menghapus data absensi.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">06. Absensi</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {submoduleMeta?.title ?? submoduleSlug.replace(/-/g, ' ')}
          </h1>
          {submoduleMeta?.description && (
            <p className="mt-0.5 text-xs text-slate-500">{submoduleMeta.description}</p>
          )}
        </div>
        {isWritable && (
          <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
            <div className="flex flex-wrap items-center gap-2">
              {submoduleSlug === 'qr-code' && activeQrSessions.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    resetFormState();
                    if (activeQrSessions[0]) setSelectedQrSessionId(activeQrSessions[0].id);
                    setShowForm(false);
                    setShowQrCheckInForm((v) => !v);
                  }}
                  className="gap-1.5 text-xs"
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  Catat Check-in QR
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => {
                  if (showForm && (editingScan || editingEvent)) {
                    resetFormState();
                    setShowForm(false);
                    return;
                  }
                  resetFormState();
                  setShowQrCheckInForm(false);
                  setShowForm((v) => !v);
                }}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                {submoduleSlug === 'qr-code'
                  ? 'Buat Sesi QR Baru'
                  : submoduleSlug === 'notifikasi-orang-tua'
                    ? 'Kirim Notifikasi Ortu'
                    : 'Tambah / Catat'}
              </Button>
            </div>
          </PermissionGate>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-4 pb-4">
          {submoduleSlug === 'rekap-kehadiran' ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="absensi-recap-month" className="text-xs font-medium text-slate-600">
                  Periode Bulan:
                </label>
                <Input
                  id="absensi-recap-month"
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-44 text-xs"
                />
              </div>
              <Badge variant="outline" className="text-xs">
                Sesi QR Aktif: {recap.qr_active_sessions_count ?? 0}
              </Badge>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, NIS/NIP, kode QR, atau kegiatan..."
                  className="pl-8 text-xs"
                />
              </div>
              {submoduleSlug === 'notifikasi-orang-tua' ? (
                <select
                  aria-label="Filter Status Kehadiran"
                  value={notifStatusFilter}
                  onChange={(e) => setNotifStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="alpha">Alpha</option>
                  <option value="terlambat">Terlambat</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                </select>
              ) : (
                <Input
                  aria-label="Filter Tanggal"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-40 text-xs"
                />
              )}
              {(searchQuery || dateFilter || notifStatusFilter) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  onClick={() => {
                    setSearchQuery('');
                    setDateFilter('');
                    setNotifStatusFilter('');
                  }}
                >
                  Reset Filter
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* QR Sessions Cards with Visual QR SVG */}
      {submoduleSlug === 'qr-code' && qrSessions.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {qrSessions.slice(0, 6).map((s) => (
            <Card
              key={s.id}
              className={s.is_active ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 bg-slate-50/70'}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-xs font-semibold flex items-center gap-1.5">
                    <QrCode className="h-4 w-4 text-blue-600 shrink-0" />
                    <span>{s.title}</span>
                  </CardTitle>
                  <Badge variant={s.is_active ? 'success' : 'outline'} className="text-[10px]">
                    {s.is_active ? 'Aktif' : 'Ditutup'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="text-xs space-y-3">
                <div className="flex items-center gap-3">
                  <AbsensiQrVisual code={s.session_code} size={84} inactive={!s.is_active} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-mono font-bold text-blue-900 break-all">{s.session_code}</p>
                    <p className="text-slate-600">Target: {TARGET_ROLE_LABELS[s.target_role] ?? s.target_role}</p>
                    <p className="text-slate-500">Berlaku: {s.valid_date}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px] gap-1"
                    onClick={() => void handleCopyCode(s.session_code)}
                  >
                    <Copy className="h-3 w-3" />
                    {copiedCode === s.session_code ? 'Tersalin' : 'Salin Kode'}
                  </Button>
                  <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
                    {s.is_active && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px] gap-1"
                        onClick={() => {
                          resetFormState();
                          setSelectedQrSessionId(s.id);
                          setShowForm(false);
                          setShowQrCheckInForm(true);
                        }}
                      >
                        <ScanLine className="h-3 w-3" />
                        Scan
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px] gap-1"
                      onClick={() => void handleToggleQrActive(s)}
                    >
                      <Power className="h-3 w-3" />
                      {s.is_active ? 'Tutup' : 'Aktifkan'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Hapus sesi QR ${s.title}`}
                      className="h-7 px-2 text-[11px] text-rose-600 hover:text-rose-700"
                      onClick={() =>
                        setDeleteTarget({ kind: 'qr_session', id: s.id, label: s.title })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </PermissionGate>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Quick QR Check-in Form */}
      {showQrCheckInForm && submoduleSlug === 'qr-code' && (
        <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
          <Card className="border-blue-200">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Check-in QR Cepat</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCheckInQrSubmit} className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium mb-1">Sesi QR Aktif</label>
                  <select
                    required
                    value={selectedQrSessionId}
                    onChange={(e) => setSelectedQrSessionId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="">-- Pilih Sesi QR --</option>
                    {activeQrSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.session_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Pilih Siswa (Opsional)</label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => handleSelectStudent(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="">-- Input Manual / Guru / Staf --</option>
                    {students.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.full_name} {stu.class_name ? `(${stu.class_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Nama Siswa / Pegawai</label>
                  <Input
                    required={!selectedStudentId}
                    value={fieldA}
                    onChange={(e) => setFieldA(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Peran & Lokasi/Kelas</label>
                  <div className="flex gap-2">
                    <select
                      value={roleLabel}
                      onChange={(e) => setRoleLabel(e.target.value as 'Siswa' | 'Guru' | 'Staf')}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="Siswa">Siswa</option>
                      <option value="Guru">Guru</option>
                      <option value="Staf">Staf</option>
                    </select>
                    <Input
                      placeholder="Kelas / Gerbang"
                      value={fieldB}
                      onChange={(e) => setFieldB(e.target.value)}
                      className="text-xs flex-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Menit Terlambat (0 jika tepat waktu)</label>
                  <Input
                    type="number"
                    min={0}
                    value={numA}
                    onChange={(e) => setNumA(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setShowQrCheckInForm(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                    {submitting ? 'Menyimpan...' : 'Catat Check-in'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {/* Create / Edit Submodule Form */}
      {showForm && isWritable && (
        <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {editingScan
                  ? 'Edit Catatan Presensi'
                  : editingEvent
                    ? 'Edit Absensi Kegiatan'
                    : submoduleSlug === 'notifikasi-orang-tua'
                      ? 'Kirim Notifikasi Orang Tua'
                      : 'Input Absensi'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {(submoduleSlug === 'keterlambatan' || submoduleSlug === 'notifikasi-orang-tua') &&
                  !editingScan && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">
                        Pilih Siswa dari Direktori Sekolah (Opsional — otomatis mengisi kelas & kontak wali)
                      </label>
                      <select
                        aria-label="Pilih Siswa"
                        value={selectedStudentId}
                        onChange={(e) => handleSelectStudent(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Input Manual / Pilih Siswa --</option>
                        {students.map((stu) => (
                          <option key={stu.id} value={stu.id}>
                            {stu.full_name}
                            {stu.class_name ? ` - ${stu.class_name}` : ''}
                            {stu.guardian_phone ? ` (${stu.guardian_phone})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {submoduleSlug === 'qr-code'
                      ? 'Judul Sesi QR'
                      : submoduleSlug === 'kegiatan'
                        ? 'Nama Kegiatan'
                        : 'Nama Siswa / Pegawai'}
                  </label>
                  <Input
                    required
                    value={fieldA}
                    onChange={(e) => {
                      setFieldA(e.target.value);
                      if (submoduleSlug === 'notifikasi-orang-tua' && !messageDirty) {
                        setCustomMessage(defaultParentMessage(attendanceStatus, e.target.value, dateVal));
                      }
                    }}
                    className="text-xs"
                  />
                </div>

                {submoduleSlug === 'qr-code' && (
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Peran</label>
                    <select
                      aria-label="Target Peran"
                      value={qrTargetRole}
                      onChange={(e) =>
                        setQrTargetRole(e.target.value as 'siswa' | 'guru_staf' | 'semua')
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="semua">Semua (Siswa, Guru & Staf)</option>
                      <option value="siswa">Khusus Siswa</option>
                      <option value="guru_staf">Guru & Staf</option>
                    </select>
                  </div>
                )}

                {submoduleSlug !== 'qr-code' && submoduleSlug !== 'kegiatan' && (
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'notifikasi-orang-tua'
                        ? 'No. WhatsApp Orang Tua'
                        : submoduleSlug === 'keterlambatan'
                          ? 'Kelas / Unit'
                          : 'ID Mesin / NIP / NIS'}
                    </label>
                    <Input value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                  </div>
                )}

                {(submoduleSlug === 'fingerprint' || submoduleSlug === 'keterlambatan') && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Peran</label>
                      <select
                        aria-label="Peran"
                        value={roleLabel}
                        onChange={(e) => setRoleLabel(e.target.value as 'Siswa' | 'Guru' | 'Staf')}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="Siswa">Siswa</option>
                        <option value="Guru">Guru</option>
                        <option value="Staf">Staf</option>
                      </select>
                    </div>
                    {submoduleSlug === 'keterlambatan' && !editingScan && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Sumber Pencatatan</label>
                        <select
                          aria-label="Sumber Pencatatan"
                          value={lateSource}
                          onChange={(e) =>
                            setLateSource(e.target.value as 'qr_code' | 'fingerprint')
                          }
                          className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                        >
                          <option value="qr_code">Gerbang / QR Code</option>
                          <option value="fingerprint">Mesin Fingerprint</option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {submoduleSlug === 'keterlambatan'
                          ? 'Menit Terlambat'
                          : 'Menit Terlambat (0 jika tepat waktu)'}
                      </label>
                      <Input
                        type="number"
                        min={submoduleSlug === 'keterlambatan' ? 1 : 0}
                        value={numA}
                        onChange={(e) => setNumA(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'kegiatan' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Total Peserta</label>
                      <Input
                        type="number"
                        min={1}
                        required
                        value={numA}
                        onChange={(e) => setNumA(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jumlah Hadir</label>
                      <Input
                        type="number"
                        min={0}
                        required
                        value={numB}
                        onChange={(e) => setNumB(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Catatan Kegiatan (Opsional)</label>
                      <Input
                        value={notesVal}
                        onChange={(e) => setNotesVal(e.target.value)}
                        placeholder="Contoh: Dilaksanakan di lapangan utama"
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {submoduleSlug === 'notifikasi-orang-tua' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Status Kehadiran</label>
                      <select
                        aria-label="Status Kehadiran"
                        value={attendanceStatus}
                        onChange={(e) =>
                          handleChangeNotifStatus(
                            e.target.value as 'alpha' | 'terlambat' | 'izin' | 'sakit'
                          )
                        }
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="alpha">Alpha (Tanpa Keterangan)</option>
                        <option value="terlambat">Terlambat</option>
                        <option value="izin">Izin</option>
                        <option value="sakit">Sakit</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kanal Pengiriman</label>
                      <select
                        aria-label="Kanal Pengiriman"
                        value={channel}
                        onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'push')}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="whatsapp">WhatsApp Gateway / Link WA</option>
                        <option value="push">Push / Inbox Portal Wali Murid</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Isi Pesan ke Orang Tua</label>
                      <textarea
                        rows={3}
                        required
                        value={customMessage}
                        onChange={(e) => {
                          setMessageDirty(true);
                          setCustomMessage(e.target.value);
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal</label>
                  <Input
                    type="date"
                    required
                    value={dateVal}
                    onChange={(e) => {
                      setDateVal(e.target.value);
                      if (submoduleSlug === 'notifikasi-orang-tua' && !messageDirty) {
                        setCustomMessage(defaultParentMessage(attendanceStatus, fieldA, e.target.value));
                      }
                    }}
                    className="text-xs"
                  />
                </div>

                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      resetFormState();
                      setShowForm(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="gap-1.5 text-xs">
                    {submoduleSlug === 'notifikasi-orang-tua' && <Send className="h-3.5 w-3.5" />}
                    {submitting
                      ? 'Menyimpan...'
                      : submoduleSlug === 'notifikasi-orang-tua'
                        ? 'Kirim Notifikasi'
                        : editingScan || editingEvent
                          ? 'Simpan Perubahan'
                          : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {/* Content Area */}
      {submoduleSlug === 'rekap-kehadiran' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Presensi KBM</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {recap.kbm_attendance_records ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Presensi Staf/Guru</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {recap.staff_attendance_records ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Scan QR / Fingerprint</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{recap.scan_logs_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Catatan Terlambat</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-amber-600">
                {recap.late_logs_total ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Absensi Kegiatan</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{recap.event_logs_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Notifikasi Ortu Terkirim</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-emerald-600">
                {recap.parent_notifications_sent ?? 0}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                Rekap Kehadiran Bulanan Per Kelas & Unit ({recap.month ?? monthFilter})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-6 text-center text-xs text-slate-500">Memuat rekap bulanan...</p>
              ) : (recap.monthly_classes ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Belum ada data kelas atau presensi pada periode ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Periode</th>
                        <th className="px-3 py-2">Kelas / Unit</th>
                        <th className="px-3 py-2">Hadir (%)</th>
                        <th className="px-3 py-2">Sakit</th>
                        <th className="px-3 py-2">Izin</th>
                        <th className="px-3 py-2">Alpha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(recap.monthly_classes ?? []).map((row) => (
                        <tr key={`${row.period}-${row.unit_name}`}>
                          <td className="px-3 py-2 font-mono">{row.period}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{row.unit_name}</td>
                          <td className="px-3 py-2">
                            <Badge variant={row.hadir_percentage >= 90 ? 'default' : 'outline'}>
                              {row.hadir_percentage}% ({row.hadir_count}/{row.total_records})
                            </Badge>
                          </td>
                          <td className="px-3 py-2">{row.sakit_count}</td>
                          <td className="px-3 py-2">{row.izin_count}</td>
                          <td className="px-3 py-2 text-rose-600 font-semibold">{row.alpha_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Riwayat Data Absensi</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data absensi...</p>
            ) : submoduleSlug === 'kegiatan' ? (
              eventLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">Nama Kegiatan</th>
                        <th className="px-3 py-2">Total Peserta</th>
                        <th className="px-3 py-2">Hadir</th>
                        <th className="px-3 py-2">Tidak Hadir</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {eventLogs.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-3 py-2 whitespace-nowrap">{ev.event_date}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{ev.event_name}</div>
                            {ev.notes && <div className="text-[11px] text-slate-500">{ev.notes}</div>}
                          </td>
                          <td className="px-3 py-2">{ev.total_participants}</td>
                          <td className="px-3 py-2 text-emerald-700 font-semibold">{ev.present_count}</td>
                          <td className="px-3 py-2 text-rose-600 font-semibold">{ev.absent_count}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit ${ev.event_name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditEvent(ev)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus ${ev.event_name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'event_log',
                                      id: ev.id,
                                      label: ev.event_name,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'notifikasi-orang-tua' ? (
              parentNotifs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Waktu Kirim</th>
                        <th className="px-3 py-2">Nama Siswa</th>
                        <th className="px-3 py-2">Kontak Ortu</th>
                        <th className="px-3 py-2">Status Kehadiran</th>
                        <th className="px-3 py-2">Status Kirim</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {parentNotifs.map((n) => (
                        <tr key={n.id}>
                          <td className="px-3 py-2 whitespace-nowrap">{formatTime(n.sent_at)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{n.student_name}</div>
                            <div className="text-[11px] text-slate-500 line-clamp-1">{n.message}</div>
                          </td>
                          <td className="px-3 py-2">
                            {n.guardian_phone || (n.channel === 'push' ? 'Portal Wali' : '-')}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant="outline">
                              {ATTENDANCE_STATUS_LABELS[n.attendance_status] ?? n.attendance_status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={n.status === 'terkirim' ? 'success' : 'danger'}>
                              {n.status} ({n.channel})
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              {n.whatsapp_url && (
                                <a
                                  href={n.whatsapp_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-50"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  WA
                                </a>
                              )}
                              <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus notifikasi ${n.student_name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'parent_notif',
                                      id: n.id,
                                      label: n.student_name,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </PermissionGate>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : scanLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">
                        {submoduleSlug === 'fingerprint' ? 'ID Mesin / NIP' : 'Waktu Scan'}
                      </th>
                      <th className="px-3 py-2">Nama</th>
                      <th className="px-3 py-2">
                        {submoduleSlug === 'keterlambatan' ? 'Kelas / Unit' : 'Peran'}
                      </th>
                      <th className="px-3 py-2">
                        {submoduleSlug === 'qr-code'
                          ? 'Lokasi Gerbang/Kelas'
                          : submoduleSlug === 'fingerprint'
                            ? 'Waktu Scan'
                            : 'Menit Terlambat'}
                      </th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {scanLogs.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {submoduleSlug === 'fingerprint'
                            ? r.person_identifier || '-'
                            : formatTime(r.scanned_at)}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.person_name}</td>
                        <td className="px-3 py-2">
                          {submoduleSlug === 'keterlambatan'
                            ? `${r.person_identifier || '-'} (${r.role_label || 'Siswa'})`
                            : r.role_label || 'Siswa'}
                        </td>
                        <td className="px-3 py-2">
                          {submoduleSlug === 'qr-code'
                            ? r.person_identifier || 'Gerbang Utama'
                            : submoduleSlug === 'fingerprint'
                              ? formatTime(r.scanned_at)
                              : `${r.late_minutes} menit`}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={r.status === 'terlambat' ? 'warning' : 'outline'}>
                            {r.status}
                            {r.late_minutes > 0 ? ` (${r.late_minutes}m)` : ''}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <PermissionGate permission={ABSENSI_WRITE_PERMISSION}>
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Edit ${r.person_name}`}
                                className="h-7 px-2"
                                onClick={() => handleStartEditScan(r)}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Hapus ${r.person_name}`}
                                className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'scan_log',
                                    id: r.id,
                                    label: r.person_name,
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </PermissionGate>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Konfirmasi Hapus Data Absensi"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data "${deleteTarget.label}"? Tindakan ini akan dicatat di audit log.`
            : ''
        }
        affectedItemName={deleteTarget?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
