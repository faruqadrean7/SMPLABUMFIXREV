'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Headset, Plus, RefreshCw, ShieldCheck, Target, TicketCheck } from 'lucide-react';
import { hasPermission } from '@/lib/rbac/evaluator';
import { useAuth } from '@/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import {
  adminErpApi,
  HelpdeskSummary,
  HelpdeskTicket,
  HelpdeskUnit,
  PlanningBudgetSummary,
  PlanningProgram,
  QualityIndicator,
} from './admin-erp-api';

export type AdminErpModule = 'quality' | 'planning' | 'helpdesk';

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function formatMoney(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function statusVariant(status: string): 'success' | 'warning' | 'danger' | 'info' | 'outline' {
  if (['active', 'verified', 'resolved', 'completed', 'evaluated'].includes(status)) return 'success';
  if (['rejected', 'returned', 'darurat', 'tinggi'].includes(status)) return 'danger';
  if (['pending', 'draft', 'open', 'planned', 'normal'].includes(status)) return 'warning';
  return 'info';
}

function PageHeader({ module, onRefresh }: { module: AdminErpModule; onRefresh: () => void }) {
  const config = {
    quality: {
      title: 'Penjaminan Mutu & Akreditasi',
      description: 'Kelola indikator, bukti, temuan, dan tindak lanjut mutu sekolah.',
      icon: ShieldCheck,
    },
    planning: {
      title: 'Perencanaan & Program Sekolah',
      description: 'Hubungkan RKJM, RKT, program kerja, aktivitas, dan realisasi RKAS.',
      icon: Target,
    },
    helpdesk: {
      title: 'Pusat Layanan Sekolah',
      description: 'Pantau antrean layanan lintas unit dengan status dan riwayat yang jelas.',
      icon: Headset,
    },
  }[module];
  const Icon = config.icon;
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-blue-100 p-3 text-brand-blue">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-blue">Modul Admin ERP</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{config.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{config.description}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={onRefresh}>
        <RefreshCw className="h-4 w-4" /> Muat ulang
      </Button>
    </div>
  );
}

function Action({
  title,
  save,
  reload,
  children,
}: {
  title: string;
  save: (fields: FormData) => Promise<unknown>;
  reload: () => Promise<void>;
  children?: React.ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <details className="my-2 rounded-lg border bg-white p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-brand-blue">{title}</summary>
      <form
        className="mt-3 grid gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          const fields = new FormData(e.currentTarget);
          setPending(true);
          setError('');
          try {
            await save(fields);
            toast.success('Perubahan tersimpan.');
            await reload();
          } catch (err) {
            setError(getErrorMessage(err, 'Perubahan gagal disimpan.'));
          } finally {
            setPending(false);
          }
        }}
      >
        {children}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" size="sm" isLoading={pending}>
          Konfirmasi
        </Button>
      </form>
    </details>
  );
}

function QualityWorkspace() {
  const { user } = useAuth();
  const canPlan = hasPermission(user, ['planning.manage', 'executive.approval.manage', 'keuangan.manage']);
  const [programs,setPrograms] = useState<PlanningProgram[]>([]);
  useEffect(() => {
    let current = true;
    if (canPlan) {
      adminErpApi.listPlanningPrograms().then(result => {
        if (current) setPrograms(result.data);
      }).catch(() => { if (current) toast.error('Program tindak lanjut gagal dimuat.'); });
    }
    return () => { current = false; };
  }, [canPlan]);
  const [items, setItems] = useState<QualityIndicator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    instrument_version: '',
    code: '',
    title: '',
    standard_group: '',
    owner_name: '',
  });
  const [evidenceForm, setEvidenceForm] = useState({
    indicatorId: '',
    title: '',
    source_type: 'academic',
    source_revision: '',
    expires_at: '',
  });
  const [findingForm, setFindingForm] = useState({
    indicatorId: '',
    title: '',
    description: '',
    severity: 'sedang',
    program_id: '',
    due_date: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminErpApi.listQualityIndicators();
      setItems(result.data ?? []);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat indikator mutu.'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await adminErpApi.createQualityIndicator(form);
      setForm({ ...form, code: '', title: '', standard_group: '', owner_name: '' });
      toast.success('Indikator mutu berhasil dibuat.');
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Indikator gagal dibuat.'));
    } finally {
      setBusy(false);
    }
  };
  const submitEvidence = async (event: FormEvent) => {
    event.preventDefault();
    if (!evidenceForm.indicatorId) return;
    setBusy(true);
    try {
      await adminErpApi.submitEvidence(evidenceForm.indicatorId, {
        title: evidenceForm.title,
        source_type: evidenceForm.source_type,
        source_revision: evidenceForm.source_revision || undefined,
        expires_at: evidenceForm.expires_at || undefined,
      });
      toast.success('Bukti mutu dikirim untuk verifikasi.');
      setEvidenceForm({ ...evidenceForm, title: '', source_revision: '', expires_at: '' });
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Bukti mutu gagal dikirim.'));
    } finally {
      setBusy(false);
    }
  };
  const submitFinding = async (event: FormEvent) => {
    event.preventDefault();
    if (!findingForm.indicatorId) return;
    setBusy(true);
    try {
      await adminErpApi.createFinding(findingForm.indicatorId, {
        title: findingForm.title,
        description: findingForm.description,
        severity: findingForm.severity,
        program_id: findingForm.program_id || undefined,
        due_date: findingForm.due_date || undefined,
      });
      toast.success('Temuan mutu berhasil dicatat.');
      setFindingForm({ ...findingForm, program_id: '', title: '', description: '', due_date: '' });
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Temuan mutu gagal disimpan.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSpinner label="Memuat indikator mutu..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <div className="space-y-6" data-testid="admin-quality-workspace">
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Indikator" value={items.length} />
        <MetricCard
          label="Bukti"
          value={items.reduce((sum, item) => sum + (item.evidences?.length ?? 0), 0)}
        />
        <MetricCard
          label="Temuan terbuka"
          value={items.reduce(
            (sum, item) =>
              sum + (item.findings?.filter((finding) => finding.status !== 'closed').length ?? 0),
            0,
          )}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Tambah indikator mutu</CardTitle>
          <CardDescription>Definisikan indikator sesuai instrumen sekolah yang berlaku.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-5">
            <Input
              required
              placeholder="Versi instrumen sekolah"
              maxLength={40}
              value={form.instrument_version}
              onChange={(e) => setForm({ ...form, instrument_version: e.target.value })}
            />
            <Input
              placeholder="Penanggung jawab"
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
            />
            <Input
              required
              placeholder="Kode"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <Input
              required
              className="md:col-span-2"
              placeholder="Judul indikator"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Input
              placeholder="Kelompok standar"
              value={form.standard_group}
              onChange={(e) => setForm({ ...form, standard_group: e.target.value })}
            />
            <Button type="submit" isLoading={busy}>
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </form>
        </CardContent>
      </Card>
      {items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Belum ada indikator mutu"
          description="Tambahkan indikator pertama untuk memulai siklus evaluasi mutu."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      {item.code} · {item.title}
                    </CardTitle>
                    <CardDescription>
                      {item.standard_group || 'Kelompok standar belum diisi'}
                      {item.owner_name ? ` · PIC ${item.owner_name}` : ''}
                    </CardDescription>
                  </div>
                  <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                    Bukti ({item.evidences?.length ?? 0})
                  </p>
                  {item.evidences?.length ? (
                    item.evidences.map((evidence) => (
                      <div
                        key={evidence.id}
                        className="mb-2 space-y-1 rounded-lg border border-slate-200 p-2 text-xs"
                      >
                        <span>
                          {evidence.title} · {evidence.source_type}
                        </span>
                        <Badge variant={statusVariant(evidence.status)}>{evidence.status}</Badge>
                        {evidence.review_note && <p>{evidence.review_note}</p>}
                        {evidence.status === 'pending' && (
                          <Action
                            title="Verifikasi"
                            reload={load}
                            save={(fields) => {
                              const decision =
                                fields.get('decision') === 'verified' ? 'verified' : 'rejected';
                              const note = String(fields.get('reason')).trim();
                              if (decision === 'rejected' && !note) throw new Error('Isi alasan penolakan.');
                              return adminErpApi.verifyEvidence(evidence.id, decision, note || undefined);
                            }}
                          >
                            <select required name="decision" aria-label="Keputusan">
                              <option value="">Pilih keputusan</option>
                              <option value="verified">Terima</option>
                              <option value="rejected">Tolak</option>
                            </select>
                            <Textarea
                              name="reason"
                              placeholder="Catatan atau alasan penolakan"
                              maxLength={1000}
                            />
                          </Action>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">Belum ada bukti.</p>
                  )}
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                    Temuan ({item.findings?.length ?? 0})
                  </p>
                  {item.findings?.length ? (
                    item.findings.map((finding) => (
                      <div key={finding.id} className="mb-2 rounded-lg border border-slate-200 p-2 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">{finding.title}</span>
                          <Badge variant={statusVariant(finding.status)}>{finding.status}</Badge>
                        </div>
                        <p className="mt-1 text-slate-500">{finding.description}</p>
                            {finding.program && <p>Program: {finding.program.code} · {finding.program.name}</p>}
                        <Action
                          title="Tindak lanjut"
                          reload={load}
                          save={(f) => adminErpApi.updateFinding(finding.id, Object.fromEntries(f))}
                        >
                          <select aria-label="Status temuan" name="status" defaultValue={finding.status}>
                            <option value="open">Terbuka</option>
                            <option value="in_progress">Diproses</option>
                            <option value="closed">Selesai</option>
                          </select>
                          <Textarea
                            name="action_plan"
                            defaultValue={finding.action_plan ?? ''}
                            maxLength={2000}
                            placeholder="Rencana tindakan"
                          />
                        </Action>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">Belum ada temuan.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kirim bukti</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitEvidence} className="space-y-3">
              <Select
                value={evidenceForm.indicatorId}
                onChange={(value) => setEvidenceForm({ ...evidenceForm, indicatorId: value })}
                options={items.map((item) => ({ value: item.id, label: `${item.code} · ${item.title}` }))}
                placeholder="Pilih indikator"
              />
              <Input
                required
                placeholder="Judul bukti"
                value={evidenceForm.title}
                onChange={(e) => setEvidenceForm({ ...evidenceForm, title: e.target.value })}
              />
              <Input
                required
                placeholder="Sumber modul, mis. akademik"
                value={evidenceForm.source_type}
                onChange={(e) => setEvidenceForm({ ...evidenceForm, source_type: e.target.value })}
              />
              <Input
                placeholder="Revisi dokumen"
                value={evidenceForm.source_revision}
                onChange={(e) => setEvidenceForm({ ...evidenceForm, source_revision: e.target.value })}
              />
              <label>
                Berlaku sampai
                <Input
                  type="date"
                  value={evidenceForm.expires_at}
                  onChange={(e) => setEvidenceForm({ ...evidenceForm, expires_at: e.target.value })}
                />
              </label>
              <Button type="submit" isLoading={busy}>
                Kirim untuk verifikasi
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Catat temuan</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitFinding} className="space-y-3">
              {canPlan && <select className="w-full rounded-md border p-2 text-sm" aria-label="Program tindak lanjut" value={findingForm.program_id}
                onChange={e=>setFindingForm({...findingForm,program_id:e.target.value})}>
                <option value="">Tanpa program tindak lanjut</option>
                {programs.map(p=><option key={p.id} value={p.id}>{p.period_label} · {p.code} · {p.name}</option>)}
              </select>}
              <Select
                value={findingForm.indicatorId}
                onChange={(value) => setFindingForm({ ...findingForm, indicatorId: value })}
                options={items.map((item) => ({ value: item.id, label: `${item.code} · ${item.title}` }))}
                placeholder="Pilih indikator"
              />
              <Input
                required
                placeholder="Judul temuan"
                value={findingForm.title}
                onChange={(e) => setFindingForm({ ...findingForm, title: e.target.value })}
              />
              <Textarea
                required
                placeholder="Deskripsi temuan"
                value={findingForm.description}
                onChange={(e) => setFindingForm({ ...findingForm, description: e.target.value })}
              />
              <Select
                value={findingForm.severity}
                onChange={(severity) => setFindingForm({ ...findingForm, severity })}
                options={['rendah', 'sedang', 'tinggi'].map((value) => ({
                  value,
                  label: 'Tingkat ' + value,
                }))}
              />
              <label>
                Batas tindak lanjut
                <Input
                  type="date"
                  value={findingForm.due_date}
                  onChange={(e) => setFindingForm({ ...findingForm, due_date: e.target.value })}
                />
              </label>
              <Button type="submit" isLoading={busy}>
                Simpan temuan
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PlanningWorkspace() {
  const [period, setPeriod] = useState('');
  const [items, setItems] = useState<PlanningProgram[]>([]);
  const [summary, setSummary] = useState<PlanningBudgetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    plan_type: 'rkt',
    period_label: '',
    strategic_goal: '',
    code: '',
    name: '',
    pic_name: '',
    indicator: '',
  });
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [programs, budget] = await Promise.all([
        adminErpApi.listPlanningPrograms(period || undefined),
        period ? adminErpApi.getPlanningBudgetSummary(period) : null,
      ]);
      setItems(programs.data ?? []);
      setSummary(budget);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat perencanaan sekolah.'));
    } finally {
      setLoading(false);
    }
  }, [period]);
  useEffect(() => {
    void load();
  }, [load]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await adminErpApi.createPlanningProgram(form);
      if (period !== form.period_label) setPeriod(form.period_label);
      toast.success('Program sekolah berhasil dibuat.');
      setForm({ ...form, strategic_goal: '', code: '', name: '', pic_name: '', indicator: '' });
      if (period === form.period_label) await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Program gagal dibuat.'));
    } finally {
      setBusy(false);
    }
  };
  const activate = async (item: PlanningProgram) => {
    setBusy(true);
    try {
      await adminErpApi.updatePlanningProgram(item.id, { status: 'active' });
      toast.success('Program diaktifkan.');
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Status program gagal diubah.'));
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <LoadingSpinner label="Memuat program sekolah..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <div className="space-y-6" data-testid="admin-planning-workspace">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const value = String(new FormData(e.currentTarget).get('period')).trim();
          setPeriod(value);
          setForm({ ...form, period_label: value });
        }}
      >
        <Input name="period" defaultValue={period} placeholder="Semua periode" aria-label="Filter periode" />
        <Button type="submit" variant="outline">
          Terapkan periode
        </Button>
      </form>
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Program" value={items.length} />
        <MetricCard
          label="Pagu terhubung"
          value={summary ? formatMoney(summary.total_allocated_deduplicated) : 'Pilih periode'}
        />
        <MetricCard
          label="Realisasi"
          value={summary ? formatMoney(summary.total_realized_deduplicated) : 'Pilih periode'}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Tambah program sekolah</CardTitle>
          <CardDescription>
            Program dapat berupa RKJM atau RKT dan terhubung ke aktivitas serta kode RKAS.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
            <Select
              value={form.plan_type}
              onChange={(value) => setForm({ ...form, plan_type: value })}
              options={[
                { value: 'rkjm', label: 'RKJM' },
                { value: 'rkt', label: 'RKT' },
              ]}
            />
            <Input
              required
              placeholder="Periode, mis. 2026/2027"
              value={form.period_label}
              onChange={(e) => setForm({ ...form, period_label: e.target.value })}
            />
            <Input
              required
              placeholder="Kode program"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <Input
              required
              className="md:col-span-2"
              placeholder="Nama program"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              required
              className="md:col-span-3"
              placeholder="Sasaran strategis"
              value={form.strategic_goal}
              onChange={(e) => setForm({ ...form, strategic_goal: e.target.value })}
            />
            <Input
              placeholder="PIC"
              value={form.pic_name}
              onChange={(e) => setForm({ ...form, pic_name: e.target.value })}
            />
            <Input
              placeholder="Indikator keberhasilan"
              value={form.indicator}
              onChange={(e) => setForm({ ...form, indicator: e.target.value })}
            />
            <Button type="submit" isLoading={busy}>
              <Plus className="h-4 w-4" /> Simpan program
            </Button>
          </form>
        </CardContent>
      </Card>
      {items.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Belum ada program"
          description="Mulai dari RKJM atau RKT untuk menyusun rencana kerja sekolah."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <div className="flex justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      {item.code} · {item.name}
                    </CardTitle>
                    <CardDescription>
                      {item.plan_type.toUpperCase()} · {item.period_label} · Revisi {item.revision_no}
                    </CardDescription>
                  </div>
                  <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-600">{item.strategic_goal}</p>
                <div className="text-xs text-slate-500">
                  PIC {item.pic_name || '-'} · Indikator {item.indicator || '-'}
                </div>
                {item.status === 'draft' && (
                  <Button size="sm" variant="outline" onClick={() => void activate(item)} isLoading={busy}>
                    Aktifkan program
                  </Button>
                )}
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Aktivitas {item.activities?.length ?? 0}
                  </p>
                  {item.status !== 'archived' && (
                    <>
                      <Action
                        title="Tambah aktivitas RKAS"
                        reload={load}
                        save={(f) => adminErpApi.createPlanningActivity(item.id, Object.fromEntries(f))}
                      >
                        <Input name="name" placeholder="Nama aktivitas" required maxLength={180} />
                        <Input name="rkas_code" placeholder="Kode RKAS" />
                        <label>
                          Pagu (Rp)
                          <Input name="rkas_amount" type="number" min="0" defaultValue="0" />
                        </label>
                        <label>
                          Realisasi (Rp)
                          <Input name="realized_amount" type="number" min="0" defaultValue="0" />
                        </label>
                      </Action>
                      <Action
                        title="Evaluasi program"
                        reload={load}
                        save={(f) =>
                          adminErpApi.updatePlanningProgram(item.id, {
                            ...Object.fromEntries(f),
                            status: 'evaluated',
                          })
                        }
                      >
                        <label>
                          Target
                          <Input
                            type="number"
                            name="target_value"
                            min="0"
                            step="any"
                            defaultValue={item.target_value ?? ''}
                          />
                        </label>
                        <label>
                          Capaian
                          <Input
                            type="number"
                            name="achieved_value"
                            min="0"
                            step="any"
                            defaultValue={item.achieved_value ?? ''}
                          />
                        </label>
                        <Textarea
                          name="evaluation_note"
                          required
                          placeholder="Catatan evaluasi"
                          defaultValue={item.evaluation_note ?? ''}
                        />
                      </Action>
                    </>
                  )}
                  {item.evaluation_note && <p>{item.evaluation_note}</p>}
                  {item.activities?.map((activity) => (
                    <div key={activity.id} className="mt-2 flex justify-between text-xs">
                      <span>{activity.name}</span>
                      <span>{formatMoney(activity.rkas_amount)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function HelpdeskWorkspace() {
  const [detail, setDetail] = useState<HelpdeskTicket | null>(null);
  const { user } = useAuth();
  const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
  const [summary, setSummary] = useState<HelpdeskSummary | null>(null);
  const [catalog, setCatalog] = useState<HelpdeskUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ unit_code: '', subject: '', description: '', priority: 'normal' });
  const [ticketAction, setTicketAction] = useState<{
    ticketId: string;
    action: 'return' | 'resolve';
    note: string;
  } | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, overview, units] = await Promise.all([
        adminErpApi.listHelpdeskTickets(),
        adminErpApi.getHelpdeskSummary(),
        adminErpApi.getHelpdeskCatalog(),
      ]);
      setDetail(null);
      setTickets(list.data ?? []);
      setSummary(overview);
      setCatalog(units);
      setForm((previous) => ({ ...previous, unit_code: previous.unit_code || units[0]?.unit_code || '' }));
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat pusat layanan.'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await adminErpApi.createHelpdeskTicket(form);
      toast.success('Tiket layanan berhasil dibuat.');
      setForm({ ...form, subject: '', description: '' });
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Tiket gagal dibuat.'));
    } finally {
      setBusy(false);
    }
  };
  const submitTicketAction = async () => {
    if (!ticketAction?.note.trim()) return;
    setBusy(true);
    try {
      if (ticketAction.action === 'resolve') {
        await adminErpApi.resolveHelpdeskTicket(ticketAction.ticketId, ticketAction.note.trim());
        toast.success('Tiket ditandai selesai.');
      } else {
        await adminErpApi.returnHelpdeskTicket(ticketAction.ticketId, ticketAction.note.trim());
        toast.success('Tiket dikembalikan ke antrean.');
      }
      setTicketAction(null);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Aksi tiket gagal diproses.'));
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <LoadingSpinner label="Memuat tiket layanan..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <div className="space-y-6" data-testid="admin-helpdesk-workspace">
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Total tiket" value={summary?.total ?? 0} />
        <MetricCard label="Terbuka" value={summary?.by_status.open ?? 0} />
        <MetricCard label="Selesai" value={summary?.by_status.resolved ?? 0} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Buat tiket layanan</CardTitle>
          <CardDescription>Pengaduan sensitif dan kasus BK tetap memakai jalur khusus.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-4">
            <Select
              value={form.unit_code}
              onChange={(value) => setForm({ ...form, unit_code: value })}
              options={catalog.map((unit) => ({ value: unit.unit_code, label: unit.name }))}
              placeholder="Pilih unit"
            />
            <Input
              required
              className="md:col-span-2"
              placeholder="Subjek layanan"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
            <Select
              value={form.priority}
              onChange={(value) => setForm({ ...form, priority: value })}
              options={[
                { value: 'rendah', label: 'Rendah' },
                { value: 'normal', label: 'Normal' },
                { value: 'tinggi', label: 'Tinggi' },
                { value: 'darurat', label: 'Darurat' },
              ]}
            />
            <Textarea
              required
              className="md:col-span-3"
              placeholder="Jelaskan kebutuhan layanan"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Button type="submit" isLoading={busy}>
              <Plus className="h-4 w-4" /> Buat tiket
            </Button>
          </form>
        </CardContent>
      </Card>
      {tickets.length === 0 ? (
        <EmptyState
          icon={TicketCheck}
          title="Belum ada tiket layanan"
          description="Tiket baru dari unit sekolah akan tampil di sini."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Antrean layanan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tickets.map((ticket) => (
              <div key={ticket.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{ticket.ticket_no}</span>
                      <Badge variant={statusVariant(ticket.status)}>{ticket.status}</Badge>
                      <Badge variant={statusVariant(ticket.priority)}>{ticket.priority}</Badge>
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-900">{ticket.subject}</h3>
                    <p className="mt-1 text-sm text-slate-600">{ticket.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || ['resolved', 'closed'].includes(ticket.status)}
                      onClick={() => setTicketAction({ ticketId: ticket.id, action: 'return', note: '' })}
                    >
                      Kembalikan
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy || ['resolved', 'closed'].includes(ticket.status)}
                      onClick={() => setTicketAction({ ticketId: ticket.id, action: 'resolve', note: '' })}
                    >
                      Selesaikan
                    </Button>
                  </div>
                </div>
                <p className="text-sm">Petugas: {ticket.assignee?.username ?? 'Belum ditugaskan'}</p>
                {ticket.resolution_note && <p>{ticket.resolution_note}</p>}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    try {
                      setDetail(detail?.id === ticket.id ? null : await adminErpApi.ticketDetail(ticket.id));
                    } catch {
                      toast.error('Riwayat gagal dimuat.');
                    }
                  }}
                >
                  Riwayat tiket
                </Button>
                {detail?.id === ticket.id &&
                  detail.events?.map((event) => (
                    <p className="text-xs" key={event.id}>
                      {new Date(event.created_at).toLocaleString('id-ID')} · {event.action} · {event.note}
                    </p>
                  ))}
                {!['resolved', 'closed'].includes(ticket.status) && (
                  <>
                    {user && !ticket.assignee && (
                      <Action
                        title="Tugaskan ke saya"
                        reload={load}
                        save={() => adminErpApi.assignTicket(ticket.id, user.id)}
                      />
                    )}
                    <Action
                      title="Alihkan ke unit lain"
                      reload={load}
                      save={(f) =>
                        adminErpApi.transferHelpdeskTicket(
                          ticket.id,
                          String(f.get('unit')),
                          String(f.get('note')),
                        )
                      }
                    >
                      <select required name="unit" aria-label="Unit tujuan">
                        <option value="">Pilih unit</option>
                        {catalog
                          .filter((u) => u.unit_code !== ticket.unit_code)
                          .map((u) => (
                            <option value={u.unit_code} key={u.unit_code}>
                              {u.name}
                            </option>
                          ))}
                      </select>
                      <Input name="note" required placeholder="Alasan pengalihan" maxLength={500} />
                    </Action>
                  </>
                )}
                {ticketAction?.ticketId === ticket.id && (
                  <div className="mt-3 flex flex-col gap-2 rounded-lg bg-slate-50 p-3 sm:flex-row">
                    <Input
                      required
                      placeholder={
                        ticketAction.action === 'resolve' ? 'Catatan penyelesaian' : 'Alasan pengembalian'
                      }
                      value={ticketAction.note}
                      onChange={(event) => setTicketAction({ ...ticketAction, note: event.target.value })}
                    />
                    <Button
                      size="sm"
                      disabled={!ticketAction.note.trim()}
                      isLoading={busy}
                      onClick={() => void submitTicketAction()}
                    >
                      Konfirmasi
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setTicketAction(null)}>
                      Batal
                    </Button>
                  </div>
                )}
                <p className="mt-3 text-xs text-slate-500">
                  Unit:{' '}
                  {catalog.find((unit) => unit.unit_code === ticket.unit_code)?.name || ticket.unit_code} ·
                  Dibuat {new Date(ticket.created_at).toLocaleString('id-ID')}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
      </CardContent>
    </Card>
  );
}
function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required
      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
    >
      <option value="">{placeholder || 'Pilih'}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function AdminErpWorkspace({ module }: { module: AdminErpModule }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useMemo(() => () => setRefreshKey((key) => key + 1), []);
  return (
    <div className="space-y-6">
      <PageHeader module={module} onRefresh={refresh} />
      {module === 'quality' && <QualityWorkspace key={refreshKey} />}
      {module === 'planning' && <PlanningWorkspace key={refreshKey} />}
      {module === 'helpdesk' && <HelpdeskWorkspace key={refreshKey} />}
    </div>
  );
}
