'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

interface ApplicantItem {
  id: string;
  registration_no: string;
  full_name: string;
  nis?: string | null;
  origin_school?: string | null;
  program_choice?: string | null;
  whatsapp_number?: string | null;
  status: string;
  payment_status?: string | null;
  payment_proof_file_id?: string | null;
  selection_status?: string | null;
  exam_schedule_at?: string | null;
  exam_location?: string | null;
  interview_schedule_at?: string | null;
  interview_location?: string | null;
  selection_notes?: string | null;
  user_id?: string | null;
  student_id?: string | null;
}

interface IssuedAccountInfo {
  applicant_id: string;
  username?: string;
  email: string;
  password: string;
  whatsapp_number?: string;
  whatsapp_url: string | null;
  wa_status?: string;
}

interface EnrolledCredentialsInfo {
  nis?: string;
  student?: {
    username: string;
    email: string;
    password: string;
    whatsapp_url?: string | null;
    wa_status?: string;
  };
  guardian?: {
    full_name: string;
    username: string;
    email: string;
    password: string;
    whatsapp_url?: string | null;
    wa_status?: string;
  } | null;
}

type StageFilter = 'all' | 'stage1' | 'stage2' | 'stage3' | 'stage4';

const PROGRAM_LABELS: Record<string, string> = {
  reguler: 'Reguler',
  tahfidz: 'Tahfidz',
  icp: 'ICP',
  inklusi: 'Inklusi',
};

export default function AdminPpdbFourStagePage() {
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [issuedInfo, setIssuedInfo] = useState<IssuedAccountInfo | null>(null);
  const [enrolledInfo, setEnrolledInfo] = useState<EnrolledCredentialsInfo | null>(null);

  // Modal Tahap 2: Jadwal & Hasil Seleksi
  const [editing, setEditing] = useState<ApplicantItem | null>(null);
  const [examAt, setExamAt] = useState('');
  const [examLoc, setExamLoc] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewLoc, setInterviewLoc] = useState('');
  const [selectionStatus, setSelectionStatus] = useState('scheduled');
  const [selectionNotes, setSelectionNotes] = useState('');

  // Modal Tahap 3: Verifikasi Daftar Ulang
  const [verifyingReReg, setVerifyingReReg] = useState<ApplicantItem | null>(null);
  const [reRegDecision, setReRegDecision] = useState<'approve' | 'revision'>('approve');
  const [reRegNotes, setReRegNotes] = useState('');

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ppdb/applications?limit=100', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat daftar pendaftar PPDB.');
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : json.data?.data ?? [];
      setApplicants(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const filtered = useMemo(() => {
    return applicants.filter((item) => {
      if (stageFilter === 'stage1') return item.status === 'submitted' || !item.user_id;
      if (stageFilter === 'stage2') return item.status === 'verified';
      if (stageFilter === 'stage3') {
        return ['selected', 're_registration_submitted', 'revision'].includes(item.status);
      }
      if (stageFilter === 'stage4') {
        return ['accepted_final', 'enrolled'].includes(item.status);
      }
      return true;
    });
  }, [applicants, stageFilter]);

  async function handleIssueAccount(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${applicantId}/issue-account`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memverifikasi & menerbitkan akun.');
      setIssuedInfo(json.data);
      setFeedback(json.message ?? 'Akun calon siswa diterbitkan.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun.');
    } finally {
      setBusyId(null);
    }
  }

  function openSelectionModal(item: ApplicantItem) {
    setEditing(item);
    setExamAt(item.exam_schedule_at ? item.exam_schedule_at.slice(0, 16) : '');
    setExamLoc(item.exam_location ?? '');
    setInterviewAt(item.interview_schedule_at ? item.interview_schedule_at.slice(0, 16) : '');
    setInterviewLoc(item.interview_location ?? '');
    setSelectionStatus(item.selection_status ?? 'scheduled');
    setSelectionNotes(item.selection_notes ?? '');
  }

  async function handleSaveSelection() {
    if (!editing) return;
    setBusyId(editing.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${editing.id}/selection-stage`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          exam_schedule_at: examAt || null,
          exam_location: examLoc || null,
          interview_schedule_at: interviewAt || null,
          interview_location: interviewLoc || null,
          selection_status: selectionStatus,
          selection_notes: selectionNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal menyimpan jadwal & hasil seleksi.');
      setEditing(null);
      setFeedback('Jadwal dan status seleksi berhasil diperbarui.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal & hasil seleksi.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyReRegistration() {
    if (!verifyingReReg) return;
    setBusyId(verifyingReReg.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${verifyingReReg.id}/re-registration/verify`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          decision: reRegDecision,
          notes: reRegNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal memverifikasi daftar ulang.');
      setVerifyingReReg(null);
      setFeedback(json.message ?? 'Verifikasi daftar ulang berhasil.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi daftar ulang.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleActivateAndEnroll(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${applicantId}/enroll`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal mengaktifkan akun & mengintegrasikan data siswa.');
      setEnrolledInfo({
        nis: json.data?.student?.nis,
        student: json.data?.credentials?.student,
        guardian: json.data?.credentials?.guardian,
      });
      setFeedback(json.message ?? 'Siswa resmi diterima & akun diaktifkan.');
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal aktivasi akun.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manajemen PPDB 4 Tahap — SMP LAB Malang</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pipeline lengkap: (1) Verifikasi Bayar Formulir &amp; Akun WA → (2) Ujian &amp; Wawancara → (3) Verifikasi Daftar Ulang &amp; Data Lengkap → (4) Aktivasi Akun Resmi Siswa &amp; Orang Tua.
        </p>
      </div>

      {/* Filter 4 Tahap */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `Semua (${applicants.length})` },
          { id: 'stage1', label: 'Tahap 1: Pendaftaran Awal' },
          { id: 'stage2', label: 'Tahap 2: Ujian & Wawancara' },
          { id: 'stage3', label: 'Tahap 3: Daftar Ulang' },
          { id: 'stage4', label: 'Tahap 4: Aktivasi & Integrasi' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStageFilter(tab.id as StageFilter)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              stageFilter === tab.id ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</div>
      )}

      {/* Banner Kredensial Tahap 1 */}
      {issuedInfo && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-2">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-bold text-emerald-900">Akun Calon Siswa Siap Dikirim via WhatsApp</h2>
            <button onClick={() => setIssuedInfo(null)} className="text-xs text-emerald-800 underline">Tutup</button>
          </div>
          <p className="text-sm text-emerald-800">
            Email/Login: <span className="font-mono font-bold">{issuedInfo.email}</span> • Password:{' '}
            <span className="font-mono font-bold">{issuedInfo.password}</span> • Status Gateway:{' '}
            <span className="font-semibold">{issuedInfo.wa_status ?? 'manual'}</span>
          </p>
          {issuedInfo.whatsapp_url && (
            <a
              href={issuedInfo.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Kirim / Buka WhatsApp Calon Siswa
            </a>
          )}
        </div>
      )}

      {/* Banner Kredensial Tahap 4 (Siswa + 1 Akun Portal Ortu Utama) */}
      {enrolledInfo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 space-y-3">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-bold text-blue-900">
              Aktivasi Selesai! Siswa Resmi Terdaftar (NIS: {enrolledInfo.nis ?? '-'})
            </h2>
            <button onClick={() => setEnrolledInfo(null)} className="text-xs text-blue-800 underline">Tutup</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {enrolledInfo.student && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Resmi Siswa</p>
                <p>Email: <span className="font-mono font-semibold">{enrolledInfo.student.email}</span></p>
                <p>Password: <span className="font-mono font-semibold">{enrolledInfo.student.password}</span></p>
                {enrolledInfo.student.whatsapp_url && (
                  <a href={enrolledInfo.student.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
                    Kirim WA Akun Siswa
                  </a>
                )}
              </div>
            )}
            {enrolledInfo.guardian && (
              <div className="rounded-lg border bg-white p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">Akun Portal Orang Tua Utama ({enrolledInfo.guardian.full_name})</p>
                <p>Email: <span className="font-mono font-semibold">{enrolledInfo.guardian.email}</span></p>
                <p>Password: <span className="font-mono font-semibold">{enrolledInfo.guardian.password}</span></p>
                {enrolledInfo.guardian.whatsapp_url && (
                  <a href={enrolledInfo.guardian.whatsapp_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">
                    Kirim WA Akun Orang Tua
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tabel Pendaftar */}
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Calon Siswa</th>
              <th className="px-4 py-3">Program &amp; Asal</th>
              <th className="px-4 py-3">WhatsApp</th>
              <th className="px-4 py-3">Status Tahap</th>
              <th className="px-4 py-3">Bukti Bayar</th>
              <th className="px-4 py-3">Aksi Admin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Memuat data pendaftar...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Belum ada pendaftar pada tahap ini.</td></tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{item.full_name}</div>
                    <div className="font-mono text-xs text-slate-500">{item.registration_no} • NIS: {item.nis ?? '-'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{PROGRAM_LABELS[item.program_choice ?? ''] ?? item.program_choice ?? '-'}</div>
                    <div className="text-xs text-slate-500">{item.origin_school ?? '-'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{item.whatsapp_number ?? '-'}</td>
                  <td className="px-4 py-3 text-xs">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                      {item.status}
                    </span>
                    {item.selection_status && (
                      <div className="mt-1 text-[11px] text-slate-500">Seleksi: {item.selection_status}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs space-y-1">
                    {item.payment_proof_file_id && (
                      <div>
                        <a
                          href={`/api/v1/ppdb/applications/${item.id}/payment-proof/initial`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Bukti Formulir
                        </a>
                      </div>
                    )}
                    {['re_registration_submitted', 'accepted_final', 'enrolled'].includes(item.status) && (
                      <div>
                        <a
                          href={`/api/v1/ppdb/applications/${item.id}/payment-proof/re-registration`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-600 hover:underline"
                        >
                          Bukti Daftar Ulang
                        </a>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {!item.user_id && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleIssueAccount(item.id)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          1. Verifikasi &amp; Buat Akun WA
                        </button>
                      )}
                      {item.user_id && ['verified', 'selected'].includes(item.status) && (
                        <button
                          type="button"
                          onClick={() => openSelectionModal(item)}
                          className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          2. Jadwal &amp; Seleksi
                        </button>
                      )}
                      {['re_registration_submitted', 'selected', 'revision'].includes(item.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyingReReg(item);
                            setReRegDecision('approve');
                            setReRegNotes('');
                          }}
                          className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          3. Verifikasi Daftar Ulang
                        </button>
                      )}
                      {item.status === 'accepted_final' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleActivateAndEnroll(item.id)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          4. Aktifkan Akun &amp; Integrasi DB
                        </button>
                      )}
                      {item.status === 'enrolled' && (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                          Resmi Siswa Aktif
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Tahap 2: Jadwal Ujian & Wawancara */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Tahap 2: Jadwal &amp; Hasil Seleksi — {editing.full_name}</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Jadwal Ujian</label>
                <input type="datetime-local" value={examAt} onChange={(e) => setExamAt(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Lokasi Ujian</label>
                <input value={examLoc} onChange={(e) => setExamLoc(e.target.value)} placeholder="Ruang Lab 1" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Jadwal Wawancara</label>
                <input type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Lokasi Wawancara</label>
                <input value={interviewLoc} onChange={(e) => setInterviewLoc(e.target.value)} placeholder="Ruang BK / Kepsek" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Status Seleksi</label>
              <select value={selectionStatus} onChange={(e) => setSelectionStatus(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                <option value="pending">Menunggu Jadwal</option>
                <option value="scheduled">Terjadwal Ujian &amp; Wawancara</option>
                <option value="passed">Lulus Seleksi (Buka Tahap Daftar Ulang)</option>
                <option value="failed">Tidak Lulus Seleksi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Catatan Panitia</label>
              <textarea rows={2} value={selectionNotes} onChange={(e) => setSelectionNotes(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
              <button disabled={busyId === editing.id} onClick={handleSaveSelection} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">Simpan Seleksi</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tahap 3: Verifikasi Daftar Ulang */}
      {verifyingReReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Tahap 3: Verifikasi Daftar Ulang — {verifyingReReg.full_name}</h3>
            <p className="text-xs text-slate-600">
              Pastikan seluruh data diri siswa, data orang tua lengkap, dokumen persyaratan, dan bukti bayar daftar ulang sudah sesuai.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700">Keputusan Admin</label>
              <select value={reRegDecision} onChange={(e) => setReRegDecision(e.target.value as 'approve' | 'revision')} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                <option value="approve">Setujui → Diterima Resmi (Siap Aktivasi Akun)</option>
                <option value="revision">Kembalikan untuk Revisi Data / Berkas</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Catatan Verifikasi</label>
              <textarea rows={3} value={reRegNotes} onChange={(e) => setReRegNotes(e.target.value)} placeholder="Contoh: Berkas lengkap & pembayaran daftar ulang valid." className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setVerifyingReReg(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
              <button disabled={busyId === verifyingReReg.id} onClick={handleVerifyReRegistration} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">Simpan Keputusan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
