'use client';

import React, { useEffect, useState } from 'react';
import { hrmApi, HrmEmployeeSummary } from '@/features/hrm/hrm-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Search } from 'lucide-react';

export function HrmSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [employees, setEmployees] = useState<HrmEmployeeSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form states
  const [employeeId, setEmployeeId] = useState('');
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [fieldD, setFieldD] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const isWritable = [
    'identitas-keluarga',
    'kontrak-kerja',
    'sk-pengangkatan',
    'penugasan-guru',
    'beban-kerja',
    'penilaian-kinerja',
    'penggajian-tunjangan',
    'pensiun-pemberhentian',
  ].includes(submoduleSlug);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const empList = await hrmApi.listEmployeesLookup(search || undefined);
      setEmployees(empList);
      if (!employeeId && empList.length > 0) {
        setEmployeeId(empList[0].id);
      }

      if (submoduleSlug === 'identitas-keluarga') {
        setRows(await hrmApi.listFamilies(search || undefined));
      } else if (['jabatan-struktur', 'status-kepegawaian'].includes(submoduleSlug)) {
        setRows(empList);
      } else if (submoduleSlug === 'riwayat-pendidikan') {
        setRows(await hrmApi.listEducations(search || undefined));
      } else if (submoduleSlug === 'riwayat-pekerjaan') {
        setRows(await hrmApi.listCareers(search || undefined));
      } else if (submoduleSlug === 'sertifikasi-pelatihan') {
        setRows(await hrmApi.listCertifications(search || undefined));
      } else if (submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') {
        setRows(await hrmApi.listContracts(submoduleSlug === 'sk-pengangkatan' ? 'sk_pengangkatan' : 'kontrak'));
      } else if (submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') {
        setRows(await hrmApi.listAssignments());
      } else if (submoduleSlug === 'penilaian-kinerja') {
        setRows(await hrmApi.listPerformanceReviews());
      } else if (submoduleSlug === 'penggajian-tunjangan') {
        setRows(await hrmApi.listPayrolls());
      } else if (submoduleSlug === 'pensiun-pemberhentian') {
        setRows(await hrmApi.listOffboardings());
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Kepegawaian.');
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
    if (!employeeId) return;
    setError(null);
    try {
      if (submoduleSlug === 'identitas-keluarga') {
        await hrmApi.createFamilyMember({
          employee_profile_id: employeeId,
          full_name: fieldA,
          relationship: (fieldB as 'pasangan' | 'anak' | 'orang_tua' | 'wali') || 'anak',
          gender: (fieldC as 'L' | 'P') || undefined,
          occupation: fieldD || undefined,
        });
      } else if (submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') {
        await hrmApi.createContract({
          employee_profile_id: employeeId,
          record_type: submoduleSlug === 'sk-pengangkatan' ? 'sk_pengangkatan' : 'kontrak',
          number: fieldA,
          title: fieldB,
          start_date: dateVal,
          issuer: fieldC || undefined,
        });
      } else if (submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') {
        await hrmApi.createAssignment({
          employee_profile_id: employeeId,
          role_or_subject: fieldA,
          weekly_hours: Number(fieldB || 0),
          equivalence_hours: Number(fieldC || 0),
        });
      } else if (submoduleSlug === 'penilaian-kinerja') {
        await hrmApi.createPerformanceReview({
          employee_profile_id: employeeId,
          period_label: fieldA || '2026 Semester 1',
          score: Number(fieldB || 85),
          predicate: fieldC || 'Baik',
        });
      } else if (submoduleSlug === 'penggajian-tunjangan') {
        await hrmApi.createPayroll({
          employee_profile_id: employeeId,
          period_month: fieldA || new Date().toISOString().slice(0, 7),
          base_salary: Number(fieldB || 0),
          allowances: Number(fieldC || 0),
        });
      } else if (submoduleSlug === 'pensiun-pemberhentian') {
        await hrmApi.createOffboarding({
          employee_profile_id: employeeId,
          offboarding_type: (fieldA as any) || 'pensiun',
          effective_date: dateVal,
          sk_number: fieldB || undefined,
          reason: fieldC || undefined,
        });
      }
      setFieldA('');
      setFieldB('');
      setFieldC('');
      setFieldD('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data kepegawaian.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">02. Kepegawaian (HRM)</Badge>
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
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Tambah Data Kepegawaian</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium mb-1">Pegawai / Guru</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  required
                >
                  <option value="">
                    {employees.length === 0
                      ? '-- Belum ada data pegawai/guru (tambahkan di Data Guru/Pegawai) --'
                      : '-- Pilih Pegawai / Guru --'}
                  </option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.job_title || emp.employee_category || 'Pegawai'})
                    </option>
                  ))}
                </select>
              </div>
              {submoduleSlug === 'identitas-keluarga' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Anggota Keluarga</label>
                    <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Contoh: Siti Aminah" className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Hubungan dengan Pegawai</label>
                    <select
                      value={fieldB || 'anak'}
                      onChange={(e) => setFieldB(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                    >
                      <option value="pasangan">Pasangan (Suami / Istri)</option>
                      <option value="anak">Anak</option>
                      <option value="orang_tua">Orang Tua</option>
                      <option value="wali">Wali / Tanggungan Lain</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jenis Kelamin</label>
                    <select
                      value={fieldC || ''}
                      onChange={(e) => setFieldC(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                    >
                      <option value="">-- Opsional --</option>
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Pekerjaan / Pendidikan</label>
                    <Input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Contoh: Pelajar / Guru" className="text-xs" />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan'
                        ? 'Nomor SK / Kontrak'
                        : submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja'
                          ? 'Mata Pelajaran / Tugas'
                          : submoduleSlug === 'penilaian-kinerja'
                            ? 'Periode Penilaian'
                            : submoduleSlug === 'penggajian-tunjangan'
                              ? 'Periode Bulan (YYYY-MM)'
                              : 'Jenis (pensiun / mutasi / berhenti)'}
                    </label>
                    <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan'
                        ? 'Judul Kontrak / SK'
                        : submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja'
                          ? 'Jam Tatap Muka (JTM/Minggu)'
                          : submoduleSlug === 'penilaian-kinerja'
                            ? 'Nilai Kinerja (0-100)'
                            : submoduleSlug === 'penggajian-tunjangan'
                              ? 'Gaji Pokok (Rp)'
                              : 'Nomor SK'}
                    </label>
                    <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan'
                        ? 'Penerbit SK'
                        : submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja'
                          ? 'Ekuivalensi Jam'
                          : submoduleSlug === 'penilaian-kinerja'
                            ? 'Predikat (Amat Baik / Baik)'
                            : submoduleSlug === 'penggajian-tunjangan'
                              ? 'Tunjangan (Rp)'
                              : 'Alasan / Keterangan'}
                    </label>
                    <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                  </div>
                </>
              )}
              {(submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan' || submoduleSlug === 'pensiun-pemberhentian') && (
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal Berlaku / Efektif</label>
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
                placeholder="Cari nama pegawai..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadData} className="text-xs">Cari</Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data kepegawaian...</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada data pada submodul ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  {submoduleSlug === 'identitas-keluarga' ? (
                    <tr>
                      <th className="px-3 py-2">Nama Pegawai / Guru</th>
                      <th className="px-3 py-2">Status & Pasangan</th>
                      <th className="px-3 py-2">Anggota Keluarga Tercatat</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="px-3 py-2">Nama Pegawai</th>
                      <th className="px-3 py-2">Detail Utama</th>
                      <th className="px-3 py-2">Informasi Tambahan</th>
                      <th className="px-3 py-2">Status</th>
                      {isWritable && <th className="px-3 py-2">Aksi</th>}
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y">
                  {rows.map((r: any) =>
                    submoduleSlug === 'identitas-keluarga' ? (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          <div>{r.full_name}</div>
                          <div className="text-[11px] font-normal text-slate-500">
                            {r.job_title || r.employee_category || 'Pegawai'}
                            {r.nip ? ` • NIP: ${r.nip}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          <div>Status: {r.marital_status || '-'}</div>
                          <div className="text-[11px] text-slate-500">
                            Pasangan: {r.spouse_name || '-'} ({r.children_count ?? 0} anak)
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {Array.isArray(r.family_members) && r.family_members.length > 0 ? (
                            <div className="space-y-1">
                              {r.family_members.map((fm: any) => (
                                <div key={fm.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
                                  <div>
                                    <span className="font-medium capitalize text-slate-800">
                                      {fm.relationship?.replace('_', ' ') || 'keluarga'}: {fm.full_name}
                                    </span>
                                    <div className="text-[11px] text-slate-500">
                                      {fm.gender ? `${fm.gender}` : '-'}
                                      {fm.occupation ? ` • ${fm.occupation}` : fm.education_level ? ` • ${fm.education_level}` : ''}
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-6 px-1.5 text-rose-600"
                                    onClick={async () => {
                                      await hrmApi.deleteFamilyMember(fm.id);
                                      await loadData();
                                    }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ada anggota keluarga tercatat</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline">
                            {(Array.isArray(r.family_members) && r.family_members.length > 0) || r.spouse_name ? 'Tercatat' : 'Belum Diisi'}
                          </Badge>
                        </td>
                      </tr>
                    ) : (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {r.full_name || r.employee?.full_name || r.employee_profile?.full_name || '-'}
                        </td>
                        <td className="px-3 py-2">
                          {r.title || r.role_or_subject || r.institution_name || r.certificate_name || r.period_label || r.period_month || r.job_title || r.offboarding_type || '-'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {r.number || r.sk_number || r.graduation_year || r.year || r.status_upt || r.net_salary || r.score || (r.weekly_hours !== undefined ? `${r.weekly_hours} JTM` : '-')}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline">
                            {r.status || r.predicate || (r.is_active === false ? 'Nonaktif' : 'Aktif')}
                          </Badge>
                        </td>
                        {isWritable && (
                          <td className="px-3 py-2">
                            {(submoduleSlug === 'kontrak-kerja' || submoduleSlug === 'sk-pengangkatan') && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-rose-600"
                                onClick={async () => {
                                  await hrmApi.deleteContract(r.id);
                                  await loadData();
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                            {(submoduleSlug === 'penugasan-guru' || submoduleSlug === 'beban-kerja') && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-rose-600"
                                onClick={async () => {
                                  await hrmApi.deleteAssignment(r.id);
                                  await loadData();
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </td>
                        )}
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
