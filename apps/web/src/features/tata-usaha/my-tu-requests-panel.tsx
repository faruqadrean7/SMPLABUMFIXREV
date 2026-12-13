'use client';

import React, { useEffect, useState } from 'react';
import { tuApi, TuServiceRequest } from '@/features/tata-usaha/tu-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Plus, RefreshCw } from 'lucide-react';

export function MyTuServiceRequestsPanel() {
  const [items, setItems] = useState<TuServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [serviceType, setServiceType] = useState<'surat_keterangan' | 'legalisir' | 'pengajuan_lain'>('surat_keterangan');
  const [purpose, setPurpose] = useState('');
  const [copiesCount, setCopiesCount] = useState(1);
  const [notes, setNotes] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setItems(await tuApi.listMyServiceRequests());
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setError(axiosErr?.response?.data?.message || axiosErr?.message || 'Gagal memuat riwayat pengajuan surat TU.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await tuApi.createMyServiceRequest({
        service_type: serviceType,
        purpose: purpose.trim(),
        copies_count: serviceType === 'legalisir' ? copiesCount : 1,
        notes: notes.trim() || undefined,
      });
      setPurpose('');
      setNotes('');
      setCopiesCount(1);
      setSuccessMsg('Pengajuan surat/layanan berhasil dikirim ke Tata Usaha.');
      await load();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setError(axiosErr?.response?.data?.message || axiosErr?.message || 'Gagal mengirim pengajuan ke Tata Usaha.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadPdf(item: TuServiceRequest) {
    setDownloadingId(item.id);
    setError(null);
    try {
      const blob = await tuApi.downloadServiceRequestPdf(item.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dokumen-${item.request_no}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setError(axiosErr?.response?.data?.message || axiosErr?.message || 'Gagal mengunduh PDF dokumen.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{successMsg}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-blue" />
            Ajukan Layanan Surat Keterangan / Legalisir Tata Usaha
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium mb-1">Jenis Layanan</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as 'surat_keterangan' | 'legalisir' | 'pengajuan_lain')}
                className="w-full rounded-md border px-3 py-2 text-xs bg-white"
              >
                <option value="surat_keterangan">Surat Keterangan Aktif / Tugas</option>
                <option value="legalisir">Legalisir Dokumen Resmi</option>
                <option value="pengajuan_lain">Permohonan Administrasi Lainnya</option>
              </select>
            </div>

            {serviceType === 'legalisir' && (
              <div>
                <label className="block text-xs font-medium mb-1">Jumlah Lembar Salinan</label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={copiesCount}
                  onChange={(e) => setCopiesCount(Math.max(1, Number(e.target.value) || 1))}
                  className="text-xs"
                />
              </div>
            )}

            <div className={serviceType === 'legalisir' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-medium mb-1">Keperluan</label>
              <Input
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Misal: Keterangan aktif bekerja / beasiswa"
                className="text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Catatan Tambahan (Opsional)</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan detail untuk petugas Tata Usaha"
                className="text-xs"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand-blue" />
            Riwayat Pengajuan Layanan TU Saya
          </CardTitle>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">Memuat riwayat pengajuan...</p>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada pengajuan layanan Tata Usaha.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">No. Ajuan</th>
                    <th className="px-3 py-2">Keperluan</th>
                    <th className="px-3 py-2">No. Surat Terbit</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-mono">{item.request_no}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{item.purpose}</div>
                        {item.notes && <div className="text-[11px] text-slate-500">{item.notes}</div>}
                      </td>
                      <td className="px-3 py-2 font-mono">{item.issued_letter_number || '-'}</td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="capitalize">
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        {item.status === 'selesai' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={downloadingId === item.id}
                            onClick={() => handleDownloadPdf(item)}
                            className="h-7 text-[11px] gap-1"
                          >
                            <Download className="h-3 w-3" />
                            Unduh PDF
                          </Button>
                        ) : (
                          <span className="text-slate-400">Menunggu selesai</span>
                        )}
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
