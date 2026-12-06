'use client';

import React, { useEffect, useState } from 'react';
import { kesiswaanApi } from '@/features/kesiswaan/kesiswaan-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Trash2 } from 'lucide-react';

export function KesiswaanSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [studentId, setStudentId] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [fieldD, setFieldD] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isWritable = ['data-keluarga', 'mutasi-siswa', 'kenaikan-kelas', 'kelulusan', 'beasiswa', 'organisasi-siswa'].includes(submoduleSlug);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [stuList, clsList] = await Promise.all([
        kesiswaanApi.listStudentsLookup(search || undefined),
        kesiswaanApi.listClassesLookup(),
      ]);
      setStudents(stuList);
      setClasses(clsList);
      if (!studentId && stuList.length > 0) setStudentId(stuList[0].id);
      if (!targetClassId && clsList.length > 0) setTargetClassId(clsList[0].id);

      if (submoduleSlug === 'data-keluarga') {
        setRows(await kesiswaanApi.listFamilies(search || undefined));
      } else if (['alamat-kontak-darurat', 'riwayat-pendidikan', 'kartu-pelajar'].includes(submoduleSlug)) {
        setRows(stuList);
      } else if (submoduleSlug === 'riwayat-kelas' || submoduleSlug === 'kenaikan-kelas') {
        setRows(await kesiswaanApi.listClassHistories(search || undefined));
      } else if (submoduleSlug === 'mutasi-siswa') {
        setRows(await kesiswaanApi.listMutations());
      } else if (submoduleSlug === 'beasiswa') {
        setRows(await kesiswaanApi.listScholarships());
      } else if (submoduleSlug === 'organisasi-siswa') {
        setRows(await kesiswaanApi.listOrganizations());
      } else if (submoduleSlug === 'kelulusan' || submoduleSlug === 'alumni') {
        setRows(await kesiswaanApi.listAlumni());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Kesiswaan.');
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
    if (!studentId) return;
    setError(null);
    try {
      if (submoduleSlug === 'data-keluarga') {
        await kesiswaanApi.createFamily({
          student_id: studentId,
          guardian_name: fieldA,
          relationship: (fieldB as 'ayah' | 'ibu' | 'wali') || 'ayah',
          phone: fieldC || undefined,
          occupation: fieldD || undefined,
          is_primary: isPrimary,
        });
      } else if (submoduleSlug === 'kenaikan-kelas') {
        await kesiswaanApi.promoteStudent({
          student_id: studentId,
          target_class_id: targetClassId,
          joined_at: dateVal,
        });
      } else if (submoduleSlug === 'kelulusan') {
        await kesiswaanApi.graduateStudent({
          student_id: studentId,
          graduation_year: Number(fieldA || new Date().getFullYear()),
          next_institution: fieldB || undefined,
        });
      } else if (submoduleSlug === 'mutasi-siswa') {
        await kesiswaanApi.createMutation({
          student_id: studentId,
          mutation_type: (fieldA as any) || 'keluar',
          mutation_date: dateVal,
          origin_or_target_school: fieldB,
          sk_number: fieldC || undefined,
        });
      } else if (submoduleSlug === 'beasiswa') {
        await kesiswaanApi.createScholarship({
          student_id: studentId,
          program_name: fieldA,
          provider: fieldB || undefined,
          amount: Number(fieldC || 0),
        });
      } else if (submoduleSlug === 'organisasi-siswa') {
        await kesiswaanApi.createOrganization({
          student_id: studentId,
          organization_name: fieldA || 'OSIS',
          position: fieldB,
          period_label: fieldC || '2026/2027',
        });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setFieldD('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data kesiswaan.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">03. Kesiswaan</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">
            {submoduleSlug.replace(/-/g, ' ')}
          </h1>
        </div>
        {isWritable && (
          <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Tutup Form' : 'Tambah / Proses'}
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}

      {showForm && isWritable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Form Kesiswaan</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">Siswa</label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  required
                >
                  <option value="">
                    {students.length === 0 ? '-- Belum ada data siswa --' : '-- Pilih Siswa --'}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} (NIS: {s.nis || '-'})
                    </option>
                  ))}
                </select>
              </div>
              {submoduleSlug === 'data-keluarga' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Orang Tua / Wali</label>
                    <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Contoh: Budi Santoso" className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Hubungan Keluarga</label>
                    <select
                      value={fieldB || 'ayah'}
                      onChange={(e) => setFieldB(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                    >
                      <option value="ayah">Ayah</option>
                      <option value="ibu">Ibu</option>
                      <option value="wali">Wali</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">No. HP / WhatsApp</label>
                    <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} placeholder="08..." className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Pekerjaan</label>
                    <Input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Contoh: Karyawan Swasta" className="text-xs" />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                    <input
                      id="is-primary-guardian"
                      type="checkbox"
                      checked={isPrimary}
                      onChange={(e) => setIsPrimary(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300"
                    />
                    <label htmlFor="is-primary-guardian" className="text-xs text-slate-700">
                      Jadikan sebagai Wali Utama (penerima tagihan & notifikasi)
                    </label>
                  </div>
                </>
              ) : submoduleSlug === 'kenaikan-kelas' ? (
                <div>
                  <label className="block text-xs font-medium mb-1">Kelas Tujuan</label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                    required
                  >
                    <option value="">
                      {classes.length === 0 ? '-- Belum ada data kelas --' : '-- Pilih Kelas Tujuan --'}
                    </option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'mutasi-siswa'
                        ? 'Jenis (masuk / keluar)'
                        : submoduleSlug === 'kelulusan'
                          ? 'Tahun Lulus'
                          : submoduleSlug === 'beasiswa'
                            ? 'Nama Program Beasiswa'
                            : 'Organisasi (OSIS / MPK)'}
                    </label>
                    <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'mutasi-siswa'
                        ? 'Sekolah Asal / Tujuan'
                        : submoduleSlug === 'kelulusan'
                          ? 'Sekolah Lanjutan (Opsional)'
                          : submoduleSlug === 'beasiswa'
                            ? 'Pemberi Beasiswa'
                            : 'Jabatan'}
                    </label>
                    <Input
                      required={submoduleSlug === 'mutasi-siswa' || submoduleSlug === 'organisasi-siswa'}
                      value={fieldB}
                      onChange={(e) => setFieldB(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'mutasi-siswa'
                        ? 'Nomor SK (Opsional)'
                        : submoduleSlug === 'beasiswa'
                          ? 'Nominal (Rp)'
                          : submoduleSlug === 'organisasi-siswa'
                            ? 'Periode'
                            : 'Keterangan'}
                    </label>
                    <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                  </div>
                </>
              )}
              {(submoduleSlug === 'mutasi-siswa' || submoduleSlug === 'kenaikan-kelas') && (
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal Efektif</label>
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
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-sm font-semibold">Daftar Data</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-60">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari siswa..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadData} className="text-xs">Cari</Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data kesiswaan...</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  {submoduleSlug === 'data-keluarga' ? (
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Info Keluarga</th>
                      <th className="px-3 py-2">Orang Tua / Wali</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Detail</th>
                      <th className="px-3 py-2">Keterangan</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y">
                  {rows.map((r: any) =>
                    submoduleSlug === 'data-keluarga' ? (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          <div>{r.full_name}</div>
                          <div className="text-[11px] font-normal text-slate-500">
                            NIS: {r.nis || '-'}
                            {r.active_classes?.[0]?.name ? ` • ${r.active_classes[0].name}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          <div>{r.child_order ? `Anak ke-${r.child_order}` : 'Anak ke- (-)'}{r.siblings_count !== null && r.siblings_count !== undefined ? ` • ${r.siblings_count} saudara` : ''}</div>
                          <div className="text-[11px] text-slate-500">{r.living_with ? `Tinggal: ${r.living_with}` : 'Tinggal bersama orang tua'}</div>
                        </td>
                        <td className="px-3 py-2">
                          {Array.isArray(r.guardians) && r.guardians.length > 0 ? (
                            <div className="space-y-1">
                              {r.guardians.map((g: any) => (
                                <div key={g.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
                                  <div>
                                    <span className="font-medium capitalize text-slate-800">
                                      {g.pivot?.relationship || 'wali'}: {g.full_name}
                                    </span>
                                    {g.pivot?.is_primary && (
                                      <Badge variant="outline" className="ml-1.5 text-[10px] border-emerald-300 text-emerald-700">Utama</Badge>
                                    )}
                                    <div className="text-[11px] text-slate-500">
                                      {g.phone || g.whatsapp_number || '-'}
                                      {g.occupation ? ` • ${g.occupation}` : ''}
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-6 px-1.5 text-rose-600"
                                    onClick={async () => {
                                      await kesiswaanApi.deleteFamilyGuardian(r.id, g.id);
                                      await loadData();
                                    }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ada data orang tua/wali</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline">
                            {Array.isArray(r.guardians) && r.guardians.length > 0 ? 'Tercatat' : 'Belum Lengkap'}
                          </Badge>
                        </td>
                      </tr>
                    ) : (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {r.full_name || r.student?.full_name || '-'}
                        </td>
                        <td className="px-3 py-2">
                          {r.class?.name || r.school_class?.name || r.program_name || r.organization_name || r.origin_or_target_school || r.origin_school_name || r.address || (r.graduation_year ? `Lulus ${r.graduation_year}` : '-')}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {r.position || r.provider || r.next_institution || r.phone || r.nis || '-'}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline">{r.status || r.current_status || 'aktif'}</Badge>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
