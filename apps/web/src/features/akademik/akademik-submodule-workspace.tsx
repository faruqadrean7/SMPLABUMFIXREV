'use client';

import React, { useEffect, useState } from 'react';
import { akademikApi } from '@/features/akademik/akademik-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus } from 'lucide-react';

export function AkademikSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [subjectId, setSubjectId] = useState('');
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isWritable = ['kurikulum', 'capaian-pembelajaran', 'kalender-akademik', 'modul-ajar', 'uts-uas-asesmen'].includes(submoduleSlug);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const subList = await akademikApi.listSubjectsLookup();
      setSubjects(subList);
      if (!subjectId && subList.length > 0) setSubjectId(subList[0].id);

      if (submoduleSlug === 'kurikulum') {
        setRows(await akademikApi.listCurriculums());
      } else if (submoduleSlug === 'guru-pengampu') {
        setRows(await akademikApi.listTeachingAssignments());
      } else if (submoduleSlug === 'wali-kelas' || submoduleSlug === 'kenaikan-kelas' || submoduleSlug === 'kelulusan') {
        setRows(await akademikApi.listHomerooms());
      } else if (submoduleSlug === 'capaian-pembelajaran') {
        setRows(await akademikApi.listLearningOutcomes());
      } else if (submoduleSlug === 'kalender-akademik') {
        setRows(await akademikApi.listCalendarEvents());
      } else if (submoduleSlug === 'modul-ajar') {
        setRows(await akademikApi.listLessonModules());
      } else if (submoduleSlug === 'uts-uas-asesmen') {
        setRows(await akademikApi.listAssessments());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Akademik.');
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
      if (submoduleSlug === 'kurikulum') {
        await akademikApi.createCurriculum({ code: fieldA, name: fieldB, effective_year: fieldC || '2026/2027' });
      } else if (submoduleSlug === 'capaian-pembelajaran') {
        await akademikApi.createLearningOutcome({ subject_id: subjectId || undefined, code: fieldA, phase: fieldB || 'Fase D', description: fieldC });
      } else if (submoduleSlug === 'kalender-akademik') {
        await akademikApi.createCalendarEvent({ title: fieldA, category: fieldB || 'efektif', start_date: dateVal });
      } else if (submoduleSlug === 'modul-ajar') {
        await akademikApi.createLessonModule({ subject_id: subjectId || undefined, title: fieldA, grade_level: fieldB || 'Kelas 7' });
      } else if (submoduleSlug === 'uts-uas-asesmen') {
        await akademikApi.createAssessment({ subject_id: subjectId || undefined, title: fieldA, assessment_type: fieldB || 'uts', assessment_date: dateVal, weight_percent: Number(fieldC || 30) });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data akademik.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">04. Akademik &amp; Kurikulum</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">
            {submoduleSlug.replace(/-/g, ' ')}
          </h1>
        </div>
        {isWritable && (
          <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Tutup Form' : 'Tambah Data'}
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}

      {showForm && isWritable && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Tambah Data Akademik</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              {['capaian-pembelajaran', 'modul-ajar', 'uts-uas-asesmen'].includes(submoduleSlug) && (
                <div>
                  <label className="block text-xs font-medium mb-1">Mata Pelajaran</label>
                  <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800">
                    <option value="">
                      {subjects.length === 0 ? '-- Belum ada data mata pelajaran --' : '-- Pilih Mata Pelajaran --'}
                    </option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kurikulum' || submoduleSlug === 'capaian-pembelajaran' ? 'Kode' : 'Judul / Nama'}
                </label>
                <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {submoduleSlug === 'kurikulum'
                    ? 'Nama Kurikulum'
                    : submoduleSlug === 'capaian-pembelajaran'
                      ? 'Fase (Fase D)'
                      : submoduleSlug === 'kalender-akademik'
                        ? 'Kategori (efektif / ujian / libur / rapor)'
                        : submoduleSlug === 'modul-ajar'
                          ? 'Tingkat Kelas'
                          : 'Jenis (uts / uas / sumatif / formatif)'}
                </label>
                <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
              </div>
              {['kurikulum', 'capaian-pembelajaran', 'uts-uas-asesmen'].includes(submoduleSlug) && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {submoduleSlug === 'kurikulum' ? 'Tahun Berlaku' : submoduleSlug === 'capaian-pembelajaran' ? 'Deskripsi Capaian' : 'Bobot (%)'}
                  </label>
                  <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                </div>
              )}
              {['kalender-akademik', 'uts-uas-asesmen'].includes(submoduleSlug) && (
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal</label>
                  <Input type="date" required value={dateVal} onChange={(e) => setDateVal(e.target.value)} className="text-xs" />
                </div>
              )}
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" size="sm" className="text-xs">Simpan</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm font-semibold">Daftar Data</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data akademik...</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Judul / Nama</th>
                    <th className="px-3 py-2">Detail</th>
                    <th className="px-3 py-2">Keterangan</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {r.name || r.title || r.code || r.subject?.name || '-'}
                      </td>
                      <td className="px-3 py-2">
                        {r.teacher?.full_name || r.homeroom_teacher?.full_name || r.subject?.name || r.effective_year || r.phase || r.category || r.assessment_type || '-'}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {r.class?.name || r.start_date || r.assessment_date || r.grade_level || r.description || '-'}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{r.status || (r.is_active === false ? 'Nonaktif' : 'Aktif')}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
