'use client';

import React, { useEffect, useState } from 'react';
import {
  bkApi,
  BkCaseItem,
  BkFollowUpItem,
  BkParentContactItem,
  BkSessionItem,
  BkStudentLookup,
} from '@/features/bk/bk-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Lock, Plus, ShieldAlert } from 'lucide-react';

type SubmoduleMeta = {
  title: string;
  description: string;
};

const SUBMODULE_META: Record<string, SubmoduleMeta> = {
  'penanganan-kasus': {
    title: 'Penanganan Kasus BK',
    description: 'Daftar kasus konseling siswa yang bersifat sangat rahasia dan diaudit setiap kali diakses.',
  },
  'konseling-individu-kelompok': {
    title: 'Konseling Individu & Kelompok',
    description: 'Pencatatan sesi konseling individu maupun kelompok dengan catatan terenkripsi.',
  },
  'evaluasi-tindak-lanjut': {
    title: 'Evaluasi & Tindak Lanjut',
    description: 'Pemantauan perkembangan siswa dan rekomendasi tindak lanjut layanan BK.',
  },
  'komunikasi-orang-tua': {
    title: 'Komunikasi Orang Tua / Wali',
    description: 'Dokumentasi koordinasi, panggilan orang tua, dan home visit secara rahasia.',
  },
};

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeAxios.response?.data?.message || maybeAxios.message || 'Gagal memuat data Bimbingan Konseling.';
  }
  return 'Gagal memuat data Bimbingan Konseling.';
}

export function BkSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const meta = SUBMODULE_META[submoduleSlug] ?? SUBMODULE_META['penanganan-kasus'];
  const isWritable = submoduleSlug !== 'penanganan-kasus';

  const [students, setStudents] = useState<BkStudentLookup[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);
  const [sessions, setSessions] = useState<BkSessionItem[]>([]);
  const [followUps, setFollowUps] = useState<BkFollowUpItem[]>([]);
  const [parentContacts, setParentContacts] = useState<BkParentContactItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [studentId, setStudentId] = useState('');
  const [primaryText, setPrimaryText] = useState('');
  const [secondaryText, setSecondaryText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().slice(0, 10));
  const [variantValue, setVariantValue] = useState('individu');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const studentList = await bkApi.listStudentsLookup();
      setStudents(studentList);

      if (submoduleSlug === 'konseling-individu-kelompok') {
        setSessions(await bkApi.listSessions());
      } else if (submoduleSlug === 'evaluasi-tindak-lanjut') {
        setFollowUps(await bkApi.listFollowUps());
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        setParentContacts(await bkApi.listParentContacts());
      } else {
        setCases(await bkApi.listCases());
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setShowForm(false);
    setPrimaryText('');
    setSecondaryText('');
    setExtraText('');
    setVariantValue(submoduleSlug === 'komunikasi-orang-tua' ? 'tatap_muka' : 'individu');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryText.trim()) return;
    setSaving(true);
    setError(null);

    try {
      if (submoduleSlug === 'konseling-individu-kelompok') {
        await bkApi.createSession({
          student_id: studentId || null,
          session_type: variantValue === 'kelompok' ? 'kelompok' : 'individu',
          topic: primaryText.trim(),
          session_notes: secondaryText.trim() || undefined,
          session_date: dateValue,
          counselor_name: extraText.trim() || undefined,
        });
      } else if (submoduleSlug === 'evaluasi-tindak-lanjut') {
        await bkApi.createFollowUp({
          student_id: studentId || null,
          evaluation_topic: primaryText.trim(),
          progress_summary: secondaryText.trim() || undefined,
          recommendation: extraText.trim() || undefined,
          follow_up_date: dateValue,
        });
      } else if (submoduleSlug === 'komunikasi-orang-tua') {
        const channel = (['tatap_muka', 'telepon', 'whatsapp', 'home_visit'].includes(variantValue)
          ? variantValue
          : 'tatap_muka') as 'tatap_muka' | 'telepon' | 'whatsapp' | 'home_visit';

        await bkApi.createParentContact({
          student_id: studentId || null,
          parent_name: primaryText.trim(),
          contact_channel: channel,
          meeting_date: dateValue,
          summary: secondaryText.trim() || undefined,
        });
      }

      setPrimaryText('');
      setSecondaryText('');
      setExtraText('');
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
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
              <Lock className="mr-1 h-3 w-3" /> Rahasia & Terenkripsi
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        {isWritable && (
          <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
            <Plus className="h-4 w-4" />
            {showForm ? 'Tutup Form' : 'Tambah Catatan BK'}
          </Button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && isWritable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input Data {meta.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Siswa Terkait (Opsional)</label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">-- Umum / Kelompok --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nis} — {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal</label>
                <Input type="date" value={dateValue} onChange={(e) => setDateValue(e.target.value)} required />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {submoduleSlug === 'komunikasi-orang-tua'
                    ? 'Nama Orang Tua / Wali'
                    : submoduleSlug === 'evaluasi-tindak-lanjut'
                      ? 'Topik Evaluasi'
                      : 'Topik Konseling'}
                </label>
                <Input
                  value={primaryText}
                  onChange={(e) => setPrimaryText(e.target.value)}
                  placeholder="Masukkan judul/topik utama..."
                  required
                />
              </div>

              {submoduleSlug !== 'evaluasi-tindak-lanjut' ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {submoduleSlug === 'komunikasi-orang-tua' ? 'Kanal Komunikasi' : 'Jenis Sesi'}
                  </label>
                  <select
                    value={variantValue}
                    onChange={(e) => setVariantValue(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    {submoduleSlug === 'komunikasi-orang-tua' ? (
                      <>
                        <option value="tatap_muka">Tatap Muka</option>
                        <option value="telepon">Telepon</option>
                        <option value="whatsapp">WhatsApp Resmi</option>
                        <option value="home_visit">Home Visit</option>
                      </>
                    ) : (
                      <>
                        <option value="individu">Individu</option>
                        <option value="kelompok">Kelompok</option>
                      </>
                    )}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Rekomendasi Tindak Lanjut</label>
                  <Input
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    placeholder="Contoh: Koordinasi dengan wali kelas"
                  />
                </div>
              )}

              {submoduleSlug === 'konseling-individu-kelompok' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Nama Konselor / Guru BK</label>
                  <Input
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    placeholder="Otomatis mengikuti akun login jika dikosongkan"
                  />
                </div>
              )}

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Catatan Rahasia (Terenkripsi di Database)
                </label>
                <textarea
                  value={secondaryText}
                  onChange={(e) => setSecondaryText(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-slate-200 p-3 text-sm"
                  placeholder="Catatan asesmen, perkembangan, atau ringkasan pertemuan..."
                />
              </div>

              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Terenkripsi'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rekap Data {meta.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data terenkripsi...</p>
          ) : submoduleSlug === 'konseling-individu-kelompok' ? (
            sessions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan sesi konseling.</p>
            ) : (
              <div className="space-y-3">
                {sessions.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.topic}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.session_type}</Badge>
                        <Badge variant="outline">{item.session_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : 'Kelompok / Umum'} ·
                      Konselor: {item.counselor_name || '-'}
                    </p>
                    {item.session_notes_enc && (
                      <p className="mt-2 rounded bg-slate-50 p-2.5 text-sm text-slate-700">{item.session_notes_enc}</p>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'evaluasi-tindak-lanjut' ? (
            followUps.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan evaluasi & tindak lanjut.</p>
            ) : (
              <div className="space-y-3">
                {followUps.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.evaluation_topic}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.status}</Badge>
                        <Badge variant="outline">{item.follow_up_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : 'Umum'} · Rekomendasi:{' '}
                      {item.recommendation || '-'}
                    </p>
                    {item.progress_summary_enc && (
                      <p className="mt-2 rounded bg-slate-50 p-2.5 text-sm text-slate-700">{item.progress_summary_enc}</p>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : submoduleSlug === 'komunikasi-orang-tua' ? (
            parentContacts.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan komunikasi orang tua.</p>
            ) : (
              <div className="space-y-3">
                {parentContacts.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">{item.parent_name}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info">{item.contact_channel}</Badge>
                        <Badge variant="outline">{item.meeting_date}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Siswa: {item.student ? `${item.student.nis} — ${item.student.full_name}` : '-'}
                    </p>
                    {item.summary_enc && (
                      <p className="mt-2 rounded bg-slate-50 p-2.5 text-sm text-slate-700">{item.summary_enc}</p>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : cases.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada kasus konseling aktif.</p>
          ) : (
            <div className="space-y-3">
              {cases.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">
                      {item.student ? `${item.student.nis} — ${item.student.full_name}` : 'Siswa Tidak Tertaut'}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{item.category}</Badge>
                      <Badge variant="outline">{item.status}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">Konselor: {item.counselor?.name || '-'}</p>
                  {item.summary_enc && (
                    <p className="mt-2 rounded bg-slate-50 p-2.5 text-sm text-slate-700">{item.summary_enc}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
