'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Download, FolderOpen, Lock, QrCode, Receipt, X } from 'lucide-react';
import {
  StudentDocumentItem,
  useStudentDocuments,
} from '@/features/student-portal/student-portal-api';
import { academicApi } from '@/features/academic/academic-api';
import { apiClient } from '@/lib/api/api-client';
import { StudentLoading, StudentError, StudentEmpty } from '@/features/portal/mascot/student-states';
import { toast } from '@/components/ui/toast';

export default function StudentDokumenPage() {
  const { data, isLoading, isError, refetch } = useStudentDocuments();
  const [showCardModal, setShowCardModal] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<StudentDocumentItem | null>(null);

  if (isLoading) return <StudentLoading label="Memuat dokumen resmi siswa..." />;
  if (isError || !data) {
    return (
      <StudentError
        message="Gagal memuat daftar dokumen. Coba lagi ya."
        onRetry={() => refetch()}
      />
    );
  }

  const card = data.digitalCard;

  const handleDownload = async (doc: StudentDocumentItem) => {
    if (doc.fileId) {
      try {
        const res = await academicApi.getFileUrl(doc.fileId);
        if (res?.url) {
          window.open(res.url, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch {
        toast.error('Gagal menyiapkan tautan unduhan dokumen.', 'Error');
        return;
      }
    }
    if (doc.downloadUrl) {
      if (doc.downloadUrl.startsWith('http://') || doc.downloadUrl.startsWith('https://')) {
        window.open(doc.downloadUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      try {
        const apiPath = doc.downloadUrl.replace(/^\/api\/v1/, '');
        const res = await apiClient.get(apiPath, { responseType: 'blob' });
        const blobUrl = window.URL.createObjectURL(res.data);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${doc.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(blobUrl);
        return;
      } catch {
        toast.error('Gagal mengunduh dokumen resmi dari server.', 'Error');
        return;
      }
    }
    toast.info(`Membuka pratinjau ${doc.name}.`, 'Dokumen');
    setPreviewDoc(doc);
  };

  return (
    <div className="space-y-4 text-slate-900 portal-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <FolderOpen className="w-6 h-6 text-indigo-600" />
            <span>Dokumen Saya &amp; Status Administrasi</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Akses dokumen akademik terotorisasi dengan pembatasan ketat dokumen sensitif keluarga/keuangan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCardModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer self-start"
        >
          <CreditCard className="w-4 h-4" />
          <span>Kartu Pelajar Digital</span>
        </button>
      </div>

      {data.documents.length === 0 ? (
        <StudentEmpty
          title="Belum ada dokumen terbit"
          hint="Dokumen kartu pelajar, rapor resmi, dan surat keterangan sekolah akan tampil di sini."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {data.documents.map((doc) => (
            <div
              key={doc.id}
              className={`portal-card p-4 flex items-center justify-between gap-3 ${doc.restricted ? 'opacity-75 bg-slate-50' : ''}`}
            >
              <div className="min-w-0">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${doc.restricted ? 'siswa-pill-late' : 'siswa-pill-graded'}`}>
                  {doc.type}
                </span>
                <h2 className="text-sm font-extrabold text-slate-900 mt-1.5 truncate">{doc.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {doc.issued} &middot; Status: <strong>{doc.status}</strong>
                </p>
              </div>

              {doc.restricted ? (
                <button
                  type="button"
                  disabled
                  title="Dokumen sensitif keluarga hanya diakses melalui Portal Orang Tua"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 text-xs font-bold cursor-not-allowed shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Terbatas</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownload(doc)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Lihat / Unduh</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="portal-card p-5 space-y-3">
        <h2 className="text-base font-extrabold flex items-center gap-2">
          <Receipt className="w-4 h-4 text-indigo-600" />
          <span>Status Administrasi &amp; Keuangan</span>
        </h2>
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            Informasi tagihan SPP dan pembayaran resmi terkelola melalui modul Keuangan SISTLABUM (akses penuh pembayaran juga tersedia di Portal Orang Tua).
          </span>
          <Link
            href="/portal/siswa/tagihan"
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0"
          >
            Buka Tagihan &amp; Riwayat
          </Link>
        </div>
      </div>

      {/* Modal Kartu Pelajar Digital */}
      {showCardModal && card && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-base">Kartu Pelajar Digital &mdash; {card.schoolName}</h3>
              <button type="button" onClick={() => setShowCardModal(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-700 text-white p-5 flex items-center justify-between gap-4 shadow-lg">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">{card.schoolName}</p>
                <p className="text-lg font-extrabold">{card.name}</p>
                <p className="text-xs">NIS: {card.nis} &middot; NISN: {card.nisn || '-'}</p>
                <p className="text-xs">Kelas: {card.className} &middot; TA {card.academicYear}</p>
              </div>
              <div className="bg-white text-slate-900 p-3 rounded-xl text-center shrink-0">
                <QrCode className="w-12 h-12 mx-auto text-indigo-700" />
                <p className="text-[9px] font-extrabold mt-1 font-mono">{card.qrCodeToken}</p>
              </div>
            </div>

            <div className="text-right">
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                Cetak / Simpan Kartu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Dokumen */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-2xl">
            <h3 className="font-extrabold text-base">{previewDoc.name}</h3>
            <p className="text-xs text-slate-600">
              Dokumen terbit pada {previewDoc.issued} dengan status <strong>{previewDoc.status}</strong>.
            </p>
            <div className="text-right">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
