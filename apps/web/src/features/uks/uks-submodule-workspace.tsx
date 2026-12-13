'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  HeartPulse,
  Stethoscope,
  ClipboardList,
  ShieldAlert,
  Pill,
  Hospital,
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ArrowLeft,
  X,
} from 'lucide-react';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { toast } from '@/components/ui/toast';
import {
  uksApi,
  UksHealthProfileItem,
  UksMedicineItem,
  UksPeriodicCheckItem,
  UksReferralItem,
  UksStudentLookup,
  UksSummary,
  UksVisitItem,
} from '@/features/uks/uks-api';

export interface UksSubmoduleWorkspaceProps {
  submoduleSlug: string;
}

type ConfirmActionState = {
  isOpen: boolean;
  title: string;
  description: string;
  affectedItemName?: string;
  onConfirm: () => Promise<void>;
};

const TODAY_ISO = () => new Date().toISOString().slice(0, 10);

function calculateBmiInfo(heightRaw: number | string | null | undefined, weightRaw: number | string | null | undefined): {
  bmi: string;
  category: string;
  variant: 'success' | 'warning' | 'danger' | 'info';
} | null {
  const height = Number(heightRaw);
  const weight = Number(weightRaw);
  if (!Number.isFinite(height) || !Number.isFinite(weight) || height <= 0 || weight <= 0) {
    return null;
  }
  const heightM = height / 100;
  const bmiVal = weight / (heightM * heightM);
  if (!Number.isFinite(bmiVal)) return null;
  const bmi = bmiVal.toFixed(1);
  if (bmiVal < 18.5) return { bmi, category: 'Berat Kurang', variant: 'warning' };
  if (bmiVal < 25) return { bmi, category: 'Normal', variant: 'success' };
  if (bmiVal < 30) return { bmi, category: 'Berat Berlebih', variant: 'warning' };
  return { bmi, category: 'Obesitas', variant: 'danger' };
}

function getStudentDisplay(studentId: string, student?: { nis: string; full_name: string }, students: UksStudentLookup[] = []): string {
  if (student) {
    return `${student.nis} · ${student.full_name}`;
  }
  const match = students.find((s) => s.id === studentId);
  return match ? `${match.nis} · ${match.full_name}` : studentId;
}

function getAxiosErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) {
      return response.data.message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function UksSubmoduleWorkspaceContent({ submoduleSlug }: UksSubmoduleWorkspaceProps) {
  const moduleMeta = ECOSYSTEM_MODULES.uks;
  const activeMeta = moduleMeta.submodules[submoduleSlug] ?? moduleMeta.submodules['data-kesehatan-siswa'];
  const effectiveSlug = moduleMeta.submodules[submoduleSlug] ? submoduleSlug : 'data-kesehatan-siswa';

  const [students, setStudents] = useState<UksStudentLookup[]>([]);
  const [summary, setSummary] = useState<UksSummary | null>(null);
  const [profiles, setProfiles] = useState<UksHealthProfileItem[]>([]);
  const [periodicChecks, setPeriodicChecks] = useState<UksPeriodicCheckItem[]>([]);
  const [visits, setVisits] = useState<UksVisitItem[]>([]);
  const [medicines, setMedicines] = useState<UksMedicineItem[]>([]);
  const [referrals, setReferrals] = useState<UksReferralItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmActionState>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: async () => {},
  });
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);

  // Edit IDs per submodule
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [profileForm, setProfileForm] = useState({
    student_id: '',
    blood_type: '',
    height_cm: '',
    weight_kg: '',
    allergies: '',
    medical_history: '',
    emergency_contact: '',
  });

  const [checkForm, setCheckForm] = useState({
    student_id: '',
    check_date: TODAY_ISO(),
    height_cm: '',
    weight_kg: '',
    vision_status: 'Normal',
    dental_status: 'Sehat',
    examiner_name: '',
    notes: '',
  });

  const [visitForm, setVisitForm] = useState({
    student_id: '',
    visit_date: TODAY_ISO(),
    complaint: '',
    treatment: '',
    medicine_id: '',
    medicine_given: '',
    officer_name: '',
    status: 'ditangani' as 'ditangani' | 'dirujuk' | 'pulang',
  });

  const [medicineForm, setMedicineForm] = useState({
    medicine_code: '',
    name: '',
    category: 'obat_luar',
    stock_qty: '10',
    unit: 'pcs',
    expired_date: '',
  });

  const [referralForm, setReferralForm] = useState({
    student_id: '',
    referral_date: TODAY_ISO(),
    destination_facility: '',
    reason: '',
    accompanied_by: '',
    status: 'dirujuk' as 'dirujuk' | 'selesai',
  });

  const resetForms = useCallback(() => {
    setEditingId(null);
    setProfileForm({
      student_id: '',
      blood_type: '',
      height_cm: '',
      weight_kg: '',
      allergies: '',
      medical_history: '',
      emergency_contact: '',
    });
    setCheckForm({
      student_id: '',
      check_date: TODAY_ISO(),
      height_cm: '',
      weight_kg: '',
      vision_status: 'Normal',
      dental_status: 'Sehat',
      examiner_name: '',
      notes: '',
    });
    setVisitForm({
      student_id: '',
      visit_date: TODAY_ISO(),
      complaint: '',
      treatment: '',
      medicine_id: '',
      medicine_given: '',
      officer_name: '',
      status: effectiveSlug === 'kondisi-darurat' ? 'dirujuk' : 'ditangani',
    });
    setMedicineForm({
      medicine_code: '',
      name: '',
      category: 'obat_luar',
      stock_qty: '10',
      unit: 'pcs',
      expired_date: '',
    });
    setReferralForm({
      student_id: '',
      referral_date: TODAY_ISO(),
      destination_facility: '',
      reason: '',
      accompanied_by: '',
      status: 'dirujuk',
    });
  }, [effectiveSlug]);

  useEffect(() => {
    setSearchQuery('');
    setStatusFilter('');
    setError(null);
    resetForms();
  }, [effectiveSlug, resetForms]);

  const loadWorkspaceData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [studentList, summaryData] = await Promise.all([
        uksApi.listStudentsLookup(),
        uksApi.getSummary().catch(() => null),
      ]);
      setStudents(studentList);
      if (summaryData) {
        setSummary(summaryData);
      }

      const queryParams = {
        search: searchQuery.trim() || undefined,
        status: statusFilter || undefined,
      };

      if (effectiveSlug === 'data-kesehatan-siswa') {
        setProfiles(await uksApi.listHealthProfiles(queryParams));
      } else if (effectiveSlug === 'pemeriksaan-berkala') {
        setPeriodicChecks(await uksApi.listPeriodicChecks(queryParams));
      } else if (effectiveSlug === 'kunjungan-uks' || effectiveSlug === 'kondisi-darurat') {
        const visitType = effectiveSlug === 'kondisi-darurat' ? 'darurat' : 'kunjungan_biasa';
        const [visitList, medList] = await Promise.all([
          uksApi.listVisits(visitType, queryParams),
          uksApi.listMedicines(),
        ]);
        setVisits(visitList);
        setMedicines(medList);
      } else if (effectiveSlug === 'inventaris-obat') {
        setMedicines(await uksApi.listMedicines(queryParams));
      } else if (effectiveSlug === 'rujukan-kesehatan') {
        setReferrals(await uksApi.listReferrals(queryParams));
      }
    } catch (err) {
      setError(getAxiosErrorMessage(err, 'Gagal memuat data operasional UKS.'));
    } finally {
      setIsLoading(false);
    }
  }, [effectiveSlug, searchQuery, statusFilter]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const selectedVisitStudent = useMemo(
    () => students.find((s) => s.id === visitForm.student_id) ?? null,
    [students, visitForm.student_id],
  );

  const selectedReferralStudent = useMemo(
    () => students.find((s) => s.id === referralForm.student_id) ?? null,
    [students, referralForm.student_id],
  );

  const liveCheckBmi = useMemo(
    () => calculateBmiInfo(checkForm.height_cm, checkForm.weight_kg),
    [checkForm.height_cm, checkForm.weight_kg],
  );

  const openConfirmDelete = (title: string, affectedItemName: string, action: () => Promise<void>) => {
    setConfirmState({
      isOpen: true,
      title,
      description: 'Tindakan ini akan menghapus catatan UKS secara permanen dari sistem.',
      affectedItemName,
      onConfirm: action,
    });
  };

  const handleConfirmExecute = async () => {
    setIsConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState((prev) => ({ ...prev, isOpen: false }));
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal memproses penghapusan data UKS.'));
    } finally {
      setIsConfirmLoading(false);
    }
  };

  const handleProfileStudentChange = (studentId: string) => {
    const selected = students.find((s) => s.id === studentId);
    setProfileForm((prev) => ({
      ...prev,
      student_id: studentId,
      emergency_contact:
        !editingId && (!prev.emergency_contact || prev.emergency_contact.trim() === '')
          ? (selected?.emergency_contact ?? '')
          : prev.emergency_contact,
    }));
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !profileForm.student_id) {
      toast.error('Silakan pilih siswa terlebih dahulu.');
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        blood_type: profileForm.blood_type || undefined,
        height_cm: profileForm.height_cm ? Number(profileForm.height_cm) : undefined,
        weight_kg: profileForm.weight_kg ? Number(profileForm.weight_kg) : undefined,
        allergies: profileForm.allergies || undefined,
        medical_history: profileForm.medical_history || undefined,
        emergency_contact: profileForm.emergency_contact || undefined,
      };
      if (editingId) {
        await uksApi.updateHealthProfile(editingId, payload);
        toast.success('Profil kesehatan siswa berhasil diperbarui.');
      } else {
        await uksApi.createHealthProfile({
          student_id: profileForm.student_id,
          ...payload,
        });
        toast.success('Profil kesehatan siswa berhasil disimpan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan profil kesehatan siswa.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !checkForm.student_id) {
      toast.error('Silakan pilih siswa terlebih dahulu.');
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        check_date: checkForm.check_date,
        height_cm: checkForm.height_cm ? Number(checkForm.height_cm) : undefined,
        weight_kg: checkForm.weight_kg ? Number(checkForm.weight_kg) : undefined,
        vision_status: checkForm.vision_status || undefined,
        dental_status: checkForm.dental_status || undefined,
        examiner_name: checkForm.examiner_name || undefined,
        notes: checkForm.notes || undefined,
      };
      if (editingId) {
        await uksApi.updatePeriodicCheck(editingId, payload);
        toast.success('Hasil pemeriksaan berkala berhasil diperbarui.');
      } else {
        await uksApi.createPeriodicCheck({
          student_id: checkForm.student_id,
          ...payload,
        });
        toast.success('Hasil pemeriksaan berkala berhasil disimpan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan hasil pemeriksaan berkala.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !visitForm.student_id) {
      toast.error('Silakan pilih siswa terlebih dahulu.');
      return;
    }
    setIsSubmitting(true);
    const visitType = effectiveSlug === 'kondisi-darurat' ? 'darurat' : 'kunjungan_biasa';
    try {
      if (editingId) {
        await uksApi.updateVisit(editingId, {
          visit_date: visitForm.visit_date,
          visit_type: visitType,
          complaint: visitForm.complaint || undefined,
          treatment: visitForm.treatment || undefined,
          medicine_given: visitForm.medicine_given || undefined,
          officer_name: visitForm.officer_name || undefined,
          status: visitForm.status,
        });
        toast.success('Catatan kunjungan UKS berhasil diperbarui.');
      } else {
        await uksApi.createVisit({
          student_id: visitForm.student_id,
          visit_date: visitForm.visit_date,
          visit_type: visitType,
          complaint: visitForm.complaint || undefined,
          treatment: visitForm.treatment || undefined,
          medicine_id: visitForm.medicine_id || undefined,
          medicine_given: visitForm.medicine_given || undefined,
          officer_name: visitForm.officer_name || undefined,
          status: visitForm.status,
        });
        toast.success(
          visitType === 'darurat' || visitForm.status === 'dirujuk'
            ? 'Insiden darurat dicatat dan notifikasi dikirim ke wali siswa.'
            : 'Catatan kunjungan UKS berhasil disimpan.',
        );
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan catatan kunjungan UKS.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicineForm.medicine_code.trim() || !medicineForm.name.trim()) {
      toast.error('Kode obat dan nama obat wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        medicine_code: medicineForm.medicine_code.trim(),
        name: medicineForm.name.trim(),
        category: medicineForm.category.trim() || 'obat_luar',
        stock_qty: Number(medicineForm.stock_qty || 0),
        unit: medicineForm.unit.trim() || 'pcs',
        expired_date: medicineForm.expired_date || undefined,
      };
      if (editingId) {
        await uksApi.updateMedicine(editingId, {
          ...payload,
          expired_date: medicineForm.expired_date ? medicineForm.expired_date : null,
        });
        toast.success('Data inventaris obat berhasil diperbarui.');
      } else {
        await uksApi.createMedicine(payload);
        toast.success('Obat inventaris UKS berhasil ditambahkan.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan data inventaris obat.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!editingId && !referralForm.student_id) || !referralForm.destination_facility.trim()) {
      toast.error('Siswa dan faskes tujuan rujukan wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        await uksApi.updateReferral(editingId, {
          referral_date: referralForm.referral_date,
          destination_facility: referralForm.destination_facility.trim(),
          reason: referralForm.reason || undefined,
          accompanied_by: referralForm.accompanied_by || undefined,
          status: referralForm.status,
        });
        toast.success('Catatan rujukan kesehatan berhasil diperbarui.');
      } else {
        await uksApi.createReferral({
          student_id: referralForm.student_id,
          referral_date: referralForm.referral_date,
          destination_facility: referralForm.destination_facility.trim(),
          reason: referralForm.reason || undefined,
          accompanied_by: referralForm.accompanied_by || undefined,
          status: referralForm.status,
        });
        toast.success('Rujukan kesehatan disimpan dan wali siswa telah diberitahu.');
      }
      resetForms();
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal menyimpan catatan rujukan kesehatan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkReferralComplete = async (item: UksReferralItem) => {
    try {
      await uksApi.updateReferral(item.id, { status: 'selesai' });
      toast.success('Status rujukan ditandai selesai.');
      await loadWorkspaceData();
    } catch (err) {
      toast.error(getAxiosErrorMessage(err, 'Gagal memperbarui status rujukan.'));
    }
  };

  const submoduleIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    'data-kesehatan-siswa': HeartPulse,
    'pemeriksaan-berkala': Stethoscope,
    'kunjungan-uks': ClipboardList,
    'kondisi-darurat': ShieldAlert,
    'inventaris-obat': Pill,
    'rujukan-kesehatan': Hospital,
  };
  const ActiveIcon = submoduleIconMap[effectiveSlug] ?? HeartPulse;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link href="/admin/uks" className="inline-flex items-center gap-1 hover:text-blue-800">
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard UKS
            </Link>
            <span>/</span>
            <span>Modul {moduleMeta.number} · {moduleMeta.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ActiveIcon className="h-6 w-6 text-rose-600" />
            <span>{activeMeta.title}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{activeMeta.description}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadWorkspaceData()} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </Button>
      </div>

      {/* Navigasi antar submodul UKS */}
      <nav aria-label="Submodul UKS" className="flex flex-wrap gap-2">
        {Object.values(moduleMeta.submodules).map((sub) => {
          const isActive = sub.slug === effectiveSlug;
          return (
            <Link
              key={sub.slug}
              href={`/admin/modul/uks/${sub.slug}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-blue-800 bg-blue-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {sub.title}
            </Link>
          );
        })}
      </nav>

      {/* Ringkasan KPI cepat */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Profil Kesehatan</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{summary.profiles_total}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Kunjungan / Darurat</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {summary.visits_total}{' '}
              <span className="text-xs font-medium text-rose-600">({summary.emergency_visits_total} darurat)</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Stok Obat Menipis / ED</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {summary.medicines_low_stock} / {summary.medicines_expired_or_soon}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Rujukan Aktif</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{summary.active_referrals_total}</p>
          </div>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={() => void loadWorkspaceData()} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Panel */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                {editingId ? `Ubah ${activeMeta.title}` : `Tambah ${activeMeta.title}`}
              </CardTitle>
              {editingId && (
                <Button type="button" variant="ghost" size="sm" onClick={resetForms}>
                  <X className="h-3.5 w-3.5 mr-1" />
                  Batal Edit
                </Button>
              )}
            </div>
            <CardDescription className="text-xs">
              Data medis sensitif dienkripsi otomatis sebelum disimpan ke database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {effectiveSlug === 'data-kesehatan-siswa' && (
              <form onSubmit={(e) => void handleSubmitProfile(e)} className="space-y-3">
                <div>
                  <label htmlFor="profile-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="profile-student"
                    value={profileForm.student_id}
                    onChange={(e) => handleProfileStudentChange(e.target.value)}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name} {s.class_name ? `(${s.class_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="profile-blood" className="block text-xs font-semibold text-slate-700 mb-1">
                      Gol. Darah
                    </label>
                    <select
                      id="profile-blood"
                      value={profileForm.blood_type}
                      onChange={(e) => setProfileForm((p) => ({ ...p, blood_type: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="">-</option>
                      <option value="A">A</option>
                      <option value="B">B</option>
                      <option value="AB">AB</option>
                      <option value="O">O</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="profile-height" className="block text-xs font-semibold text-slate-700 mb-1">
                      TB (cm)
                    </label>
                    <Input
                      id="profile-height"
                      type="number"
                      min={50}
                      max={250}
                      value={profileForm.height_cm}
                      onChange={(e) => setProfileForm((p) => ({ ...p, height_cm: e.target.value }))}
                      placeholder="160"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-weight" className="block text-xs font-semibold text-slate-700 mb-1">
                      BB (kg)
                    </label>
                    <Input
                      id="profile-weight"
                      type="number"
                      min={10}
                      max={200}
                      value={profileForm.weight_kg}
                      onChange={(e) => setProfileForm((p) => ({ ...p, weight_kg: e.target.value }))}
                      placeholder="50"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="profile-emergency" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kontak Darurat Wali
                  </label>
                  <Input
                    id="profile-emergency"
                    value={profileForm.emergency_contact}
                    onChange={(e) => setProfileForm((p) => ({ ...p, emergency_contact: e.target.value }))}
                    placeholder="0812xxxxxxxx"
                  />
                </div>
                <div>
                  <label htmlFor="profile-allergies" className="block text-xs font-semibold text-slate-700 mb-1">
                    Alergi (Terenkripsi)
                  </label>
                  <Textarea
                    id="profile-allergies"
                    rows={2}
                    value={profileForm.allergies}
                    onChange={(e) => setProfileForm((p) => ({ ...p, allergies: e.target.value }))}
                    placeholder="Contoh: Alergi obat penisilin, udang"
                  />
                </div>
                <div>
                  <label htmlFor="profile-history" className="block text-xs font-semibold text-slate-700 mb-1">
                    Riwayat Penyakit / Kondisi Khusus
                  </label>
                  <Textarea
                    id="profile-history"
                    rows={2}
                    value={profileForm.medical_history}
                    onChange={(e) => setProfileForm((p) => ({ ...p, medical_history: e.target.value }))}
                    placeholder="Contoh: Asma ringan, bawa inhaler"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Profil' : 'Simpan Profil Kesehatan'}
                </Button>
              </form>
            )}

            {effectiveSlug === 'pemeriksaan-berkala' && (
              <form onSubmit={(e) => void handleSubmitCheck(e)} className="space-y-3">
                <div>
                  <label htmlFor="check-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="check-student"
                    value={checkForm.student_id}
                    onChange={(e) => setCheckForm((p) => ({ ...p, student_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="check-date" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Pemeriksaan
                  </label>
                  <Input
                    id="check-date"
                    type="date"
                    required
                    value={checkForm.check_date}
                    onChange={(e) => setCheckForm((p) => ({ ...p, check_date: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="check-height" className="block text-xs font-semibold text-slate-700 mb-1">
                      TB (cm)
                    </label>
                    <Input
                      id="check-height"
                      type="number"
                      min={50}
                      max={250}
                      value={checkForm.height_cm}
                      onChange={(e) => setCheckForm((p) => ({ ...p, height_cm: e.target.value }))}
                      placeholder="162"
                    />
                  </div>
                  <div>
                    <label htmlFor="check-weight" className="block text-xs font-semibold text-slate-700 mb-1">
                      BB (kg)
                    </label>
                    <Input
                      id="check-weight"
                      type="number"
                      min={10}
                      max={200}
                      value={checkForm.weight_kg}
                      onChange={(e) => setCheckForm((p) => ({ ...p, weight_kg: e.target.value }))}
                      placeholder="52"
                    />
                  </div>
                </div>
                {liveCheckBmi && (
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-medium text-slate-700">Indeks Massa Tubuh (IMT)</span>
                    <Badge variant={liveCheckBmi.variant}>
                      {liveCheckBmi.bmi} · {liveCheckBmi.category}
                    </Badge>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="check-vision" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kesehatan Mata
                    </label>
                    <Input
                      id="check-vision"
                      value={checkForm.vision_status}
                      onChange={(e) => setCheckForm((p) => ({ ...p, vision_status: e.target.value }))}
                      placeholder="Normal / Minus"
                    />
                  </div>
                  <div>
                    <label htmlFor="check-dental" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kesehatan Gigi
                    </label>
                    <Input
                      id="check-dental"
                      value={checkForm.dental_status}
                      onChange={(e) => setCheckForm((p) => ({ ...p, dental_status: e.target.value }))}
                      placeholder="Sehat / Karies"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="check-examiner" className="block text-xs font-semibold text-slate-700 mb-1">
                    Petugas Pemeriksa
                  </label>
                  <Input
                    id="check-examiner"
                    value={checkForm.examiner_name}
                    onChange={(e) => setCheckForm((p) => ({ ...p, examiner_name: e.target.value }))}
                    placeholder="Kosongkan untuk akun login"
                  />
                </div>
                <div>
                  <label htmlFor="check-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan Medis Berkala
                  </label>
                  <Textarea
                    id="check-notes"
                    rows={2}
                    value={checkForm.notes}
                    onChange={(e) => setCheckForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Rekomendasi tindak lanjut..."
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Pemeriksaan' : 'Simpan Pemeriksaan Berkala'}
                </Button>
              </form>
            )}

            {(effectiveSlug === 'kunjungan-uks' || effectiveSlug === 'kondisi-darurat') && (
              <form onSubmit={(e) => void handleSubmitVisit(e)} className="space-y-3">
                <div>
                  <label htmlFor="visit-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="visit-student"
                    value={visitForm.student_id}
                    onChange={(e) => setVisitForm((p) => ({ ...p, student_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name} {s.class_name ? `(${s.class_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedVisitStudent?.emergency_contact && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                    Kontak wali ({selectedVisitStudent.guardian_name ?? 'Wali'}):{' '}
                    <span className="font-semibold">{selectedVisitStudent.emergency_contact}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="visit-date" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal
                    </label>
                    <Input
                      id="visit-date"
                      type="date"
                      required
                      value={visitForm.visit_date}
                      onChange={(e) => setVisitForm((p) => ({ ...p, visit_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="visit-status" className="block text-xs font-semibold text-slate-700 mb-1">
                      Status Penanganan
                    </label>
                    <select
                      id="visit-status"
                      value={visitForm.status}
                      onChange={(e) =>
                        setVisitForm((p) => ({
                          ...p,
                          status: e.target.value as 'ditangani' | 'dirujuk' | 'pulang',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="ditangani">Ditangani di UKS</option>
                      <option value="dirujuk">Dirujuk ke Faskes</option>
                      <option value="pulang">Dipulangkan ke Rumah</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="visit-complaint" className="block text-xs font-semibold text-slate-700 mb-1">
                    Keluhan / Insiden (Terenkripsi)
                  </label>
                  <Textarea
                    id="visit-complaint"
                    rows={2}
                    value={visitForm.complaint}
                    onChange={(e) => setVisitForm((p) => ({ ...p, complaint: e.target.value }))}
                    placeholder="Keluhan atau kronologi kejadian..."
                  />
                </div>
                <div>
                  <label htmlFor="visit-treatment" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tindakan Pertolongan
                  </label>
                  <Textarea
                    id="visit-treatment"
                    rows={2}
                    value={visitForm.treatment}
                    onChange={(e) => setVisitForm((p) => ({ ...p, treatment: e.target.value }))}
                    placeholder="Kompres hangat, istirahat 30 menit, P3K..."
                  />
                </div>
                {!editingId && (
                  <div>
                    <label htmlFor="visit-medicine-select" className="block text-xs font-semibold text-slate-700 mb-1">
                      Ambil Obat dari Inventaris (Otomatis Kurangi Stok)
                    </label>
                    <select
                      id="visit-medicine-select"
                      value={visitForm.medicine_id}
                      onChange={(e) => {
                        const med = medicines.find((m) => m.id === e.target.value);
                        setVisitForm((p) => ({
                          ...p,
                          medicine_id: e.target.value,
                          medicine_given: med ? `${med.name} (1 ${med.unit})` : p.medicine_given,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="">-- Tidak menggunakan stok inventaris --</option>
                      {medicines.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          disabled={m.status === 'kedaluwarsa' || m.stock_qty <= 0}
                        >
                          {m.medicine_code} · {m.name} (Stok: {m.stock_qty} {m.unit}
                          {m.status === 'kedaluwarsa' ? ' · Kedaluwarsa' : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="visit-medicine-given" className="block text-xs font-semibold text-slate-700 mb-1">
                      Keterangan Obat
                    </label>
                    <Input
                      id="visit-medicine-given"
                      value={visitForm.medicine_given}
                      onChange={(e) => setVisitForm((p) => ({ ...p, medicine_given: e.target.value }))}
                      placeholder="Paracetamol 500mg"
                    />
                  </div>
                  <div>
                    <label htmlFor="visit-officer" className="block text-xs font-semibold text-slate-700 mb-1">
                      Petugas UKS
                    </label>
                    <Input
                      id="visit-officer"
                      value={visitForm.officer_name}
                      onChange={(e) => setVisitForm((p) => ({ ...p, officer_name: e.target.value }))}
                      placeholder="Nama petugas"
                    />
                  </div>
                </div>
                {(effectiveSlug === 'kondisi-darurat' || visitForm.status === 'dirujuk') && (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                    Kondisi darurat atau rujukan akan memicu notifikasi otomatis ke akun wali siswa.
                  </p>
                )}
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId
                    ? 'Simpan Perubahan Kunjungan'
                    : effectiveSlug === 'kondisi-darurat'
                      ? 'Catat Kondisi Darurat'
                      : 'Simpan Kunjungan UKS'}
                </Button>
              </form>
            )}

            {effectiveSlug === 'inventaris-obat' && (
              <form onSubmit={(e) => void handleSubmitMedicine(e)} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="med-code" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kode Obat
                    </label>
                    <Input
                      id="med-code"
                      required
                      value={medicineForm.medicine_code}
                      onChange={(e) => setMedicineForm((p) => ({ ...p, medicine_code: e.target.value }))}
                      placeholder="OBT-001"
                    />
                  </div>
                  <div>
                    <label htmlFor="med-category" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kategori
                    </label>
                    <Input
                      id="med-category"
                      value={medicineForm.category}
                      onChange={(e) => setMedicineForm((p) => ({ ...p, category: e.target.value }))}
                      placeholder="obat_luar / analgesik"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="med-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Obat / Alat P3K
                  </label>
                  <Input
                    id="med-name"
                    required
                    value={medicineForm.name}
                    onChange={(e) => setMedicineForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Paracetamol 500mg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="med-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                      Stok
                    </label>
                    <Input
                      id="med-stock"
                      type="number"
                      min={0}
                      required
                      value={medicineForm.stock_qty}
                      onChange={(e) => setMedicineForm((p) => ({ ...p, stock_qty: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="med-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                      Satuan
                    </label>
                    <Input
                      id="med-unit"
                      value={medicineForm.unit}
                      onChange={(e) => setMedicineForm((p) => ({ ...p, unit: e.target.value }))}
                      placeholder="tablet / botol / box"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="med-expired" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Kedaluwarsa
                  </label>
                  <Input
                    id="med-expired"
                    type="date"
                    value={medicineForm.expired_date}
                    onChange={(e) => setMedicineForm((p) => ({ ...p, expired_date: e.target.value }))}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Status otomatis menjadi menipis jika stok ≤ 5 dan kedaluwarsa jika melewati tanggal ini.
                  </p>
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Obat' : 'Tambah ke Inventaris'}
                </Button>
              </form>
            )}

            {effectiveSlug === 'rujukan-kesehatan' && (
              <form onSubmit={(e) => void handleSubmitReferral(e)} className="space-y-3">
                <div>
                  <label htmlFor="ref-student" className="block text-xs font-semibold text-slate-700 mb-1">
                    Siswa
                  </label>
                  <select
                    id="ref-student"
                    value={referralForm.student_id}
                    onChange={(e) => setReferralForm((p) => ({ ...p, student_id: e.target.value }))}
                    disabled={Boolean(editingId)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedReferralStudent?.emergency_contact && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                    Kontak wali ({selectedReferralStudent.guardian_name ?? 'Wali'}):{' '}
                    <span className="font-semibold">{selectedReferralStudent.emergency_contact}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="ref-date" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Rujukan
                    </label>
                    <Input
                      id="ref-date"
                      type="date"
                      required
                      value={referralForm.referral_date}
                      onChange={(e) => setReferralForm((p) => ({ ...p, referral_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="ref-status" className="block text-xs font-semibold text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      id="ref-status"
                      value={referralForm.status}
                      onChange={(e) =>
                        setReferralForm((p) => ({
                          ...p,
                          status: e.target.value as 'dirujuk' | 'selesai',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                    >
                      <option value="dirujuk">Dirujuk (Aktif)</option>
                      <option value="selesai">Selesai</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="ref-facility" className="block text-xs font-semibold text-slate-700 mb-1">
                    Faskes / Rumah Sakit Tujuan
                  </label>
                  <Input
                    id="ref-facility"
                    required
                    value={referralForm.destination_facility}
                    onChange={(e) => setReferralForm((p) => ({ ...p, destination_facility: e.target.value }))}
                    placeholder="Puskesmas Klojen / RS Saiful Anwar"
                  />
                </div>
                <div>
                  <label htmlFor="ref-accompanied" className="block text-xs font-semibold text-slate-700 mb-1">
                    Pendamping Sekolah
                  </label>
                  <Input
                    id="ref-accompanied"
                    value={referralForm.accompanied_by}
                    onChange={(e) => setReferralForm((p) => ({ ...p, accompanied_by: e.target.value }))}
                    placeholder="Nama pembina UKS / guru piket"
                  />
                </div>
                <div>
                  <label htmlFor="ref-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                    Alasan / Ringkasan Medis (Terenkripsi)
                  </label>
                  <Textarea
                    id="ref-reason"
                    rows={2}
                    value={referralForm.reason}
                    onChange={(e) => setReferralForm((p) => ({ ...p, reason: e.target.value }))}
                    placeholder="Indikasi perlu penanganan medis lanjutan..."
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {editingId ? 'Simpan Perubahan Rujukan' : 'Terbitkan Rujukan Kesehatan'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Data List Panel */}
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Daftar {activeMeta.title}</CardTitle>
                <CardDescription className="text-xs">
                  Cari berdasarkan siswa, NIS, faskes, atau nama obat serta filter status.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <Input
                    aria-label="Cari data UKS"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari data..."
                    className="pl-8 h-8 w-44 text-xs"
                  />
                </div>
                {(effectiveSlug === 'kunjungan-uks' || effectiveSlug === 'kondisi-darurat') && (
                  <select
                    aria-label="Filter status kunjungan"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="">Semua Status</option>
                    <option value="ditangani">Ditangani</option>
                    <option value="dirujuk">Dirujuk</option>
                    <option value="pulang">Pulang</option>
                  </select>
                )}
                {effectiveSlug === 'inventaris-obat' && (
                  <select
                    aria-label="Filter status obat"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="">Semua Status</option>
                    <option value="tersedia">Tersedia</option>
                    <option value="menipis">Stok Menipis</option>
                    <option value="kedaluwarsa">Kedaluwarsa</option>
                  </select>
                )}
                {effectiveSlug === 'rujukan-kesehatan' && (
                  <select
                    aria-label="Filter status rujukan"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="">Semua Status</option>
                    <option value="dirujuk">Dirujuk</option>
                    <option value="selesai">Selesai</option>
                  </select>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {isLoading ? (
              <div className="space-y-2 py-4" aria-label="Memuat data UKS">
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : effectiveSlug === 'data-kesehatan-siswa' ? (
              profiles.length === 0 ? (
                <EmptyState
                  icon={HeartPulse}
                  title="Belum Ada Profil Kesehatan"
                  description="Tambahkan data golongan darah, alergi, dan kontak darurat siswa menggunakan formulir di samping."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Siswa</th>
                        <th className="py-2 pr-3 font-semibold">Gol. Darah &amp; Fisik</th>
                        <th className="py-2 pr-3 font-semibold">Alergi / Riwayat</th>
                        <th className="py-2 pr-3 font-semibold">Kontak Darurat</th>
                        <th className="py-2 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profiles.map((item) => {
                        const studentLabel = getStudentDisplay(item.student_id, item.student, students);
                        const bmi = calculateBmiInfo(item.height_cm, item.weight_kg);
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{studentLabel}</td>
                            <td className="py-2.5 pr-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline">{item.blood_type || '-'}</Badge>
                                <span className="text-slate-600">
                                  {item.height_cm ?? '-'} cm / {item.weight_kg ?? '-'} kg
                                </span>
                                {bmi && <Badge variant={bmi.variant}>IMT {bmi.bmi}</Badge>}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">
                              <p>{item.allergies_enc || 'Tidak ada catatan alergi'}</p>
                              {item.medical_history_enc && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{item.medical_history_enc}</p>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">{item.emergency_contact || '-'}</td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit profil ${studentLabel}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setProfileForm({
                                    student_id: item.student_id,
                                    blood_type: item.blood_type ?? '',
                                    height_cm: item.height_cm ? String(item.height_cm) : '',
                                    weight_kg: item.weight_kg ? String(item.weight_kg) : '',
                                    allergies: item.allergies_enc ?? '',
                                    medical_history: item.medical_history_enc ?? '',
                                    emergency_contact: item.emergency_contact ?? '',
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus profil ${studentLabel}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Profil Kesehatan', studentLabel, async () => {
                                    await uksApi.deleteHealthProfile(item.id);
                                    toast.success('Profil kesehatan siswa berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : effectiveSlug === 'pemeriksaan-berkala' ? (
              periodicChecks.length === 0 ? (
                <EmptyState
                  icon={Stethoscope}
                  title="Belum Ada Pemeriksaan Berkala"
                  description="Catat hasil skrining berkala TB/BB, mata, dan kesehatan gigi siswa di formulir sebelah kiri."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Tanggal</th>
                        <th className="py-2 pr-3 font-semibold">Siswa</th>
                        <th className="py-2 pr-3 font-semibold">TB / BB &amp; IMT</th>
                        <th className="py-2 pr-3 font-semibold">Mata &amp; Gigi</th>
                        <th className="py-2 pr-3 font-semibold">Pemeriksa</th>
                        <th className="py-2 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {periodicChecks.map((item) => {
                        const studentLabel = getStudentDisplay(item.student_id, item.student, students);
                        const bmi = calculateBmiInfo(item.height_cm, item.weight_kg);
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700">{item.check_date}</td>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{studentLabel}</td>
                            <td className="py-2.5 pr-3">
                              <span>
                                {item.height_cm ?? '-'} cm / {item.weight_kg ?? '-'} kg
                              </span>
                              {bmi && (
                                <Badge variant={bmi.variant} className="ml-1.5">
                                  IMT {bmi.bmi} ({bmi.category})
                                </Badge>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">
                              <p>Mata: {item.vision_status || '-'}</p>
                              <p className="text-[11px] text-slate-500">Gigi: {item.dental_status || '-'}</p>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">{item.examiner_name || '-'}</td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit pemeriksaan ${studentLabel}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setCheckForm({
                                    student_id: item.student_id,
                                    check_date: item.check_date.slice(0, 10),
                                    height_cm: item.height_cm ? String(item.height_cm) : '',
                                    weight_kg: item.weight_kg ? String(item.weight_kg) : '',
                                    vision_status: item.vision_status ?? '',
                                    dental_status: item.dental_status ?? '',
                                    examiner_name: item.examiner_name ?? '',
                                    notes: item.notes_enc ?? '',
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus pemeriksaan ${studentLabel}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Catatan Pemeriksaan', studentLabel, async () => {
                                    await uksApi.deletePeriodicCheck(item.id);
                                    toast.success('Catatan pemeriksaan berkala berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : effectiveSlug === 'kunjungan-uks' || effectiveSlug === 'kondisi-darurat' ? (
              visits.length === 0 ? (
                <EmptyState
                  icon={effectiveSlug === 'kondisi-darurat' ? ShieldAlert : ClipboardList}
                  title={
                    effectiveSlug === 'kondisi-darurat'
                      ? 'Belum Ada Insiden Darurat'
                      : 'Belum Ada Kunjungan UKS'
                  }
                  description="Catat kunjungan atau insiden kesehatan siswa agar rekam tindakan dan pemakaian obat terekam rapi."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Tanggal</th>
                        <th className="py-2 pr-3 font-semibold">Siswa</th>
                        <th className="py-2 pr-3 font-semibold">Keluhan &amp; Tindakan</th>
                        <th className="py-2 pr-3 font-semibold">Obat / Petugas</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visits.map((item) => {
                        const studentLabel = getStudentDisplay(item.student_id, item.student, students);
                        const statusVariant =
                          item.status === 'ditangani'
                            ? 'success'
                            : item.status === 'dirujuk'
                              ? 'warning'
                              : 'info';
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700">{item.visit_date}</td>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{studentLabel}</td>
                            <td className="py-2.5 pr-3 text-slate-700">
                              <p>{item.complaint_enc || '-'}</p>
                              {item.treatment_enc && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{item.treatment_enc}</p>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">
                              <p>{item.medicine_given || '-'}</p>
                              <p className="text-[11px] text-slate-500">{item.officer_name || '-'}</p>
                            </td>
                            <td className="py-2.5 pr-3">
                              <Badge variant={statusVariant}>{item.status}</Badge>
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit kunjungan ${studentLabel}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setVisitForm({
                                    student_id: item.student_id,
                                    visit_date: item.visit_date.slice(0, 10),
                                    complaint: item.complaint_enc ?? '',
                                    treatment: item.treatment_enc ?? '',
                                    medicine_id: '',
                                    medicine_given: item.medicine_given ?? '',
                                    officer_name: item.officer_name ?? '',
                                    status: item.status,
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus kunjungan ${studentLabel}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Catatan Kunjungan', studentLabel, async () => {
                                    await uksApi.deleteVisit(item.id);
                                    toast.success('Catatan kunjungan UKS berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : effectiveSlug === 'inventaris-obat' ? (
              medicines.length === 0 ? (
                <EmptyState
                  icon={Pill}
                  title="Belum Ada Inventaris Obat"
                  description="Tambahkan stok obat dan peralatan P3K UKS agar pemakaian saat kunjungan dapat dipantau otomatis."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Kode &amp; Nama</th>
                        <th className="py-2 pr-3 font-semibold">Kategori</th>
                        <th className="py-2 pr-3 font-semibold">Stok</th>
                        <th className="py-2 pr-3 font-semibold">Kedaluwarsa</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {medicines.map((item) => {
                        const statusVariant =
                          item.status === 'tersedia'
                            ? 'success'
                            : item.status === 'menipis'
                              ? 'warning'
                              : 'danger';
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-slate-900">{item.name}</p>
                              <p className="text-[11px] text-slate-500">{item.medicine_code}</p>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">{item.category}</td>
                            <td className="py-2.5 pr-3 font-medium">
                              <span className={item.stock_qty <= 5 ? 'text-amber-700 font-bold' : 'text-slate-900'}>
                                {item.stock_qty} {item.unit}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">{item.expired_date || '-'}</td>
                            <td className="py-2.5 pr-3">
                              <Badge variant={statusVariant}>{item.status}</Badge>
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit obat ${item.name}`}
                                onClick={() => {
                                  setEditingId(item.id);
                                  setMedicineForm({
                                    medicine_code: item.medicine_code,
                                    name: item.name,
                                    category: item.category,
                                    stock_qty: String(item.stock_qty),
                                    unit: item.unit,
                                    expired_date: item.expired_date ? item.expired_date.slice(0, 10) : '',
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus obat ${item.name}`}
                                onClick={() =>
                                  openConfirmDelete('Hapus Obat Inventaris', `${item.medicine_code} · ${item.name}`, async () => {
                                    await uksApi.deleteMedicine(item.id);
                                    toast.success('Data obat UKS berhasil dihapus.');
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : referrals.length === 0 ? (
              <EmptyState
                icon={Hospital}
                title="Belum Ada Rujukan Kesehatan"
                description="Terbitkan rujukan ke Puskesmas atau Rumah Sakit apabila siswa memerlukan penanganan medis lanjutan."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Tanggal</th>
                      <th className="py-2 pr-3 font-semibold">Siswa</th>
                      <th className="py-2 pr-3 font-semibold">Faskes Tujuan</th>
                      <th className="py-2 pr-3 font-semibold">Alasan &amp; Pendamping</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {referrals.map((item) => {
                      const studentLabel = getStudentDisplay(item.student_id, item.student, students);
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700">{item.referral_date}</td>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">{studentLabel}</td>
                          <td className="py-2.5 pr-3 font-medium text-slate-800">{item.destination_facility}</td>
                          <td className="py-2.5 pr-3 text-slate-700">
                            <p>{item.reason_enc || '-'}</p>
                            {item.accompanied_by && (
                              <p className="text-[11px] text-slate-500 mt-0.5">Pendamping: {item.accompanied_by}</p>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant={item.status === 'selesai' ? 'success' : 'warning'}>{item.status}</Badge>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                            {item.status === 'dirujuk' && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Tandai selesai rujukan ${studentLabel}`}
                                onClick={() => void handleMarkReferralComplete(item)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                                Selesai
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit rujukan ${studentLabel}`}
                              onClick={() => {
                                setEditingId(item.id);
                                setReferralForm({
                                  student_id: item.student_id,
                                  referral_date: item.referral_date.slice(0, 10),
                                  destination_facility: item.destination_facility,
                                  reason: item.reason_enc ?? '',
                                  accompanied_by: item.accompanied_by ?? '',
                                  status: item.status,
                                });
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Hapus rujukan ${studentLabel}`}
                              onClick={() =>
                                openConfirmDelete('Hapus Rujukan Kesehatan', `${studentLabel} → ${item.destination_facility}`, async () => {
                                  await uksApi.deleteReferral(item.id);
                                  toast.success('Catatan rujukan kesehatan berhasil dihapus.');
                                })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {summary && (summary.medicines_low_stock > 0 || summary.medicines_expired_or_soon > 0) && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
          <span>
            Peringatan inventaris: {summary.medicines_low_stock} obat stok menipis dan{' '}
            {summary.medicines_expired_or_soon} obat kedaluwarsa/mendekati kedaluwarsa.
          </span>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => void handleConfirmExecute()}
        title={confirmState.title}
        description={confirmState.description}
        affectedItemName={confirmState.affectedItemName}
        confirmLabel="Hapus Permanen"
        variant="danger"
        isLoading={isConfirmLoading}
      />
    </div>
  );
}

export function UksSubmoduleWorkspace({ submoduleSlug }: UksSubmoduleWorkspaceProps) {
  return (
    <PermissionGate
      permission="uks.manage"
      fallback={
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
          <Lock className="mx-auto h-6 w-6 text-rose-600 mb-2" />
          <h2 className="text-sm font-bold text-slate-900">Akses Modul UKS Dibatasi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Anda memerlukan izin operasional UKS (`uks.manage`) untuk mengelola data kesehatan siswa.
          </p>
        </div>
      }
    >
      <UksSubmoduleWorkspaceContent submoduleSlug={submoduleSlug} />
    </PermissionGate>
  );
}
