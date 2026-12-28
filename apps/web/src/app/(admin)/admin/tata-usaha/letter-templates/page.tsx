'use client';

import React from 'react';
import { DocumentTemplateEditor } from '@/features/document-templates/document-template-editor';
import { useAuth } from '@/lib/auth-context';

export default function TataUsahaLetterTemplatesPage() {
  const { user, hasRole } = useAuth();
  const canApprove =
    Boolean(user) &&
    (hasRole('super_admin') ||
      Boolean(user?.permissions?.includes('executive.approval.manage')));

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Template Surat Tata Usaha
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola draf, validasi variabel, pratinjau berwatermark, dan pengesahan template surat keterangan, bukti legalisir, dan disposisi.
        </p>
      </div>

      <DocumentTemplateEditor
        domain="surat_tu"
        defaultDocType="surat_keterangan_aktif"
        canApprove={canApprove}
        title="Template Persuratan TU"
      />
    </div>
  );
}
