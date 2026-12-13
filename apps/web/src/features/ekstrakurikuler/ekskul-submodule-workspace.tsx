'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CalendarCheck,
  Compass,
  Lock,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { toast } from '@/components/ui/toast';
import {
  ekskulApi,
  EkskulAchievementItem,
  EkskulAttendanceRecord,
  EkskulBranchLookup,
  EkskulJournalItem,
  EkskulLookupData,
  EkskulMemberItem,
  EkskulSummary,
} from '@/features/ekstrakurikuler/ekskul-api';

export interface EkskulSubmoduleWorkspaceProps {
  submoduleSlug: string;
}

type ConfirmState = {
  isOpen: boolean;
  title: string;
  description: string;
  affectedItemName?: string;
  onConfirm: () => Promise<void>;
};

const TODAY_ISO = () => new Date().toISOString().slice(0, 10);

function getAxiosErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) {
      return response.data.message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function formatStudentLabel(
  studentId: string,
  student?: { nis: string; full_name: string } | null,
  lookupStudents: EkskulLookupData['students'] = [],
): string {
  if (student) {
    return `${student.nis} · ${student.full_name}`;
  }
  const match = lookupStudents.find((s) => s.id === studentId);
  return match ? `${match.nis} · ${match.full_name}` : studentId;
}

function EkskulSubmoduleWorkspaceContent({ submoduleSlug }: EkskulSubmoduleWorkspaceProps) {
  const moduleMeta = ECOSYSTEM_MODULES.ekstrakurikuler;
  const effectiveSlug = moduleMeta.submodules[submoduleSlug] ? submoduleSlug : 'pembina-anggota';
  const activeMeta = moduleMeta.submodules[effectiveSlug];

  const [lookups, setLookups] = useState<EkskulLookupData>({
    extracurriculars: [],
    coaches: [],
    students: [],
  });
  const [summary, setSummary] = useState<EkskulSummary | null>(null);
  const [members, setMembers] = useState<EkskulMemberItem[]>([]);
  const [journals, setJournals] = useState<EkskulJournalItem[]>([]);
  const [achievements, setAchievements] = useState<EkskulAchievementItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterEkskulId, setFilterEkskulId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [coachEditingId, setCoachEditingId] = useState<string | null>(null);
  const [selectedCoachId, setSelectedCoachId] = useState('');
  const [previewCertificate, setPreviewCertificate] = useState<EkskulAchievementItem | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmState>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: async () => {},
  });
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);

  const [memberForm, setMemberForm] = useState({
    extracurricular_id: '',
    student_id: '',
    role: 'anggota',
    status: 'aktif' as 'aktif' | 'nonaktif' | 'lulus',
    final_grade: '',
    joined_at: TODAY_ISO(),
  });

  const [journalForm, setJournalForm] = useState({
    extracurricular_id: '',
    session_date: TODAY_ISO(),
    start_time: '15:00',
    end_time: '17:00',
    activity: '',
    present_count: '0',
    notes: '',
  });
  const [rollCallMap, setRollCallMap] = useState<Record<string, 'hadir' | 'izin' | 'sakit' | 'alpha'>>({});

  const [achievementForm, setAchievementForm] = useState({
    extracurricular_id: '',
    student_id: '',
    title: '',
    level: 'sekolah' as 'sekolah' | 'kota' | 'provinsi' | 'nasional',
    grade: '',
    certificate_number: '',
    issued_date: TODAY_ISO(),
    notes: '',
    sync_member_grade: true,
  });

  const resetForms = useCallback(() => {
    setEditingId(null);
    setMemberForm({
      extracurricular_id: '',
      student_id: '',
      role: 'anggota',
      status: 'aktif',
      final_grade: '',
      joined_at: TODAY_ISO(),
    });
    setJournalForm({
      extracurricular_id: '',
      session_date: TODAY_ISO(),
      start_time: '15:00',
      end_time: '17:00',
      activity: '',
      present_count: '0',
      notes: '',
    });
    setRollCallMap({});
    setAchievementForm({
      extracurricular_id: '',
      student_id: '',
      title: '',
      level: 'sekolah',
      grade: '',
      certificate_number: '',
      issued_date: TODAY_ISO(),
      notes: '',
      sync_member_grade: true,
    });
  }, []);

  useEffect(() => {
    setSearchQuery('');
    setFilterEkskulId('');
    setFilterStatus('');
    setError(null);
    setCoachEditingId(null);
    setPreviewCertificate(null);
    resetForms();
  }, [effectiveSlug, resetForms]);

  const loadWorkspaceData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [lookupData, summaryData] = await Promise.all([
        ekskulApi.getLookups(),
        ekskulApi.getSummary().catch(() => null),
      ]);
      setLookups({
        extracurriculars: lookupData.extracurriculars ?? [],
        coaches: lookupData.coaches ?? [],
        students: lookupData.students ?? [],
      });
      if (summaryData) {
        setSummary(summaryData);
      }

      const params = {
        extracurricular_id: filterEkskulId || undefined,
        search: searchQuery.trim() || undefined,
      };

      if (effectiveSlug === 'jadwal-presensi') {
        const [journalList, activeMemberList] = await Promise.all([
          ekskulApi.listJournals(params),
          ekskulApi.listMembers({ status: 'aktif' }),
        ]);
        setJournals(journalList);
        setMembers(activeMemberList);
      } else if (effectiveSlug === 'penilaian-sertifikat') {
        const [achievementList, memberList] = await Promise.all([
          ekskulApi.listAchievements({
            ...params,
            level: filterStatus || undefined,
          }),
          ekskulApi.listMembers({
            extracurricular_id: filterEkskulId || undefined,
            status: 'aktif',
          }),
        ]);
        setAchievements(achievementList);
        setMembers(memberList);
      } else {
        setMembers(
          await ekskulApi.listMembers({
            ...params,
            status: filterStatus || undefined,
          }),
        );
      }
    } catch (err) {
      setError(getAxiosErrorMessage(err, 'Gagal memuat data Ekstrakurikuler.'));
    } finally {
      setIsLoading(false);
    }
  }, [effectiveSlug, filterEkskulId, filterStatus, searchQuery]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Anggota aktif untuk ekskul yang dipilih di roll-call jadwal-presensi
  const journalTargetMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          m.extracurricular_id === journalForm.extracurricular_id &&
          m.status === 'aktif',
      ),
    [members, journalForm.extracurricular_id],
  );

  // Inisialisasi roll-call default 'hadir' saat memilih ekskul baru (bukan saat edit)
  useEffect(() => {
    if (effectiveSlug !== 'jadwal-presensi' || editingId || !journalForm.extracurricular_id) {
      return;
    }
    const nextMap: Record<string, 'hadir' | 'izin' | 'sakit' | 'alpha'> = {};
    for (const m of journalTargetMembers) {
      nextMap[m.student_id] = 'hadir';
    }
    setRollCallMap(nextMap);
  }, [effectiveSlug, editingId, journalForm.extracurricular_id, journalTargetMembers]);

  const rollCallHadirCount = useMemo(
    () => Object.values(rollCallMap).filter((status) => status === 'hadir').length,
    [rollCallMap],
  );

  const openConfirmDelete = (title: string, affectedItemName: string, action: () => Promise<void>) => {
    setConfirmState({
      isOpen: true,
      title,
      description: 'Tindakan ini akan menghapus data ekstrakurikuler secara permanen.',
      affectedItemName,
      onConfirm: action,
    });
  };

  const handleConfirmExecute = async () => {
    setIsConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState((prev) => ({ ...prev, isOpen: false }));
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menghapus data ekstrakurikuler.'));
    } finally {
      setIsConfirmLoading(false);
    }
  };

  const handleSaveBranchCoach = async (branch: EkskulBranchLookup) => {
    try {
      await ekskulApi.updateBranchCoach(branch.id, {
        coach_id: selectedCoachId || null,
      });
      toast.success(`Pembina ${branch.name} berhasil diperbarui.`);
      setCoachEditingId(null);
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal memperbarui pembina ekstrakurikuler.'));
    }
  };

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && (!memberForm.extracurricular_id || !memberForm.student_id)) {
      toast.error('Silakan pilih cabang ekstrakurikuler dan siswa.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        await ekskulApi.updateMember(editingId, {
          role: memberForm.role.trim() || 'anggota',
          status: memberForm.status,
          final_grade: memberForm.final_grade.trim() || null,
          joined_at: memberForm.joined_at || null,
        });
        toast.success('Data anggota ekstrakurikuler berhasil diperbarui.');
      } else {
        await ekskulApi.createMember({
          extracurricular_id: memberForm.extracurricular_id,
          student_id: memberForm.student_id,
          role: memberForm.role.trim() || 'anggota',
          status: memberForm.status,
          final_grade: memberForm.final_grade.trim() || undefined,
          joined_at: memberForm.joined_at || undefined,
        });
        toast.success('Anggota ekstrakurikuler berhasil didaftarkan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan data anggota ekstrakurikuler.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!editingId && !journalForm.extracurricular_id) || !journalForm.activity.trim()) {
      toast.error('Cabang ekstrakurikuler dan agenda latihan wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    const records: EkskulAttendanceRecord[] = journalTargetMembers.map((m) => ({
      student_id: m.student_id,
      status: rollCallMap[m.student_id] ?? 'hadir',
    }));

    try {
      if (editingId) {
        await ekskulApi.updateJournal(editingId, {
          session_date: journalForm.session_date,
          start_time: journalForm.start_time || null,
          end_time: journalForm.end_time || null,
          activity: journalForm.activity.trim(),
          present_count: records.length > 0 ? rollCallHadirCount : Number(journalForm.present_count || 0),
          records: records.length > 0 ? records : undefined,
          notes: journalForm.notes.trim() || null,
        });
        toast.success('Jurnal & presensi latihan berhasil diperbarui.');
      } else {
        await ekskulApi.createJournal({
          extracurricular_id: journalForm.extracurricular_id,
          session_date: journalForm.session_date,
          start_time: journalForm.start_time || undefined,
          end_time: journalForm.end_time || undefined,
          activity: journalForm.activity.trim(),
          present_count: records.length > 0 ? rollCallHadirCount : Number(journalForm.present_count || 0),
          records: records.length > 0 ? records : undefined,
          notes: journalForm.notes.trim() || undefined,
        });
        toast.success('Jadwal & presensi latihan berhasil disimpan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan jurnal latihan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!editingId && (!achievementForm.extracurricular_id || !achievementForm.student_id)) || !achievementForm.title.trim()) {
      toast.error('Cabang ekskul, siswa, dan judul prestasi wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        await ekskulApi.updateAchievement(editingId, {
          title: achievementForm.title.trim(),
          level: achievementForm.level,
          grade: achievementForm.grade.trim() || null,
          certificate_number: achievementForm.certificate_number.trim() || null,
          issued_date: achievementForm.issued_date,
          notes: achievementForm.notes.trim() || null,
          sync_member_grade: achievementForm.sync_member_grade,
        });
        toast.success('Data prestasi & sertifikat berhasil diperbarui.');
      } else {
        await ekskulApi.createAchievement({
          extracurricular_id: achievementForm.extracurricular_id,
          student_id: achievementForm.student_id,
          title: achievementForm.title.trim(),
          level: achievementForm.level,
          grade: achievementForm.grade.trim() || undefined,
          certificate_number: achievementForm.certificate_number.trim() || undefined,
          issued_date: achievementForm.issued_date,
          notes: achievementForm.notes.trim() || undefined,
          sync_member_grade: achievementForm.sync_member_grade,
        });
        toast.success('Prestasi & sertifikat ekstrakurikuler berhasil disimpan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan data prestasi & sertifikat.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickMemberGrade = async (member: EkskulMemberItem, grade: string) => {
    try {
      await ekskulApi.updateMember(member.id, {
        final_grade: grade || null,
      });
      toast.success(`Predikat E-Rapor ${member.student?.full_name ?? 'siswa'} diperbarui.`);
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal memperbarui predikat nilai E-Rapor.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>Modul {moduleMeta.number} · {moduleMeta.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-6 w-6 text-blue-700" />
            <span>{activeMeta.title}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{activeMeta.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/student-affairs/extracurriculars">
            <Button type="button" variant="outline" size="sm">
              <Compass className="h-4 w-4 mr-1.5" />
              Kelola Master Ekskul
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadWorkspaceData()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        </div>
      </div>

      {/* Navigasi antar submodul Ekstrakurikuler */}
      <nav aria-label="Submodul Ekstrakurikuler" className="flex flex-wrap gap-2">
        {Object.values(moduleMeta.submodules).map((sub) => {
          const isActive = sub.slug === effectiveSlug;
          return (
            <Link
              key={sub.slug}
              href={`/admin/modul/ekstrakurikuler/${sub.slug}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-blue-800 bg-blue-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {sub.title}
            </Link>
          );
        })}
      </nav>

      {/* Ringkasan KPI cepat */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Cabang Ekskul Aktif</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5" data-testid="kpi-branches">
              {summary.extracurriculars_active} / {summary.extracurriculars_total}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Pembina Terpasang</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5" data-testid="kpi-coaches">
              {summary.coaches_assigned_total}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Anggota Aktif / Belum Dinilai</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5" data-testid="kpi-members">
              {summary.members_active_total}{' '}
              <span className="text-xs font-medium text-amber-700">({summary.ungraded_members_total} belum nilai)</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Pertemuan &amp; Prestasi</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5" data-testid="kpi-journals">
              {summary.journals_total} sesi · {summary.achievements_total} piagam
            </p>
          </div>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={() => void loadWorkspaceData()} />}

      {/* Ringkasan Cabang Ekskul & Penugasan Pembina untuk submodul pembina-anggota */}
      {effectiveSlug === 'pembina-anggota' && lookups.extracurriculars.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Daftar Cabang &amp; Pembina Ekstrakurikuler</CardTitle>
            <CardDescription className="text-xs">
              Tetapkan atau perbarui pembina/pelatih per cabang ekstrakurikuler serta pantau sisa kuota anggota.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Nama Ekskul</th>
                    <th className="py-2 pr-3 font-semibold">Pembina</th>
                    <th className="py-2 pr-3 font-semibold">Anggota / Kuota</th>
                    <th className="py-2 pr-3 font-semibold">Jadwal Latihan</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 text-right font-semibold">Atur Pembina</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lookups.extracurriculars.map((branch) => {
                    const activeCount = branch.active_members_count ?? 0;
                    const quota = branch.quota ?? 0;
                    const isEditingCoach = coachEditingId === branch.id;
                    return (
                      <tr key={branch.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">
                          {branch.name}{' '}
                          <span className="font-normal text-slate-500">({branch.category})</span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">
                          {isEditingCoach ? (
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={`Pilih pembina ${branch.name}`}
                                value={selectedCoachId}
                                onChange={(e) => setSelectedCoachId(e.target.value)}
                                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                              >
                                <option value="">-- Belum Ada Pembina --</option>
                                {(lookups.coaches ?? []).map((coach) => (
                                  <option key={coach.id} value={coach.id}>
                                    {coach.full_name}
                                  </option>
                                ))}
                              </select>
                              <Button type="button" size="sm" onClick={() => void handleSaveBranchCoach(branch)}>
                                Simpan
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setCoachEditingId(null)}
                              >
                                Batal
                              </Button>
                            </div>
                          ) : (
                            <span>{branch.coach?.full_name || 'Belum ditetapkan'}</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">
                          {activeCount} / {quota || '∞'} siswa
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {[branch.schedule_day, branch.schedule_time].filter(Boolean).join(', ') || '-'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge variant={branch.is_active !== false ? 'success' : 'warning'}>
                            {branch.is_active !== false ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">
                          {!isEditingCoach && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Ubah pembina ${branch.name}`}
                              onClick={() => {
                                setCoachEditingId(branch.id);
                                setSelectedCoachId(branch.coach_id ?? branch.coach?.id ?? '');
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5 mr-1" />
                              Pembina
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Workspace Form + List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 h-fit">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                {editingId ? `Ubah ${activeMeta.title}` : `Tambah ${activeMeta.title}`}
              </CardTitle>
              {editingId && (
                <Button type="button" variant="ghost" size="sm" onClick={resetForms}>
                  <X className="h-3.5 w-3.5 mr-1" />
                  Batal Edit
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {effectiveSlug === 'pembina-anggota' && (
              <form onSubmit={(e) => void handleSubmitMember(e)} className="space-y-3">
                <div>
                  <label htmlFor="member-ekskul" className="block text-xs font-semibold text-slate-700 mb-1">
                    Ekstrakurikuler
                  </label>
                  <select
                    id="member-ekskul"
                    value={memberForm.extracurricular_id}
                    onChange={(e) => setMemberForm((p) => ({ ...p, extracurricular_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Ekstrakurikuler --</option>
                    {lookups.extracurriculars.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.category}) · Sisa Kuota {ex.available_quota ?? ex.quota ?? 0}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="member-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="member-student"
                    value={memberForm.student_id}
                    onChange={(e) => setMemberForm((p) => ({ ...p, student_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {lookups.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name} {s.class_name ? `(${s.class_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="member-role" className="block text-xs font-semibold text-slate-700 mb-1">
                      Peran
                    </label>
                    <Input
                      id="member-role"
                      value={memberForm.role}
                      onChange={(e) => setMemberForm((p) => ({ ...p, role: e.target.value }))}
                      placeholder="anggota / ketua"
                    />
                  </div>
                  <div>
                    <label htmlFor="member-status" className="block text-xs font-semibold text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      id="member-status"
                      value={memberForm.status}
                      onChange={(e) =>
                        setMemberForm((p) => ({
                          ...p,
                          status: e.target.value as 'aktif' | 'nonaktif' | 'lulus',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif</option>
                      <option value="lulus">Lulus</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="member-joined" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Bergabung
                    </label>
                    <Input
                      id="member-joined"
                      type="date"
                      value={memberForm.joined_at}
                      onChange={(e) => setMemberForm((p) => ({ ...p, joined_at: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="member-grade" className="block text-xs font-semibold text-slate-700 mb-1">
                      Predikat E-Rapor
                    </label>
                    <select
                      id="member-grade"
                      value={memberForm.final_grade}
                      onChange={(e) => setMemberForm((p) => ({ ...p, final_grade: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="">Belum Dinilai</option>
                      <option value="A">A (Sangat Baik)</option>
                      <option value="B">B (Baik)</option>
                      <option value="C">C (Cukup)</option>
                      <option value="D">D (Kurang)</option>
                    </select>
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Anggota' : 'Daftarkan Anggota'}
                </Button>
              </form>
            )}

            {effectiveSlug === 'jadwal-presensi' && (
              <form onSubmit={(e) => void handleSubmitJournal(e)} className="space-y-3">
                <div>
                  <label htmlFor="journal-ekskul" className="block text-xs font-semibold text-slate-700 mb-1">
                    Ekstrakurikuler
                  </label>
                  <select
                    id="journal-ekskul"
                    value={journalForm.extracurricular_id}
                    onChange={(e) => setJournalForm((p) => ({ ...p, extracurricular_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Ekstrakurikuler --</option>
                    {lookups.extracurriculars.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="journal-date" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal
                    </label>
                    <Input
                      id="journal-date"
                      type="date"
                      required
                      value={journalForm.session_date}
                      onChange={(e) => setJournalForm((p) => ({ ...p, session_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="journal-start" className="block text-xs font-semibold text-slate-700 mb-1">
                      Mulai
                    </label>
                    <Input
                      id="journal-start"
                      value={journalForm.start_time}
                      onChange={(e) => setJournalForm((p) => ({ ...p, start_time: e.target.value }))}
                      placeholder="15:00"
                    />
                  </div>
                  <div>
                    <label htmlFor="journal-end" className="block text-xs font-semibold text-slate-700 mb-1">
                      Selesai
                    </label>
                    <Input
                      id="journal-end"
                      value={journalForm.end_time}
                      onChange={(e) => setJournalForm((p) => ({ ...p, end_time: e.target.value }))}
                      placeholder="17:00"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="journal-activity" className="block text-xs font-semibold text-slate-700 mb-1">
                    Materi / Agenda Latihan
                  </label>
                  <Input
                    id="journal-activity"
                    required
                    value={journalForm.activity}
                    onChange={(e) => setJournalForm((p) => ({ ...p, activity: e.target.value }))}
                    placeholder="Latihan baris-berbaris & pionering"
                  />
                </div>

                {journalTargetMembers.length > 0 ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>Presensi Anggota Aktif ({journalTargetMembers.length})</span>
                      <Badge variant="info">Hadir: {rollCallHadirCount}</Badge>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1.5">
                      {journalTargetMembers.map((member) => {
                        const studentName = member.student?.full_name ?? member.student_id;
                        return (
                          <div key={member.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-slate-800">{studentName}</span>
                            <select
                              aria-label={`Presensi ${studentName}`}
                              value={rollCallMap[member.student_id] ?? 'hadir'}
                              onChange={(e) =>
                                setRollCallMap((prev) => ({
                                  ...prev,
                                  [member.student_id]: e.target.value as 'hadir' | 'izin' | 'sakit' | 'alpha',
                                }))
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                            >
                              <option value="hadir">Hadir</option>
                              <option value="izin">Izin</option>
                              <option value="sakit">Sakit</option>
                              <option value="alpha">Alpha</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="journal-present" className="block text-xs font-semibold text-slate-700 mb-1">
                      Jumlah Hadir
                    </label>
                    <Input
                      id="journal-present"
                      type="number"
                      min={0}
                      value={journalForm.present_count}
                      onChange={(e) => setJournalForm((p) => ({ ...p, present_count: e.target.value }))}
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="journal-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan Pembina
                  </label>
                  <Textarea
                    id="journal-notes"
                    rows={2}
                    value={journalForm.notes}
                    onChange={(e) => setJournalForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Evaluasi pertemuan..."
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Jurnal' : 'Simpan Jadwal & Presensi'}
                </Button>
              </form>
            )}

            {effectiveSlug === 'penilaian-sertifikat' && (
              <form onSubmit={(e) => void handleSubmitAchievement(e)} className="space-y-3">
                <div>
                  <label htmlFor="ach-ekskul" className="block text-xs font-semibold text-slate-700 mb-1">
                    Ekstrakurikuler
                  </label>
                  <select
                    id="ach-ekskul"
                    value={achievementForm.extracurricular_id}
                    onChange={(e) => setAchievementForm((p) => ({ ...p, extracurricular_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Ekstrakurikuler --</option>
                    {lookups.extracurriculars.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ach-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="ach-student"
                    value={achievementForm.student_id}
                    onChange={(e) => setAchievementForm((p) => ({ ...p, student_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {lookups.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ach-title" className="block text-xs font-semibold text-slate-700 mb-1">
                    Judul Prestasi / Penghargaan
                  </label>
                  <Input
                    id="ach-title"
                    required
                    value={achievementForm.title}
                    onChange={(e) => setAchievementForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Juara 1 Lomba Pionering"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="ach-level" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tingkat
                    </label>
                    <select
                      id="ach-level"
                      value={achievementForm.level}
                      onChange={(e) =>
                        setAchievementForm((p) => ({
                          ...p,
                          level: e.target.value as 'sekolah' | 'kota' | 'provinsi' | 'nasional',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="sekolah">Sekolah</option>
                      <option value="kota">Kota / Kabupaten</option>
                      <option value="provinsi">Provinsi</option>
                      <option value="nasional">Nasional</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ach-grade" className="block text-xs font-semibold text-slate-700 mb-1">
                      Predikat Nilai
                    </label>
                    <select
                      id="ach-grade"
                      value={achievementForm.grade}
                      onChange={(e) => setAchievementForm((p) => ({ ...p, grade: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="">-</option>
                      <option value="A">A</option>
                      <option value="B">B</option>
                      <option value="C">C</option>
                      <option value="D">D</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="ach-cert" className="block text-xs font-semibold text-slate-700 mb-1">
                      Nomor Sertifikat
                    </label>
                    <Input
                      id="ach-cert"
                      value={achievementForm.certificate_number}
                      onChange={(e) => setAchievementForm((p) => ({ ...p, certificate_number: e.target.value }))}
                      placeholder="SERT/EKS/2026/001"
                    />
                  </div>
                  <div>
                    <label htmlFor="ach-date" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Terbit
                    </label>
                    <Input
                      id="ach-date"
                      type="date"
                      required
                      value={achievementForm.issued_date}
                      onChange={(e) => setAchievementForm((p) => ({ ...p, issued_date: e.target.value }))}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={achievementForm.sync_member_grade}
                    onChange={(e) => setAchievementForm((p) => ({ ...p, sync_member_grade: e.target.checked }))}
                  />
                  <span>Sinkronkan predikat ke nilai E-Rapor anggota (jika rapor belum dikunci)</span>
                </label>
                <div>
                  <label htmlFor="ach-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan
                  </label>
                  <Textarea
                    id="ach-notes"
                    rows={2}
                    value={achievementForm.notes}
                    onChange={(e) => setAchievementForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Catatan capaian atau pembinaan..."
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Prestasi' : 'Simpan Prestasi & Sertifikat'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Data List Panel */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Daftar {activeMeta.title}</CardTitle>
                  <CardDescription className="text-xs">
                    Filter berdasarkan cabang ekstrakurikuler, status/tingkat, atau kata kunci.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <Input
                      aria-label="Cari data ekstrakurikuler"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari..."
                      className="pl-8 h-8 w-40 text-xs"
                    />
                  </div>
                  <select
                    aria-label="Filter cabang ekstrakurikuler"
                    value={filterEkskulId}
                    onChange={(e) => setFilterEkskulId(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="">Semua Ekskul</option>
                    {lookups.extracurriculars.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                  {effectiveSlug === 'pembina-anggota' && (
                    <select
                      aria-label="Filter status anggota"
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    >
                      <option value="">Semua Status</option>
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif</option>
                      <option value="lulus">Lulus</option>
                    </select>
                  )}
                  {effectiveSlug === 'penilaian-sertifikat' && (
                    <select
                      aria-label="Filter tingkat prestasi"
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    >
                      <option value="">Semua Tingkat</option>
                      <option value="sekolah">Sekolah</option>
                      <option value="kota">Kota</option>
                      <option value="provinsi">Provinsi</option>
                      <option value="nasional">Nasional</option>
                    </select>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {isLoading ? (
                <div className="space-y-2 py-4" aria-label="Memuat data Ekstrakurikuler">
                  <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                </div>
              ) : effectiveSlug === 'jadwal-presensi' ? (
                journals.length === 0 ? (
                  <EmptyState
                    icon={CalendarCheck}
                    title="Belum Ada Jurnal Latihan"
                    description="Catat jadwal latihan rutin dan presensi kehadiran anggota melalui formulir di samping."
                  />
                ) : (
                  <div className="space-y-3">
                    {journals.map((item) => {
                      const records = item.attendance?.records ?? [];
                      const hadirCount = item.attendance?.present_count ?? 0;
                      const izinCount = records.filter((r) => r.status === 'izin').length;
                      const sakitCount = records.filter((r) => r.status === 'sakit').length;
                      const alphaCount = records.filter((r) => r.status === 'alpha').length;
                      return (
                        <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sm text-slate-900">
                                {item.extracurricular?.name || 'Ekskul'} — {item.activity}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {item.session_date} · {item.start_time || '-'} s/d {item.end_time || '-'}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="success">Hadir: {hadirCount}</Badge>
                              {records.length > 0 && (
                                <Badge variant="outline">
                                  I:{izinCount} · S:{sakitCount} · A:{alphaCount}
                                </Badge>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit jurnal ${item.activity}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setJournalForm({
                                    extracurricular_id: item.extracurricular_id,
                                    session_date: item.session_date.slice(0, 10),
                                    start_time: item.start_time ?? '15:00',
                                    end_time: item.end_time ?? '17:00',
                                    activity: item.activity,
                                    present_count: String(item.attendance?.present_count ?? 0),
                                    notes: item.notes ?? '',
                                  });
                                  const nextMap: Record<string, 'hadir' | 'izin' | 'sakit' | 'alpha'> = {};
                                  for (const rec of item.attendance?.records ?? []) {
                                    nextMap[rec.student_id] = rec.status;
                                  }
                                  setRollCallMap(nextMap);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus jurnal ${item.activity}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Jurnal Latihan', item.activity, async () => {
                                    await ekskulApi.deleteJournal(item.id);
                                    toast.success('Jurnal latihan berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </div>
                          </div>
                          {item.notes && <p className="mt-2 text-xs text-slate-700">{item.notes}</p>}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : effectiveSlug === 'penilaian-sertifikat' ? (
                achievements.length === 0 ? (
                  <EmptyState
                    icon={Award}
                    title="Belum Ada Prestasi atau Sertifikat"
                    description="Tambahkan pencapaian lomba, predikat nilai, dan nomor sertifikat siswa melalui formulir di samping."
                  />
                ) : (
                  <div className="space-y-3">
                    {achievements.map((item) => {
                      const studentLabel = formatStudentLabel(item.student_id, item.student, lookups.students);
                      return (
                        <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sm text-slate-900">
                                {item.title}{' '}
                                <span className="font-normal text-slate-500">
                                  ({item.extracurricular?.name || 'Ekskul'})
                                </span>
                              </p>
                              <p className="mt-1 text-xs text-slate-600">
                                {studentLabel} · Sertifikat: {item.certificate_number || '-'} · {item.issued_date}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="info">{item.level}</Badge>
                              {item.grade && <Badge variant="success">Nilai: {item.grade}</Badge>}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Cetak sertifikat ${item.title}`}
                                onClick={() => setPreviewCertificate(item)}
                              >
                                <Printer className="h-3.5 w-3.5 mr-1" />
                                Piagam
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit prestasi ${item.title}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setAchievementForm({
                                    extracurricular_id: item.extracurricular_id,
                                    student_id: item.student_id,
                                    title: item.title,
                                    level: item.level,
                                    grade: item.grade ?? '',
                                    certificate_number: item.certificate_number ?? '',
                                    issued_date: item.issued_date.slice(0, 10),
                                    notes: item.notes ?? '',
                                    sync_member_grade: false,
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus prestasi ${item.title}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Catatan Prestasi', item.title, async () => {
                                    await ekskulApi.deleteAchievement(item.id);
                                    toast.success('Catatan prestasi berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : members.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Belum Ada Anggota Ekstrakurikuler"
                  description="Daftarkan siswa ke cabang ekstrakurikuler menggunakan formulir di sebelah kiri."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Siswa</th>
                        <th className="py-2 pr-3 font-semibold">Ekstrakurikuler</th>
                        <th className="py-2 pr-3 font-semibold">Peran &amp; Status</th>
                        <th className="py-2 pr-3 font-semibold">Nilai E-Rapor</th>
                        <th className="py-2 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((item) => {
                        const studentLabel = formatStudentLabel(item.student_id, item.student, lookups.students);
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{studentLabel}</td>
                            <td className="py-2.5 pr-3 text-slate-700">{item.extracurricular?.name || 'Ekskul'}</td>
                            <td className="py-2.5 pr-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline">{item.role}</Badge>
                                <Badge variant={item.status === 'aktif' ? 'success' : 'warning'}>{item.status}</Badge>
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              {item.final_grade ? (
                                <Badge variant="info">{item.final_grade}</Badge>
                              ) : (
                                <span className="text-slate-400">Belum dinilai</span>
                              )}
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit anggota ${studentLabel}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setMemberForm({
                                    extracurricular_id: item.extracurricular_id,
                                    student_id: item.student_id,
                                    role: item.role,
                                    status: (item.status as 'aktif' | 'nonaktif' | 'lulus') || 'aktif',
                                    final_grade: item.final_grade ?? '',
                                    joined_at: item.joined_at ? String(item.joined_at).slice(0, 10) : TODAY_ISO(),
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus anggota ${studentLabel}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Anggota Ekstrakurikuler', studentLabel, async () => {
                                    await ekskulApi.deleteMember(item.id);
                                    toast.success('Anggota ekstrakurikuler berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Panel Input Cepat Nilai Rapor Ekskul (E-Rapor Semester) untuk submodul penilaian-sertifikat */}
          {effectiveSlug === 'penilaian-sertifikat' && members.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Penilaian Predikat E-Rapor Anggota Aktif</CardTitle>
                <CardDescription className="text-xs">
                  Predikat nilai langsung terbaca oleh E-Rapor Semester. Perubahan ditolak otomatis jika rapor siswa sudah berstatus dikunci.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Siswa</th>
                        <th className="py-2 pr-3 font-semibold">Ekskul</th>
                        <th className="py-2 text-right font-semibold">Predikat Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((member) => {
                        const label = formatStudentLabel(member.student_id, member.student, lookups.students);
                        return (
                          <tr key={member.id}>
                            <td className="py-2 pr-3 font-medium text-slate-900">{label}</td>
                            <td className="py-2 pr-3 text-slate-700">{member.extracurricular?.name || '-'}</td>
                            <td className="py-2 text-right">
                              <select
                                aria-label={`Nilai rapor ${label}`}
                                value={member.final_grade ?? ''}
                                onChange={(e) => void handleQuickMemberGrade(member, e.target.value)}
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                              >
                                <option value="">Belum Dinilai</option>
                                <option value="A">A (Sangat Baik)</option>
                                <option value="B">B (Baik)</option>
                                <option value="C">C (Cukup)</option>
                                <option value="D">D (Kurang)</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Modal Pratinjau Piagam Sertifikat */}
      {previewCertificate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Piagam Sertifikat Ekstrakurikuler"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-xl rounded-2xl border-4 border-double border-amber-500 bg-white p-8 text-center shadow-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
              Piagam Penghargaan Ekstrakurikuler
            </p>
            <h2 className="mt-2 text-xl font-bold text-slate-900">SMP Laboratorium UM</h2>
            <p className="mt-1 text-xs text-slate-500">
              Nomor: {previewCertificate.certificate_number || 'EKS/SERT/RESMI'}
            </p>
            <div className="my-6 border-y border-slate-200 py-5">
              <p className="text-xs text-slate-600">Diberikan kepada:</p>
              <p className="mt-1 text-lg font-bold text-blue-900">
                {previewCertificate.student?.full_name || previewCertificate.student_id}
              </p>
              <p className="text-xs text-slate-500">
                NIS: {previewCertificate.student?.nis || '-'} · Ekskul:{' '}
                {previewCertificate.extracurricular?.name || '-'}
              </p>
              <p className="mt-4 text-sm font-semibold text-slate-800">{previewCertificate.title}</p>
              <p className="mt-1 text-xs text-slate-600">
                Tingkat: {previewCertificate.level.toUpperCase()}
                {previewCertificate.grade ? ` · Predikat: ${previewCertificate.grade}` : ''}
              </p>
            </div>
            <p className="text-xs text-slate-500">Diterbitkan pada {previewCertificate.issued_date}</p>
            <div className="mt-6 flex justify-center gap-2 print:hidden">
              <Button type="button" variant="outline" onClick={() => setPreviewCertificate(null)}>
                Tutup
              </Button>
              <Button type="button" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-1.5" />
                Cetak Piagam
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => void handleConfirmExecute()}
        title={confirmState.title}
        description={confirmState.description}
        affectedItemName={confirmState.affectedItemName}
        confirmLabel="Hapus Permanen"
        variant="danger"
        isLoading={isConfirmLoading}
      />
    </div>
  );
}

export function EkskulSubmoduleWorkspace({ submoduleSlug }: EkskulSubmoduleWorkspaceProps) {
  return (
    <PermissionGate
      permission={['ekstrakurikuler.manage', 'student.point.write']}
      fallback={
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
          <Lock className="mx-auto h-6 w-6 text-rose-600 mb-2" />
          <h2 className="text-sm font-bold text-slate-900">Akses Modul Ekstrakurikuler Dibatasi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Anda memerlukan izin pengelolaan ekstrakurikuler untuk membuka halaman ini.
          </p>
        </div>
      }
    >
      <EkskulSubmoduleWorkspaceContent submoduleSlug={submoduleSlug} />
    </PermissionGate>
  );
}
