'use client';

import React, { useEffect, useState } from 'react';
import {
  tuApi,
  TuAgenda,
  TuDocument,
  TuLetter,
  TuServiceRequest,
} from '@/features/tata-usaha/tu-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Search } from 'lucide-react';

export function TuSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [letters, setLetters] = useState<TuLetter[]>([]);
  const [documents, setDocuments] = useState<TuDocument[]>([]);
  const [requests, setRequests] = useState<TuServiceRequest[]>([]);
  const [agendas, setAgendas] = useState<TuAgenda[]>([]);

  // Quick add form state
  const [showForm, setShowForm] = useState(false);
  const [direction, setDirection] = useState<'masuk' | 'keluar'>('keluar');
  const [classificationCode, setClassificationCode] = useState('TU');
  const [subject, setSubject] = useState('');
  const [party, setParty] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));

  const mode =
    submoduleSlug === 'surat-masuk-keluar' || submoduleSlug === 'disposisi-surat'
      ? 'letters'
      : submoduleSlug === 'agenda-kegiatan'
        ? 'agendas'
        : submoduleSlug === 'surat-keterangan' || submoduleSlug === 'legalisir' || submoduleSlug === 'formulir-pengajuan'
          ? 'requests'
          : 'documents';

  const docCategory =
    submoduleSlug === 'inventaris-dokumen'
      ? 'inventaris'
      : submoduleSlug === 'dokumen-sekolah'
        ? 'dokumen_sekolah'
        : 'arsip_digital';

  const requestType =
    submoduleSlug === 'legalisir'
      ? 'legalisir'
      : submoduleSlug === 'formulir-pengajuan'
        ? 'pengajuan_lain'
        : 'surat_keterangan';

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'letters') {
        setLetters(await tuApi.listLetters({ search: search || undefined }));
      } else if (mode === 'agendas') {
        setAgendas(await tuApi.listAgendas({ search: search || undefined }));
      } else if (mode === 'requests') {
        setRequests(await tuApi.listServiceRequests({ service_type: requestType, search: search || undefined }));
      } else {
        setDocuments(await tuApi.listDocuments({ category: docCategory, search: search || undefined }));
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data Tata Usaha.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submoduleSlug]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'letters') {
        await tuApi.createLetter({
          direction,
          classification_code: classificationCode,
          subject,
          sender_or_recipient: party,
          letter_date: dateVal,
        });
      } else if (mode === 'agendas') {
        await tuApi.createAgenda({
          title: subject,
          event_date: dateVal,
          location: party || undefined,
        });
      } else if (mode === 'requests') {
        await tuApi.createServiceRequest({
          service_type: requestType,
          applicant_name: party,
          purpose: subject,
        });
      } else {
        await tuApi.createDocument({
          title: subject,
          category: docCategory,
          rack_location: party || undefined,
        });
      }
      setSubject('');
      setParty('');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal menyimpan data.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">01. Tata Usaha</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 capitalize">
            {submoduleSlug.replace(/-/g, ' ')}
          </h1>
        </div>
        <Button size="sm" onClick={() => setShowForm((v) => !v)} className="gap-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Tutup Form' : 'Tambah Data'}
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Tambah Data Baru</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
              {mode === 'letters' && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">Arah Surat</label>
                    <select
                      value={direction}
                      onChange={(e) => setDirection(e.target.value as any)}
                      className="w-full rounded-md border px-3 py-2 text-xs"
                    >
                      <option value="keluar">Surat Keluar (Nomor Otomatis)</option>
                      <option value="masuk">Surat Masuk</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Kode Klasifikasi</label>
                    <Input
                      value={classificationCode}
                      onChange={(e) => setClassificationCode(e.target.value)}
                      placeholder="TU / SK / UND / KET"
                      className="text-xs"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">
                  {mode === 'letters'
                    ? 'Perihal Surat'
                    : mode === 'agendas'
                      ? 'Judul Kegiatan'
                      : mode === 'requests'
                        ? 'Keperluan / Perihal'
                        : 'Judul Dokumen'}
                </label>
                <Input required value={subject} onChange={(e) => setSubject(e.target.value)} className="text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {mode === 'letters'
                    ? 'Pengirim / Tujuan'
                    : mode === 'agendas'
                      ? 'Lokasi'
                      : mode === 'requests'
                        ? 'Nama Pemohon'
                        : 'Lokasi Rak / Ordner (Opsional)'}
                </label>
                <Input
                  required={mode === 'letters' || mode === 'requests'}
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  className="text-xs"
                />
              </div>
              {(mode === 'letters' || mode === 'agendas') && (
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
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-sm font-semibold">Daftar Data</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-60">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Cari..."
                className="pl-8 text-xs"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadData} className="text-xs">
              Cari
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat data...</p>
          ) : mode === 'letters' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Nomor Surat</th>
                    <th className="px-3 py-2">Arah</th>
                    <th className="px-3 py-2">Perihal</th>
                    <th className="px-3 py-2">Pengirim/Tujuan</th>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {letters.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-500">Belum ada surat tercatat.</td></tr>
                  ) : (
                    letters.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 font-mono font-semibold">{l.letter_number}</td>
                        <td className="px-3 py-2 uppercase">{l.direction}</td>
                        <td className="px-3 py-2">{l.subject}</td>
                        <td className="px-3 py-2">{l.sender_or_recipient}</td>
                        <td className="px-3 py-2">{l.letter_date}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{l.status}</Badge></td>
                        <td className="px-3 py-2 flex gap-1.5">
                          {l.direction === 'masuk' && l.status === 'terdaftar' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px]"
                              onClick={async () => {
                                await tuApi.disposeLetter(l.id, { disposition_to: 'Waka / Unit Terkait', status: 'disposisi' });
                                await loadData();
                              }}
                            >
                              Disposisi
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-rose-600"
                            onClick={async () => {
                              await tuApi.deleteLetter(l.id);
                              await loadData();
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : mode === 'requests' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">No. Ajuan</th>
                    <th className="px-3 py-2">Pemohon</th>
                    <th className="px-3 py-2">Keperluan</th>
                    <th className="px-3 py-2">No. Surat Terbit</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requests.length === 0 ? (
                    <tr><td colSpan={6} className="py-6 text-center text-slate-500">Belum ada pengajuan.</td></tr>
                  ) : (
                    requests.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-mono">{r.request_no}</td>
                        <td className="px-3 py-2">{r.applicant_name}</td>
                        <td className="px-3 py-2">{r.purpose}</td>
                        <td className="px-3 py-2 font-mono">{r.issued_letter_number || '-'}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{r.status}</Badge></td>
                        <td className="px-3 py-2">
                          {r.status !== 'selesai' && (
                            <Button
                              size="sm"
                              className="h-7 text-[11px]"
                              onClick={async () => {
                                await tuApi.processServiceRequest(r.id, { status: 'selesai' });
                                await loadData();
                              }}
                            >
                              Selesaikan &amp; Terbitkan Nomor
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : mode === 'agendas' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Kegiatan</th>
                    <th className="px-3 py-2">Lokasi</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {agendas.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-500">Belum ada agenda.</td></tr>
                  ) : (
                    agendas.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2">{a.event_date}</td>
                        <td className="px-3 py-2 font-medium">{a.title}</td>
                        <td className="px-3 py-2">{a.location || '-'}</td>
                        <td className="px-3 py-2"><Badge variant="outline">{a.status}</Badge></td>
                        <td className="px-3 py-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-rose-600"
                            onClick={async () => {
                              await tuApi.deleteAgenda(a.id);
                              await loadData();
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Kode</th>
                    <th className="px-3 py-2">Judul Dokumen</th>
                    <th className="px-3 py-2">Lokasi Rak</th>
                    <th className="px-3 py-2">Tahun</th>
                    <th className="px-3 py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {documents.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-500">Belum ada dokumen.</td></tr>
                  ) : (
                    documents.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2 font-mono">{d.code}</td>
                        <td className="px-3 py-2 font-medium">{d.title}</td>
                        <td className="px-3 py-2">{d.rack_location || '-'}</td>
                        <td className="px-3 py-2">{d.document_year || '-'}</td>
                        <td className="px-3 py-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-rose-600"
                            onClick={async () => {
                              await tuApi.deleteDocument(d.id);
                              await loadData();
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))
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
