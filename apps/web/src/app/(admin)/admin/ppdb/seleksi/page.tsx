'use client';

import { useEffect, useState } from 'react';

interface ApplicantItem {
  id: string;
  registration_no: string;
  full_name: string;
  nis?: string | null;
  origin_school?: string | null;
  program_choice?: string | null;
  whatsapp_number?: string | null;
  status: string;
  selection_status?: string | null;
  exam_schedule_at?: string | null;
  exam_location?: string | null;
  interview_schedule_at?: string | null;
  interview_location?: string | null;
  user_id?: string | null;
}

interface IssuedAccountInfo {
  applicant_id: string;
  email: string;
  password: string;
  whatsapp_url: string;
}

export default function AdminPpdbSelectionPage() {
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [issuedInfo, setIssuedInfo] = useState<IssuedAccountInfo | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editing, setEditing] = useState<ApplicantItem | null>(null);
  const [examAt, setExamAt] = useState('');
  const [examLoc, setExamLoc] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewLoc, setInterviewLoc] = useState('');
  const [selectionStatus, setSelectionStatus] = useState('scheduled');
  const [selectionNotes, setSelectionNotes] = useState('');

  async function fetchApplicants() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ppdb/applications', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat daftar pendaftar.');
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : json.data?.data ?? [];
      setApplicants(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchApplicants();
  }, []);

  async function handleIssueAccount(applicantId: string) {
    setBusyId(applicantId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${applicantId}/issue-account`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? 'Gagal membuat akun.');
      setIssuedInfo(json.data);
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
    setSelectionNotes('');
  }

  async function handleSaveSelection() {
    if (!editing) return;
    setBusyId(editing.id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/ppdb/applications/${editing.id}/selection-stage`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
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
      await fetchApplicants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data seleksi.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin PPDB — Verifikasi & Seleksi</h1>
          <p className="text-sm text-slate-600">
            Verifikasi pembayaran awal, buat akun calon siswa (kirim WA), serta atur jadwal & hasil seleksi.
          </p>
        </div>
        <button
          onClick={fetchApplicants}
          className="rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Muat Ulang
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {issuedInfo && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Akun Calon Siswa Berhasil Dibuat!</p>
          <p className="mt-1">
            Email/Username: <span className="font-mono font-bold">{issuedInfo.email}</span> • Password:{' '}
            <span className="font-mono font-bold">{issuedInfo.password}</span>
          </p>
          <div className="mt-3 flex gap-3">
            <a
              href={issuedInfo.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Kirim Kredensial via WhatsApp
            </a>
            <button
              onClick={() => setIssuedInfo(null)}
              className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-medium text-emerald-800"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">No. Daftar</th>
              <th className="px-4 py-3">Nama & Asal Sekolah</th>
              <th className="px-4 py-3">Program & WA</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Memuat data pendaftar...
                </td>
              </tr>
            ) : applicants.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Belum ada data pendaftar.
                </td>
              </tr>
            ) : (
              applicants.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{item.registration_no}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{item.full_name}</div>
                    <div className="text-xs text-slate-500">
                      NIS: {item.nis ?? '-'} • {item.origin_school ?? '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div>{item.program_choice ?? '-'}</div>
                    <div className="text-slate-500">{item.whatsapp_number ?? '-'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-800">
                      {item.selection_status ?? item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {!item.user_id && (
                        <button
                          onClick={() => handleIssueAccount(item.id)}
                          disabled={busyId === item.id}
                          className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          Buat Akun & Kirim WA
                        </button>
                      )}
                      <button
                        onClick={() => openSelectionModal(item)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Jadwal & Seleksi
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Jadwal & Hasil Seleksi — {editing.full_name}
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <label className="block font-medium text-slate-700">Tanggal & Jam Ujian</label>
                <input
                  type="datetime-local"
                  value={examAt}
                  onChange={(e) => setExamAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Lokasi / Link Ujian</label>
                <input
                  type="text"
                  value={examLoc}
                  onChange={(e) => setExamLoc(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  placeholder="Contoh: Ruang Lab Komputer 1"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Tanggal & Jam Wawancara</label>
                <input
                  type="datetime-local"
                  value={interviewAt}
                  onChange={(e) => setInterviewAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Lokasi / Link Wawancara</label>
                <input
                  type="text"
                  value={interviewLoc}
                  onChange={(e) => setInterviewLoc(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  placeholder="Contoh: Ruang BK / Zoom"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Status Seleksi</label>
                <select
                  value={selectionStatus}
                  onChange={(e) => setSelectionStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                >
                  <option value="pending">Menunggu Jadwal</option>
                  <option value="scheduled">Terjadwal</option>
                  <option value="passed">Lulus Seleksi</option>
                  <option value="failed">Tidak Lulus</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700">Catatan Panitia (Opsional)</label>
                <textarea
                  rows={2}
                  value={selectionNotes}
                  onChange={(e) => setSelectionNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                onClick={handleSaveSelection}
                disabled={busyId === editing.id}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
