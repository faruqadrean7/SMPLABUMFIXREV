'use client';

import React, { useState } from 'react';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Download, Layers, FolderOpen } from 'lucide-react';

interface EcosystemSubmoduleViewProps {
  moduleSlug: string;
  submoduleSlug: string;
}

export function EcosystemSubmoduleView({
  moduleSlug,
  submoduleSlug,
}: EcosystemSubmoduleViewProps) {
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const mod = ECOSYSTEM_MODULES[moduleSlug];
  const sub = mod?.submodules[submoduleSlug];

  if (!mod || !sub) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Submodul tidak ditemukan pada katalog ekosistem sekolah.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs font-semibold">
              {mod.number}. {mod.name}
            </Badge>
            <Badge variant="info" className="text-[11px]">
              Siap Dikembangkan
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{sub.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{sub.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setNotice(`Ekspor data "${sub.title}" akan dihubungkan ke backend pada tahap implementasi modul ini.`)
            }
            className="gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() =>
              setNotice(`Form tambah data "${sub.title}" siap diimplementasikan pada tahap pengerjaan modul ${mod.name}.`)
            }
            className="gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Data
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold text-blue-700 hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total Data</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">0</div>
            <p className="mt-1 text-xs text-slate-500">Menunggu integrasi tabel &amp; API</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Modul Induk</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-semibold text-slate-900">{mod.name}</div>
            <p className="mt-1 text-xs text-slate-500">{mod.tagline}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Status Submodul</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <Layers className="h-4 w-4" />
              Kerangka Aktif
            </div>
            <p className="mt-1 text-xs text-slate-500">Struktur menu &amp; hak akses sudah terpasang</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base font-semibold text-slate-900">
            Daftar {sub.title}
          </CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari ${sub.title.toLowerCase()}...`}
              className="pl-9 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  {sub.columns.map((col) => (
                    <th key={col} className="px-4 py-3 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={sub.columns.length} className="px-4 py-10 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <FolderOpen className="h-8 w-8 text-slate-300" />
                      <p className="font-medium text-slate-700">
                        Belum ada data pada submodul {sub.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        Kerangka tampilan siap dihubungkan dengan database &amp; API pada tahap berikutnya.
                      </p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
