'use client';

import React, { useEffect, useState } from 'react';
import {
  uksApi,
  UksHealthProfileItem,
  UksMedicineItem,
  UksPeriodicCheckItem,
  UksReferralItem,
  UksStudentLookup,
  UksVisitItem,
} from '@/features/uks/uks-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Lock, Plus, ShieldAlert } from 'lucide-react';

const SUBMODULE_META: Record<string, { title: string; description: string }> = {
  'data-kesehatan-siswa': {
    title: 'Data Kesehatan Siswa',
    description: 'Rekam medis dasar, golongan darah, riwayat alergi, dan kontak darurat terenkripsi.',
  },
  'pemeriksaan-berkala': {
    title: 'Pemeriksaan Berkala',
    description: 'Pencatatan tinggi/berat badan, pemeriksaan mata, gigi, dan catatan kesehatan berkala.',
  },
  'kunjungan-uks': {
    title: 'Catatan Kunjungan UKS',
    description: 'Pencatatan kunjungan siswa ke ruang UKS beserta keluhan dan tindakan pertolongan.',
  },
  'kondisi-darurat': {
    title: 'Catatan Kondisi Darurat',
    description: 'Penanganan cepat kondisi darurat medis dan pertolongan pertama di lingkungan sekolah.',
  },
  'inventaris-obat': {
    title: 'Inventaris Obat UKS',
    description: 'Pengelolaan stok obat-obatan, alat kesehatan, satuan, dan tanggal kedaluwarsa.',
  },
  'rujukan-kesehatan': {
    title: 'Rujukan Kesehatan',
    description: 'Dokumentasi rujukan siswa ke Puskesmas atau Rumah Sakit beserta pendamping.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data UKS.';
  }
  return 'Gagal memuat data UKS.';
}

export function UksSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['data-kesehatan-siswa'];

  const [students, setStudents] = useState<UksStudentLookup[]>([]);
  const [profiles, setProfiles] = useState<UksHealthProfileItem[]>([]);
  const [checks, setChecks] = useState<UksPeriodicCheckItem[]>([]);
  const [visits, setVisits] = useState<UksVisitItem[]>([]);
  const [medicines, setMedicines] = useState<UksMedicineItem[]>([]);
  const [referrals, setReferrals] = useState<UksReferralItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [studentId, setStudentId] = useState('');
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().slice(0, 10));
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [notesA, setNotesA] = useState('');
  const [notesB, setNotesB] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const studentList = await uksApi.listStudentsLookup();
      setStudents(studentList);
      if (!studentId && studentList.length > 0) {
        setStudentId(studentList[0].id);
      }

      if (submoduleSlug === 'pemeriksaan-berkala') {
        setChecks(await uksApi.listPeriodicChecks());
      } else if (submoduleSlug === 'kunjungan-uks') {
        setVisits(await uksApi.listVisits('kunjungan_biasa'));
      } else if (submoduleSlug === 'kondisi-darurat') {
        setVisits(await uksApi.listVisits('darurat'));
      } else if (submoduleSlug === 'inventaris-obat') {
        setMedicines(await uksApi.listMedicines());
      } else if (submoduleSlug === 'rujukan-kesehatan') {
        setReferrals(await uksApi.listReferrals());
      } else {
        setProfiles(await uksApi.listHealthProfiles());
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
    setNotesA('');
    setNotesB('');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (submoduleSlug === 'inventaris-obat') {
        await uksApi.createMedicine({
          medicine_code: fieldA.trim(),
          name: fieldB.trim(),
          stock_qty: Number(fieldC) || 0,
          expired_date: dateValue || undefined,
        });
      } else if (submoduleSlug === 'pemeriksaan-berkala') {
        await uksApi.createPeriodicCheck({
          student_id: studentId,
          check_date: dateValue,
          height_cm: fieldA ? Number(fieldA) : undefined,
          weight_kg: fieldB ? Number(fieldB) : undefined,
          vision_status: fieldC.trim() || undefined,
          notes: notesA.trim() || undefined,
        });
      } else if (submoduleSlug === 'kunjungan-uks' || submoduleSlug === 'kondisi-darurat') {
        await uksApi.createVisit({
          student_id: studentId,
          visit_date: dateValue,
          visit_type: submoduleSlug === 'kondisi-darurat' ? 'darurat' : 'kunjungan_biasa',
          complaint: notesA.trim() || undefined,
          treatment: notesB.trim() || undefined,
          medicine_given: fieldA.trim() || undefined,
        });
      } else if (submoduleSlug === 'rujukan-kesehatan') {
        await uksApi.createReferral({
          student_id: studentId,
          referral_date: dateValue,
          destination_facility: fieldA.trim(),
          accompanied_by: fieldB.trim() || undefined,
          reason: notesA.trim() || undefined,
        });
      } else {
        await uksApi.createHealthProfile({
          student_id: studentId,
          blood_type: fieldA.trim() || undefined,
          height_cm: fieldB ? Number(fieldB) : undefined,
          emergency_contact: fieldC.trim() || undefined,
          allergies: notesA.trim() || undefined,
          medical_history: notesB.trim() || undefined,
        });
      }

      setFieldA('');
      setFieldB('');
      setFieldC('');
      setNotesA('');
      setNotesB('');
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
            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-800">
              <Lock className="mr-1 h-3 w-3" /> Data Kesehatan Terenkripsi
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
          <Plus className="h-4 w-4" />
          {showForm ? 'Tutup Form' : 'Tambah Catatan UKS'}
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input {meta.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              {submoduleSlug !== 'inventaris-obat' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Siswa</label>
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    required
                  >
                    <option value="">
                      {students.length === 0 ? '-- Belum ada data siswa --' : '-- Pilih Siswa --'}
                    </option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} — {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {submoduleSlug === 'inventaris-obat' ? 'Tanggal Kedaluwarsa' : 'Tanggal'}
                </label>
                <Input type="date" value={dateValue} onChange={(e) => setDateValue(e.target.value)} required />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {submoduleSlug === 'inventaris-obat'
                    ? 'Kode Obat'
                    : submoduleSlug === 'pemeriksaan-berkala'
                      ? 'Tinggi Badan (cm)'
                      : submoduleSlug === 'kunjungan-uks' || submoduleSlug === 'kondisi-darurat'
                        ? 'Obat yang Diberikan'
                        : submoduleSlug === 'rujukan-kesehatan'
                          ? 'Fasilitas Kesehatan Tujuan'
                          : 'Golongan Darah'}
                </label>
                <Input
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  required={submoduleSlug === 'inventaris-obat' || submoduleSlug === 'rujukan-kesehatan'}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {submoduleSlug === 'inventaris-obat'
                    ? 'Nama Obat'
                    : submoduleSlug === 'pemeriksaan-berkala'
                      ? 'Berat Badan (kg)'
                      : submoduleSlug === 'rujukan-kesehatan'
                        ? 'Pendamping'
                        : submoduleSlug === 'data-kesehatan-siswa'
                          ? 'Tinggi Badan (cm)'
                          : 'Catatan Singkat'}
                </label>
                <Input
                  value={fieldB}
                  onChange={(e) => setFieldB(e.target.value)}
                  required={submoduleSlug === 'inventaris-obat'}
                />
              </div>

              {(submoduleSlug === 'inventaris-obat' ||
                submoduleSlug === 'pemeriksaan-berkala' ||
                submoduleSlug === 'data-kesehatan-siswa') && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'inventaris-obat'
                      ? 'Jumlah Stok'
                      : submoduleSlug === 'pemeriksaan-berkala'
                        ? 'Status Penglihatan'
                        : 'Kontak Darurat Orang Tua'}
                  </label>
                  <Input
                    type={submoduleSlug === 'inventaris-obat' ? 'number' : 'text'}
                    value={fieldC}
                    onChange={(e) => setFieldC(e.target.value)}
                    required={submoduleSlug === 'inventaris-obat'}
                  />
                </div>
              )}

              {submoduleSlug !== 'inventaris-obat' && (
                <>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {submoduleSlug === 'kunjungan-uks' || submoduleSlug === 'kondisi-darurat'
                        ? 'Keluhan Siswa (Terenkripsi)'
                        : submoduleSlug === 'rujukan-kesehatan'
                          ? 'Alasan Rujukan (Terenkripsi)'
                          : submoduleSlug === 'data-kesehatan-siswa'
                            ? 'Riwayat Alergi (Terenkripsi)'
                            : 'Catatan Pemeriksaan (Terenkripsi)'}
                    </label>
                    <textarea
                      value={notesA}
                      onChange={(e) => setNotesA(e.target.value)}
                      rows={2}
                      className="w-full rounded-md border border-slate-200 p-3 text-sm"
                    />
                  </div>

                  {(submoduleSlug === 'kunjungan-uks' ||
                    submoduleSlug === 'kondisi-darurat' ||
                    submoduleSlug === 'data-kesehatan-siswa') && (
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        {submoduleSlug === 'data-kesehatan-siswa'
                          ? 'Riwayat Penyakit (Terenkripsi)'
                          : 'Tindakan / Pertolongan Pertama (Terenkripsi)'}
                      </label>
                      <textarea
                        value={notesB}
                        onChange={(e) => setNotesB(e.target.value)}
                        rows={2}
                        className="w-full rounded-md border border-slate-200 p-3 text-sm"
                      />
                    </div>
                  )}
                </>
              )}

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Data UKS'}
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
            <p className="py-8 text-center text-sm text-slate-500">Memuat data UKS...</p>
          ) : submoduleSlug === 'inventaris-obat' ? (
            medicines.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada data obat di inventaris UKS.</p>
            ) : (
              <div className="space-y-3">
                {medicines.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.medicine_code} — {item.name}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">
                          {item.stock_qty} {item.unit}
                        </Badge>
                        <Badge variant="outline">{item.status}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">Kedaluwarsa: {item.expired_date || '-'}</p>
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'pemeriksaan-berkala' ? (
            checks.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada data pemeriksaan berkala.</p>
            ) : (
              <div className="space-y-3">
                {checks.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id}
                      </div>
                      <Badge variant="outline">{item.check_date}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      TB: {item.height_cm ?? '-'} cm · BB: {item.weight_kg ?? '-'} kg · Mata: {item.vision_status || '-'}
                    </p>
                    {item.notes_enc && <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700">{item.notes_enc}</p>}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'kunjungan-uks' || submoduleSlug === 'kondisi-darurat' ? (
            visits.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan kunjungan.</p>
            ) : (
              <div className="space-y-3">
                {visits.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={item.visit_type === 'darurat' ? 'danger' : 'info'}>{item.visit_type}</Badge>
                        <Badge variant="outline">{item.visit_date}</Badge>
                      </div>
                    </div>
                    {item.complaint_enc && <p className="mt-2 text-sm text-slate-700">Keluhan: {item.complaint_enc}</p>}
                    {item.treatment_enc && <p className="mt-1 text-sm text-slate-700">Tindakan: {item.treatment_enc}</p>}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'rujukan-kesehatan' ? (
            referrals.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan rujukan kesehatan.</p>
            ) : (
              <div className="space-y-3">
                {referrals.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id}
                      </div>
                      <Badge variant="outline">{item.referral_date}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Tujuan: {item.destination_facility} · Pendamping: {item.accompanied_by || '-'}
                    </p>
                    {item.reason_enc && <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700">{item.reason_enc}</p>}
                  </div>
                ))}
              </div>
            )
          ) : profiles.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada profil kesehatan siswa.</p>
          ) : (
            <div className="space-y-3">
              {profiles.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">
                      {item.student ? `${item.student.nis} — ${item.student.full_name}` : item.student_id}
                    </div>
                    <Badge variant="info">Gol. Darah: {item.blood_type || '-'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">Kontak Darurat: {item.emergency_contact || '-'}</p>
                  {item.allergies_enc && <p className="mt-2 text-sm text-slate-700">Alergi: {item.allergies_enc}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
