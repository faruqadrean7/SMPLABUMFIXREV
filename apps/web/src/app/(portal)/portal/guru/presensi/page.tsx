'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  useTeacherAssignmentsSummary,
  useAttendanceStudents,
  guruApi,
  TeacherAttendanceStudent,
} from '@/features/portal/guru';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import {
  CheckSquare,
  ArrowLeft,
  Calendar,
  Save,
  CheckCircle2,
  AlertCircle,
  Users,
  Sparkles,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function TeacherAttendanceSessionPage() {
  const {
    subjects,
    getClassesForSubject,
    schedules,
    isLoading: isLoadingAssignments,
    isError: isAssignmentsError,
    refetch: refetchAssignments,
  } = useTeacherAssignmentsSummary();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [sessionDate, setSessionDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [sessionTopic, setSessionTopic] = useState<string>('');

  // Available classes for currently selected subject
  const availableClasses = React.useMemo(() => {
    return getClassesForSubject(selectedSubjectId);
  }, [getClassesForSubject, selectedSubjectId]);

  // Auto-select subject if 1 or if not yet selected
  useEffect(() => {
    if (subjects.length > 0) {
      if (!selectedSubjectId || !subjects.some((s) => s.id === selectedSubjectId)) {
        setSelectedSubjectId(subjects[0].id);
      }
    } else {
      setSelectedSubjectId('');
    }
  }, [subjects, selectedSubjectId]);

  // Keep class aligned with availableClasses for this subject
  useEffect(() => {
    if (availableClasses.length > 0) {
      if (!selectedClassId || !availableClasses.some((c) => c.id === selectedClassId)) {
        setSelectedClassId(availableClasses[0].id);
      }
    } else {
      setSelectedClassId('');
    }
  }, [availableClasses, selectedClassId]);

  const {
    data: initialStudents = [],
    isLoading: isLoadingStudents,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useAttendanceStudents(selectedClassId);
  const [students, setStudents] = useState<TeacherAttendanceStudent[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialStudents.length > 0) {
      setStudents(initialStudents);
    }
  }, [initialStudents]);

  const handleStatusChange = (studentId: string, status: 'present' | 'sick' | 'permission' | 'unexcused') => {
    setStudents((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, status } : s))
    );
  };

  const handleNotesChange = (studentId: string, notes: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, notes } : s))
    );
  };

  const handleSetAllPresent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, status: 'present' })));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !selectedSubjectId) return;

    setIsSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const matchedSchedule = schedules.find(
        (s) => s.subjectId === selectedSubjectId && s.classId === selectedClassId
      );
      const res = await guruApi.recordAttendanceSession({
        classId: selectedClassId,
        subjectId: selectedSubjectId,
        scheduleId: matchedSchedule?.id,
        sessionDate,
        sessionTopic,
        attendees: students.map((s) => ({
          studentId: s.studentId,
          status: s.status,
          notes: s.notes,
        })),
      });
      setSuccessMessage(res.message);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan presensi KBM.';
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);
  const activeClass = availableClasses.find((c) => c.id === selectedClassId);
  const presentCount = students.filter((s) => s.status === 'present').length;
  const sickCount = students.filter((s) => s.status === 'sick').length;
  const permissionCount = students.filter((s) => s.status === 'permission').length;
  const unexcusedCount = students.filter((s) => s.status === 'unexcused').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/portal/guru"
              className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <CheckSquare className="h-6 w-6 text-brand-blue" />
            <span>Presensi Siswa per Sesi KBM</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 font-medium">
            Input kehadiran tatap muka kelas binaan secara realtime melalui perangkat Anda.
          </p>
        </div>

        {/* Quick Stats Summary (FIX-GURU-02: Memenuhi rasio kontras WCAG AA >= 4.5:1) */}
        <div className="flex items-center gap-2 flex-wrap">
          <Badge className="bg-emerald-50 text-emerald-800 border-emerald-300 text-xs px-2.5 py-1 font-bold shadow-2xs">
            Hadir: {presentCount}
          </Badge>
          <Badge className="bg-amber-50 text-amber-800 border-amber-300 text-xs px-2.5 py-1 font-bold shadow-2xs">
            Sakit: {sickCount}
          </Badge>
          <Badge className="bg-blue-50 text-blue-800 border-blue-300 text-xs px-2.5 py-1 font-bold shadow-2xs">
            Izin: {permissionCount}
          </Badge>
          {unexcusedCount > 0 && (
            <Badge className="bg-rose-50 text-rose-800 border-rose-300 text-xs px-2.5 py-1 font-bold shadow-2xs">
              Alpa: {unexcusedCount}
            </Badge>
          )}
        </div>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-status-success text-xs sm:text-sm font-bold flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-status-danger text-xs sm:text-sm font-bold flex items-center justify-between gap-2 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 rotate-45 text-red-500" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-red-400 hover:text-red-700">
            ×
          </button>
        </div>
      )}

      {isAssignmentsError ? (
        <ErrorState message="Gagal memuat penugasan jadwal mengajar." onRetry={() => refetchAssignments()} />
      ) : !isLoadingAssignments && subjects.length === 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs sm:text-sm font-medium flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
          <span>Anda belum memiliki penugasan jadwal mengajar aktif. Presensi KBM tidak dapat disimpan.</span>
        </div>
      )}

      {/* Class & Subject Selector Controls */}
      <Card className="border-slate-200">
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Mata Pelajaran <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                disabled={isLoadingAssignments || subjects.length === 0}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-blue disabled:bg-slate-100 disabled:text-slate-400"
              >
                {subjects.length === 0 ? (
                  <option value="">Tidak ada mata pelajaran</option>
                ) : (
                  subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Pilih Kelas KBM <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                disabled={!selectedSubjectId || availableClasses.length === 0}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-blue disabled:bg-slate-100 disabled:text-slate-400"
              >
                {availableClasses.length === 0 ? (
                  <option value="">Tidak ada kelas untuk mapel ini</option>
                ) : (
                  availableClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Tanggal Sesi KBM
              </label>
              <Input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="h-10 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Topik / Materi (Opsional)
              </label>
              <Input
                type="text"
                placeholder="Contoh: Operasi Bentuk Aljabar"
                value={sessionTopic}
                onChange={(e) => setSessionTopic(e.target.value)}
                className="h-10 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-600 font-medium">
              Kelas aktif: <strong className="text-slate-900">{activeClass?.name || '-'}</strong> • Mapel: <strong className="text-slate-900">{activeSubject?.name || '-'}</strong>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSetAllPresent}
              disabled={students.length === 0}
              className="gap-1.5 text-xs text-blue-900 border-blue-300 hover:bg-blue-50 font-bold"
            >
              <Check className="h-4 w-4" />
              <span>Set Semua Hadir</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Student Attendance Roster */}
      {isAssignmentsError || isStudentsError ? (
        <ErrorState message="Gagal memuat daftar siswa. Data kosong tidak dapat dianggap sebagai daftar kelas." onRetry={() => { refetchAssignments(); refetchStudents(); }} />
      ) : isLoadingAssignments || isLoadingStudents ? (
        <div className="min-h-[250px] flex items-center justify-center bg-white rounded-2xl border border-slate-200">
          <LoadingSpinner label="Memuat daftar siswa..." size="lg" />
        </div>
      ) : students.length === 0 ? (
        <EmptyState
          title="Tidak Ada Siswa di Kelas Ini"
          description="Rombongan belajar kelas ini belum memiliki siswa yang terdaftar aktif."
          icon={<Users className="h-8 w-8 text-slate-400" />}
        />
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
            {students.map((student, idx) => (
              <div
                key={student.studentId}
                className="p-4 hover:bg-slate-50/60 transition-colors flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-700 border border-slate-200 shrink-0">
                    {idx + 1}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{student.studentName}</h4>
                    <p className="text-xs text-slate-600 font-medium mt-0.5">NISN: {student.nisn} {student.nis && `• NIS: ${student.nis}`}</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  {/* Status Pills (FIX-GURU-02: Memastikan rasio kontras teks aktif & inaktif >= 4.5:1 WCAG AA) */}
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 shadow-2xs">
                    {(
                      [
                        { id: 'present', label: 'Hadir', activeClass: 'bg-emerald-700 text-white shadow-xs' },
                        { id: 'sick', label: 'Sakit', activeClass: 'bg-amber-700 text-white shadow-xs' },
                        { id: 'permission', label: 'Izin', activeClass: 'bg-blue-700 text-white shadow-xs' },
                        { id: 'unexcused', label: 'Alpa', activeClass: 'bg-rose-700 text-white shadow-xs' },
                      ] as const
                    ).map((statusOption) => (
                      <button
                        key={statusOption.id}
                        type="button"
                        onClick={() => handleStatusChange(student.studentId, statusOption.id)}
                        className={cn(
                          'px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer',
                          student.status === statusOption.id
                            ? statusOption.activeClass
                            : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                        )}
                      >
                        {statusOption.label}
                      </button>
                    ))}
                  </div>

                  {/* Notes Input */}
                  <Input
                    type="text"
                    placeholder="Catatan (opsional)..."
                    value={student.notes || ''}
                    onChange={(e) => handleNotesChange(student.studentId, e.target.value)}
                    className="h-8 text-xs max-w-xs bg-white text-slate-900 border-slate-300 placeholder:text-slate-500"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              size="md"
              isLoading={isSaving}
              disabled={!selectedSubjectId || !selectedClassId || students.length === 0}
              className="gap-2 font-bold px-6 bg-blue-900 text-white hover:bg-blue-800"
            >
              <Save className="h-4 w-4" />
              <span>Simpan Presensi KBM</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
