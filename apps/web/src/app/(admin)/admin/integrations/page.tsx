'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/api-client';

type Integration = {
  key: string;
  label: string;
  status: 'ready' | 'ready_for_review' | 'not_configured' | 'incomplete' | 'attention';
  mode: string;
  detail: string;
  last_activity_at: string | null;
};

const statusLabel: Record<Integration['status'], string> = {
  ready: 'Siap',
  ready_for_review: 'Perlu ditinjau',
  not_configured: 'Belum dikonfigurasi',
  incomplete: 'Belum lengkap',
  attention: 'Perlu perhatian',
};

export default function IntegrationsPage() {
  const [items, setItems] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get<{ data: { integrations: Integration[] } }>('/integrations/status')
      .then((response) => setItems(response.data.data.integrations))
      .catch(() => setError('Status integrasi belum dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="space-y-6 p-6">
      <div>
        <p className="text-sm font-medium text-slate-500">Pengaturan Sistem</p>
        <h1 className="text-2xl font-semibold text-slate-900">Status Integrasi</h1>
        <p className="mt-1 text-sm text-slate-600">Ringkasan koneksi Dapodik, pembayaran, notifikasi, absensi, storage, CBT, dan queue.</p>
      </div>
      {loading && <p className="text-sm text-slate-500">Memuat status integrasi…</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {!loading && !error && items.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">Belum ada data integrasi.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <article key={item.key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-slate-900">{item.label}</h2>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === 'ready' ? 'bg-emerald-100 text-emerald-700' : item.status === 'attention' || item.status === 'incomplete' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                {statusLabel[item.status]}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-600">{item.detail}</p>
            <dl className="mt-4 space-y-1 text-xs text-slate-500">
              <div className="flex justify-between gap-3"><dt>Mode</dt><dd className="text-right font-medium text-slate-700">{item.mode}</dd></div>
              <div className="flex justify-between gap-3"><dt>Aktivitas terakhir</dt><dd className="text-right font-medium text-slate-700">{item.last_activity_at ? new Date(item.last_activity_at).toLocaleString('id-ID') : 'Belum tersedia'}</dd></div>
            </dl>
          </article>
        ))}
      </div>
    </main>
  );
}
