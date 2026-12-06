'use client';

import React, { useEffect, useState } from 'react';
import {
  ekskulApi,
  EkskulAchievementItem,
  EkskulJournalItem,
  EkskulLookupData,
  EkskulMemberItem,
} from '@/features/ekstrakurikuler/ekskul-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Award, Plus } from 'lucide-react';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'pembina-anggota': {
    title: 'Pembina & Anggota Ekstrakurikuler',
    description: 'Pengelolaan pembina ekstrakurikuler dan pendaftaran anggota aktif per bidang.',
  },
  'jadwal-presensi': {
    title: 'Jadwal Latihan & Presensi',
    description: 'Pencatatan agenda latihan rutin, jumlah kehadiran anggota, dan catatan pembina.',
  },
  'penilaian-sertifikat': {
    title: 'Penilaian, Prestasi & Sertifikat',
    description: 'Pencatatan predikat nilai ekstrakurikuler, prestasi lomba, dan nomor sertifikat siswa.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Ekstrakurikuler.';
  }
  return 'Gagal memuat data Ekstrakurikuler.';
}

export function EkskulSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['pembina-anggota'];

  const [lookups, setLookups] = useState<EkskulLookupData>({ extracurriculars: [], students: [] });
  const [members, setMembers] = useState<EkskulMemberItem[]>([]);
  const [journals, setJournals] = useState<EkskulJournalItem[]>([]);
  const [achievements, setAchievements] = useState<EkskulAchievementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [ekskulId, setEkskulId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().slice(0, 10));
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [levelValue, setLevelValue] = useState<'sekolah' | 'kota' | 'provinsi' | 'nasional'>('sekolah');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const l = await ekskulApi.getLookups();
      setLookups(l);
      if (!ekskulId && l.extracurriculars.length > 0) setEkskulId(l.extracurriculars[0].id);
      if (!studentId && l.students.length > 0) setStudentId(l.students[0].id);

      if (submoduleSlug === 'jadwal-presensi') {
        setJournals(await ekskulApi.listJournals());
      } else if (submoduleSlug === 'penilaian-sertifikat') {
        setAchievements(await ekskulApi.listAchievements());
      } else {
        setMembers(await ekskulApi.listMembers());
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setShowForm(false);
    setFieldA('');
    setFieldB('');
    setFieldC('');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ekskulId) return;
    setSaving(true);
    setError(null);

    try {
      if (submoduleSlug === 'jadwal-presensi') {
        await ekskulApi.createJournal({
          extracurricular_id: ekskulId,
          session_date: dateValue,
          activity: fieldA.trim(),
          present_count: Number(fieldB) || 0,
          notes: fieldC.trim() || undefined,
        });
      } else if (submoduleSlug === 'penilaian-sertifikat') {
        await ekskulApi.createAchievement({
          extracurricular_id: ekskulId,
          student_id: studentId,
          title: fieldA.trim(),
          level: levelValue,
          grade: fieldB.trim() || undefined,
          certificate_number: fieldC.trim() || undefined,
          issued_date: dateValue,
        });
      } else {
        await ekskulApi.createMember({
          extracurricular_id: ekskulId,
          student_id: studentId,
          role: fieldA.trim() || 'anggota',
          joined_at: dateValue,
        });
      }

      setFieldA('');
      setFieldB('');
      setFieldC('');
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
            <Badge variant="info">
              <Award className="mr-1 h-3 w-3" /> Ekstrakurikuler
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
          <Plus className="h-4 w-4" />
          {showForm ? 'Tutup Form' : 'Tambah Data'}
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input {meta.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Ekstrakurikuler</label>
                <select
                  value={ekskulId}
                  onChange={(e) => setEkskulId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  required
                >
                  <option value="">
                    {lookups.extracurriculars.length === 0 ? '-- Belum ada ekstrakurikuler --' : '-- Pilih Ekstrakurikuler --'}
                  </option>
                  {lookups.extracurriculars.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.category})
                    </option>
                  ))}
                </select>
              </div>

              {submoduleSlug !== 'jadwal-presensi' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Siswa</label>
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    required
                  >
                    <option value="">
                      {lookups.students.length === 0 ? '-- Belum ada data siswa --' : '-- Pilih Siswa --'}
                    </option>
                    {lookups.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} — {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal</label>
                <Input type="date" value={dateValue} onChange={(e) => setDateValue(e.target.value)} required />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {submoduleSlug === 'jadwal-presensi'
                    ? 'Materi / Agenda Latihan'
                    : submoduleSlug === 'penilaian-sertifikat'
                      ? 'Judul Prestasi / Penilaian'
                      : 'Peran Anggota'}
                </label>
                <Input
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  placeholder={submoduleSlug === 'pembina-anggota' ? 'anggota / ketua / sekretaris' : 'Masukkan detail...'}
                  required={submoduleSlug !== 'pembina-anggota'}
                />
              </div>

              {submoduleSlug !== 'pembina-anggota' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'jadwal-presensi' ? 'Jumlah Hadir' : 'Predikat Nilai (A/B/C)'}
                    </label>
                    <Input
                      type={submoduleSlug === 'jadwal-presensi' ? 'number' : 'text'}
                      value={fieldB}
                      onChange={(e) => setFieldB(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'jadwal-presensi' ? 'Catatan Latihan' : 'Nomor Sertifikat'}
                    </label>
                    <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} />
                  </div>
                </>
              )}

              {submoduleSlug === 'penilaian-sertifikat' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tingkat Prestasi</label>
                  <select
                    value={levelValue}
                    onChange={(e) =>
                      setLevelValue(e.target.value as 'sekolah' | 'kota' | 'provinsi' | 'nasional')
                    }
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="sekolah">Sekolah</option>
                    <option value="kota">Kota / Kabupaten</option>
                    <option value="provinsi">Provinsi</option>
                    <option value="nasional">Nasional</option>
                  </select>
                </div>
              )}

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rekap {meta.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data Ekstrakurikuler...</p>
          ) : submoduleSlug === 'jadwal-presensi' ? (
            journals.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada jurnal latihan & presensi.</p>
            ) : (
              <div className="space-y-3">
                {journals.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.extracurricular?.name || 'Ekskul'} — {item.activity}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">Hadir: {item.attendance?.present_count ?? 0}</Badge>
                        <Badge variant="outline">{item.session_date}</Badge>
                      </div>
                    </div>
                    {item.notes && <p className="mt-2 text-sm text-slate-700">{item.notes}</p>}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'penilaian-sertifikat' ? (
            achievements.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada data penilaian, prestasi & sertifikat.</p>
            ) : (
              <div className="space-y-3">
                {achievements.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.title} ({item.extracurricular?.name || 'Ekskul'})
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.level}</Badge>
                        {item.grade && <Badge variant="success">Nilai: {item.grade}</Badge>}
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id} · No.
                      Sertifikat: {item.certificate_number || '-'}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : members.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada anggota ekstrakurikuler terdaftar.</p>
          ) : (
            <div className="space-y-3">
              {members.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">
                      {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{item.extracurricular?.name || 'Ekskul'}</Badge>
                      <Badge variant="outline">{item.role}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">Status: {item.status}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
