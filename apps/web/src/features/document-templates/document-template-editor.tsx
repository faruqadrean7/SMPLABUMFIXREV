'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DocumentTemplate,
  DocumentTemplateDocType,
  DocumentTemplateDomain,
  DocumentTemplatePreview,
  DocumentTemplateVariableMeta,
  DocumentTemplateVersion,
  documentTemplatesApi,
} from './document-templates-api';

interface DocumentTemplateEditorProps {
  domain: DocumentTemplateDomain;
  defaultDocType: DocumentTemplateDocType;
  canApprove?: boolean;
  title?: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draf',
  pending_review: 'Menunggu Tinjauan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  active: 'Aktif',
  archived: 'Diarsipkan',
};

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) {
      return response.data.message;
    }
  }
  return fallback;
}

export function DocumentTemplateEditor({
  domain,
  defaultDocType,
  canApprove = false,
  title = 'Editor Template Dokumen',
}: DocumentTemplateEditorProps) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<DocumentTemplateVersion | null>(null);
  const [variables, setVariables] = useState<Record<string, DocumentTemplateVariableMeta>>({});
  const [bodyDraft, setBodyDraft] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [preview, setPreview] = useState<DocumentTemplatePreview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');

  const loadList = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [listRes, varRes] = await Promise.all([
        documentTemplatesApi.list({ domain, per_page: 50 }),
        documentTemplatesApi.getVariables(defaultDocType),
      ]);
      const items = listRes.data ?? [];
      setTemplates(items);
      setVariables(varRes[defaultDocType] ?? {});

      if (items.length > 0 && !selectedTemplateId) {
        const first = items[0];
        setSelectedTemplateId(first.id);
        const latest = first.versions?.[0] ?? null;
        setSelectedVersion(latest);
        setBodyDraft(latest?.body_template ?? '');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal memuat daftar template dokumen.'));
    } finally {
      setIsLoading(false);
    }
  }, [defaultDocType, domain, selectedTemplateId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const selectTemplate = async (tpl: DocumentTemplate) => {
    setSelectedTemplateId(tpl.id);
    setPreview(null);
    setError(null);
    try {
      const detail = await documentTemplatesApi.getById(tpl.id);
      const latest = detail.versions?.[0] ?? null;
      setSelectedVersion(latest);
      setBodyDraft(latest?.body_template ?? '');
      const varRes = await documentTemplatesApi.getVariables(detail.doc_type);
      setVariables(varRes[detail.doc_type] ?? {});
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal memuat detail template.'));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) {
      setError('Kode dan nama template wajib diisi.');
      return;
    }
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await documentTemplatesApi.create({
        doc_type: defaultDocType,
        code: newCode.trim(),
        name: newName.trim(),
        body_template: bodyDraft,
      });
      setNewCode('');
      setNewName('');
      setNotice('Template draf baru berhasil dibuat.');
      await loadList();
      await selectTemplate(created);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal membuat template baru.'));
    } finally {
      setIsBusy(false);
    }
  };

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(successText);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Tindakan template gagal dijalankan.'));
    } finally {
      setIsBusy(false);
    }
  };

  const insertVariable = (key: string) => {
    setBodyDraft((prev) => `${prev}{${key}}`);
  };

  const isDraft = selectedVersion?.status === 'draft';

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadList()} disabled={isLoading}>
          <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Muat Ulang
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadList()}>
            Coba Lagi
          </Button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Memuat template dokumen...
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Panel Kiri: Daftar template & pemilih variabel */}
          <div className="space-y-4 lg:col-span-3">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Daftar Template
              </h3>
              {templates.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada template pada domain ini.</p>
              ) : (
                <ul className="space-y-1">
                  {templates.map((tpl) => {
                    const active = tpl.id === selectedTemplateId;
                    const latestStatus = tpl.versions?.[0]?.status;
                    return (
                      <li key={tpl.id}>
                        <button
                          type="button"
                          onClick={() => void selectTemplate(tpl)}
                          className={`w-full rounded-md px-2.5 py-2 text-left text-sm transition ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="font-medium">{tpl.name}</div>
                          <div className={`text-xs ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                            {tpl.code}
                            {latestStatus ? ` · ${STATUS_LABELS[latestStatus] ?? latestStatus}` : ''}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <form onSubmit={handleCreate} className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <label className="block text-xs font-medium text-slate-700">
                  Kode Template Baru
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="SK-AKTIF-01"
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Nama Template
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Surat Keterangan Aktif"
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
                <Button type="submit" size="sm" className="w-full" disabled={isBusy}>
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Buat Draf Baru
                </Button>
              </form>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pemilih Variabel Aman
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(variables).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={!isDraft && selectedVersion !== null}
                    onClick={() => insertVariable(key)}
                    title={`Sumber: ${meta.source} · Contoh: ${meta.example}`}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-mono text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {`{${key}}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Panel Tengah: Editor & pratinjau */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-800">
                  {selectedVersion
                    ? `Versi ${selectedVersion.version_number} · ${STATUS_LABELS[selectedVersion.status] ?? selectedVersion.status}`
                    : 'Isi Template Awal'}
                </span>
                {!isDraft && selectedVersion && (
                  <span className="text-xs text-amber-700">
                    Terkunci — klon untuk membuat revisi baru
                  </span>
                )}
              </div>
              <textarea
                aria-label="Isi template dokumen"
                value={bodyDraft}
                onChange={(e) => setBodyDraft(e.target.value)}
                readOnly={selectedVersion !== null && !isDraft}
                rows={10}
                placeholder="Tulis teks template menggunakan pemilih variabel di sebelah kiri..."
                className="w-full rounded-md border border-slate-300 p-3 font-mono text-sm text-slate-900 read-only:bg-slate-50"
              />
            </div>

            {preview && (
              <div className="rounded-lg border border-dashed border-amber-400 bg-amber-50/40 p-4">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-amber-800">
                  <span>{preview.watermark}</span>
                  <span>Tanpa nomor resmi</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-900">
                  {preview.rendered_text}
                </pre>
              </div>
            )}
          </div>

          {/* Panel Kanan: Aksi siklus hidup */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Aksi Versi
            </h3>
            {!selectedVersion ? (
              <p className="text-xs text-slate-500">Pilih atau buat template untuk mengelola versi.</p>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={!isDraft || isBusy}
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await documentTemplatesApi.updateDraft(selectedVersion.id, {
                        body_template: bodyDraft,
                      });
                      setSelectedVersion(updated);
                    }, 'Draf template berhasil disimpan.')
                  }
                >
                  Simpan Draf
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() =>
                    void runAction(async () => {
                      const result = await documentTemplatesApi.validateVersion(selectedVersion.id);
                      if (!result.is_valid) {
                        throw new Error(result.errors.join(' '));
                      }
                    }, 'Validasi template lulus.')
                  }
                >
                  Validasi
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() =>
                    void runAction(async () => {
                      const pv = await documentTemplatesApi.previewVersion(selectedVersion.id);
                      setPreview(pv);
                    }, 'Pratinjau contoh dibuat.')
                  }
                >
                  <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Pratinjau
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={!isDraft || isBusy}
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await documentTemplatesApi.submitVersion(selectedVersion.id);
                      setSelectedVersion(updated);
                    }, 'Template diajukan untuk tinjauan.')
                  }
                >
                  <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Ajukan Tinjauan
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() =>
                    void runAction(async () => {
                      const cloned = await documentTemplatesApi.cloneVersion(
                        selectedVersion.template_id,
                        selectedVersion.id
                      );
                      setSelectedVersion(cloned);
                      setBodyDraft(cloned.body_template ?? '');
                    }, 'Versi baru berhasil diklon sebagai draf.')
                  }
                >
                  <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Klon ke Draf Baru
                </Button>

                {canApprove && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <label className="block text-xs font-medium text-slate-700">
                      Catatan Tinjauan (wajib saat menolak)
                      <textarea
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        rows={2}
                        className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={selectedVersion.status !== 'pending_review' || isBusy}
                        onClick={() =>
                          void runAction(async () => {
                            const updated = await documentTemplatesApi.reviewVersion(
                              selectedVersion.id,
                              'approved',
                              reviewNote || undefined
                            );
                            setSelectedVersion(updated);
                          }, 'Template disetujui.')
                        }
                      >
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={selectedVersion.status !== 'pending_review' || isBusy}
                        onClick={() =>
                          void runAction(async () => {
                            const updated = await documentTemplatesApi.reviewVersion(
                              selectedVersion.id,
                              'rejected',
                              reviewNote
                            );
                            setSelectedVersion(updated);
                          }, 'Template ditolak.')
                        }
                      >
                        Tolak
                      </Button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      disabled={selectedVersion.status !== 'approved' || isBusy}
                      onClick={() =>
                        void runAction(async () => {
                          const updated = await documentTemplatesApi.activateVersion(selectedVersion.id);
                          setSelectedVersion(updated);
                        }, 'Versi template diaktifkan.')
                      }
                    >
                      <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Aktifkan Versi
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
