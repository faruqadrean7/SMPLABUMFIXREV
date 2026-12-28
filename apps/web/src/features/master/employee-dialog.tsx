'use client';

import React, { useEffect, useState } from 'react';
import {
  EmployeeCareerHistoryRow,
  EmployeeCertificationRow,
  EmployeeDetailPayload,
  EmployeeEducationRow,
  EmployeeFamilyMemberRow,
  EmployeeFormValues,
} from '@/features/master/employees-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Save, Trash2, UserPlus, X } from 'lucide-react';

export interface EmployeeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: EmployeeFormValues) => Promise<void>;
  initialData?: EmployeeDetailPayload | null;
  isLoading?: boolean;
}

type EmployeeTab =
  | 'identity'
  | 'address'
  | 'employment'
  | 'finance'
  | 'education'
  | 'sk_family';

const DEFAULT_TIERS: EmployeeCareerHistoryRow[] = [
  { tier_order: 1, tier_name: '1. Guru / Pegawai Kontrak', sk_number: '', sk_date: '', issuing_institution: '', approving_official: '', is_active_tier: false, document_url: '' },
  { tier_order: 2, tier_name: '2. Guru / Pegawai CGTT / CPTT', sk_number: '', sk_date: '', issuing_institution: '', approving_official: '', is_active_tier: false, document_url: '' },
  { tier_order: 3, tier_name: '3. Guru / Pegawai GTT / PTT', sk_number: '', sk_date: '', issuing_institution: '', approving_official: '', is_active_tier: false, document_url: '' },
  { tier_order: 4, tier_name: '4. Guru / Pegawai CGT / CPT', sk_number: '', sk_date: '', issuing_institution: '', approving_official: '', is_active_tier: false, document_url: '' },
  { tier_order: 5, tier_name: '5. Guru / Pegawai GT / PT (Tetap)', sk_number: '', sk_date: '', issuing_institution: '', approving_official: '', is_active_tier: false, document_url: '' },
];

const emptyDefaults = (): EmployeeFormValues => ({
  employee_category: 'guru_kepsek',
  full_name: '',
  ktp_name: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  religion: 'Islam',
  mother_name: '',
  nik: '',
  kk_number: '',
  marital_status: 'Menikah',
  children_count: 0,
  spouse_name: '',
  spouse_nip: '',
  spouse_occupation: '',
  spouse_nik: '',
  spouse_birth_info: '',
  spouse_phone: '',
  ktp_address: '',
  ktp_rt_rw: '',
  ktp_dusun: '',
  ktp_village: '',
  ktp_district: '',
  ktp_city: '',
  ktp_province: 'Jawa Timur',
  ktp_postal_code: '',
  domicile_address: '',
  domicile_rt_rw: '',
  domicile_dusun: '',
  domicile_village: '',
  domicile_district: '',
  domicile_city: 'Kota Malang',
  domicile_province: 'Jawa Timur',
  domicile_postal_code: '',
  phone: '',
  home_phone: '',
  email: '',
  bank_name: '',
  bank_account_holder: '',
  bank_account_no: '',
  work_location: '',
  tax_name: '',
  npwp: '',
  bpjs_kesehatan: '',
  bpjs_ketenagakerjaan: '',
  height_cm: '',
  weight_kg: '',
  nip: '',
  niy_nigk: '',
  nuptk: '',
  nrg: '',
  rank_grade: '',
  rank_sk_number: '',
  rank_sk_date: '',
  rank_issuer: '',
  rank_signer: '',
  status_dapodik: '',
  status_upt: 'GT/PT',
  latest_education: 'S1',
  job_title: '',
  tmt_entry: '',
  is_certified: false,
  has_principal_license: false,
  nukks_number: '',
  lab_skill: '',
  abk_skill: '',
  braille_skill: 'Tidak',
  sign_language_skill: 'Tidak',
  additional_duties: [],
  document_links: {},
  is_active: true,
  educations: [],
  career_histories: DEFAULT_TIERS.map((t) => ({ ...t })),
  certifications: [],
  family_members: [],
});

function toNullInt(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? null : n;
}

function toNullStr(v: string | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  const s = v.trim();
  return s === '' ? null : s;
}

export function EmployeeDialog({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading = false,
}: EmployeeDialogProps) {
  const isEditing = !!initialData;
  const [activeTab, setActiveTab] = useState<EmployeeTab>('identity');
  const [form, setForm] = useState<EmployeeFormValues>(emptyDefaults());
  const [dutiesText, setDutiesText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setActiveTab('identity');
    setFormError(null);
    if (initialData) {
      const mergedCareers = DEFAULT_TIERS.map((tier) => {
        const found = initialData.career_histories?.find((c) => c.tier_order === tier.tier_order);
        return found ? { ...tier, ...found } : { ...tier };
      });
      setForm({
        ...emptyDefaults(),
        ...initialData,
        birth_date: initialData.birth_date ? String(initialData.birth_date).slice(0, 10) : '',
        tmt_entry: initialData.tmt_entry ? String(initialData.tmt_entry).slice(0, 10) : '',
        rank_sk_date: initialData.rank_sk_date ? String(initialData.rank_sk_date).slice(0, 10) : '',
        height_cm: initialData.height_cm ?? '',
        weight_kg: initialData.weight_kg ?? '',
        children_count: initialData.children_count ?? 0,
        educations: initialData.educations ?? [],
        career_histories: mergedCareers,
        certifications: initialData.certifications ?? [],
        family_members: initialData.family_members ?? [],
        document_links: initialData.document_links ?? {},
      });
      setDutiesText((initialData.additional_duties ?? []).join(', '));
    } else {
      setForm(emptyDefaults());
      setDutiesText('');
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const setField = <K extends keyof EmployeeFormValues>(key: K, val: EmployeeFormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleCopyKtpToDomicile = () => {
    setForm((prev) => ({
      ...prev,
      domicile_address: prev.ktp_address,
      domicile_rt_rw: prev.ktp_rt_rw,
      domicile_dusun: prev.ktp_dusun,
      domicile_village: prev.ktp_village,
      domicile_district: prev.ktp_district,
      domicile_city: prev.ktp_city,
      domicile_province: prev.ktp_province,
      domicile_postal_code: prev.ktp_postal_code,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.full_name.trim()) {
      setFormError('Nama lengkap pegawai wajib diisi.');
      setActiveTab('identity');
      return;
    }

    const cleanNik = (form.nik ?? '').replace(/\D/g, '');
    if (form.nik && form.nik.trim() !== '' && !/^[0-9]{16}$/.test(cleanNik)) {
      setFormError('NIK pegawai harus berupa 16 digit angka.');
      setActiveTab('identity');
      return;
    }

    const payload: EmployeeFormValues = {
      ...form,
      full_name: form.full_name.trim(),
      ktp_name: toNullStr(form.ktp_name),
      birth_place: toNullStr(form.birth_place),
      birth_date: toNullStr(form.birth_date),
      religion: toNullStr(form.religion),
      mother_name: toNullStr(form.mother_name),
      nik: cleanNik !== '' ? cleanNik : null,
      kk_number: toNullStr(form.kk_number),
      marital_status: toNullStr(form.marital_status),
      children_count: toNullInt(form.children_count) ?? 0,
      spouse_name: toNullStr(form.spouse_name),
      spouse_nip: toNullStr(form.spouse_nip),
      spouse_occupation: toNullStr(form.spouse_occupation),
      spouse_nik: toNullStr(form.spouse_nik),
      spouse_birth_info: toNullStr(form.spouse_birth_info),
      spouse_phone: toNullStr(form.spouse_phone),
      ktp_address: toNullStr(form.ktp_address),
      ktp_rt_rw: toNullStr(form.ktp_rt_rw),
      ktp_dusun: toNullStr(form.ktp_dusun),
      ktp_village: toNullStr(form.ktp_village),
      ktp_district: toNullStr(form.ktp_district),
      ktp_city: toNullStr(form.ktp_city),
      ktp_province: toNullStr(form.ktp_province),
      ktp_postal_code: toNullStr(form.ktp_postal_code),
      domicile_address: toNullStr(form.domicile_address),
      domicile_rt_rw: toNullStr(form.domicile_rt_rw),
      domicile_dusun: toNullStr(form.domicile_dusun),
      domicile_village: toNullStr(form.domicile_village),
      domicile_district: toNullStr(form.domicile_district),
      domicile_city: toNullStr(form.domicile_city),
      domicile_province: toNullStr(form.domicile_province),
      domicile_postal_code: toNullStr(form.domicile_postal_code),
      phone: toNullStr(form.phone),
      home_phone: toNullStr(form.home_phone),
      email: toNullStr(form.email),
      bank_name: toNullStr(form.bank_name),
      bank_account_holder: toNullStr(form.bank_account_holder),
      bank_account_no: toNullStr(form.bank_account_no),
      work_location: toNullStr(form.work_location),
      tax_name: toNullStr(form.tax_name),
      npwp: toNullStr(form.npwp),
      bpjs_kesehatan: toNullStr(form.bpjs_kesehatan),
      bpjs_ketenagakerjaan: toNullStr(form.bpjs_ketenagakerjaan),
      height_cm: toNullInt(form.height_cm),
      weight_kg: toNullInt(form.weight_kg),
      nip: toNullStr(form.nip),
      niy_nigk: toNullStr(form.niy_nigk),
      nuptk: toNullStr(form.nuptk),
      nrg: toNullStr(form.nrg),
      rank_grade: toNullStr(form.rank_grade),
      rank_sk_number: toNullStr(form.rank_sk_number),
      rank_sk_date: toNullStr(form.rank_sk_date),
      rank_issuer: toNullStr(form.rank_issuer),
      rank_signer: toNullStr(form.rank_signer),
      status_dapodik: toNullStr(form.status_dapodik),
      status_upt: toNullStr(form.status_upt),
      latest_education: toNullStr(form.latest_education),
      job_title: toNullStr(form.job_title),
      tmt_entry: toNullStr(form.tmt_entry),
      nukks_number: toNullStr(form.nukks_number),
      lab_skill: toNullStr(form.lab_skill),
      abk_skill: toNullStr(form.abk_skill),
      braille_skill: toNullStr(form.braille_skill),
      sign_language_skill: toNullStr(form.sign_language_skill),
      additional_duties: dutiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      educations: (form.educations ?? [])
        .filter((ed) => ed.institution_name.trim() !== '')
        .map((ed, idx) => ({
          ...ed,
          entry_year: toNullStr(ed.entry_year),
          graduation_year: toNullStr(ed.graduation_year),
          front_title: toNullStr(ed.front_title),
          back_title: toNullStr(ed.back_title),
          document_url: toNullStr(ed.document_url),
          sort_order: idx + 1,
        })),
      career_histories: (form.career_histories ?? []).map((ch) => ({
        ...ch,
        sk_number: toNullStr(ch.sk_number),
        sk_date: toNullStr(ch.sk_date),
        issuing_institution: toNullStr(ch.issuing_institution),
        approving_official: toNullStr(ch.approving_official),
        document_url: toNullStr(ch.document_url),
      })),
      certifications: (form.certifications ?? [])
        .filter((c) => c.certification_type.trim() !== '' || (c.study_field ?? '').trim() !== '')
        .map((c) => ({
          ...c,
          study_field: toNullStr(c.study_field),
          certificate_number: toNullStr(c.certificate_number),
          nrg: toNullStr(c.nrg),
          participant_number: toNullStr(c.participant_number),
          issuing_institution: toNullStr(c.issuing_institution),
          valid_from: toNullStr(c.valid_from),
          valid_until: toNullStr(c.valid_until),
          qualification: toNullStr(c.qualification),
          document_url: toNullStr(c.document_url),
        })),
      family_members: (form.family_members ?? [])
        .filter((fm) => fm.full_name.trim() !== '')
        .map((fm, idx) => ({
          ...fm,
          child_order: fm.child_order ?? idx + 1,
          relationship: toNullStr(fm.relationship) || 'Anak Kandung',
          education_level: toNullStr(fm.education_level),
          nik: toNullStr(fm.nik),
          nisn: toNullStr(fm.nisn),
          birth_place: toNullStr(fm.birth_place),
          birth_date: toNullStr(fm.birth_date),
          occupation: toNullStr(fm.occupation),
          parent_name: toNullStr(fm.parent_name),
          document_url: toNullStr(fm.document_url),
        })),
    };

    try {
      setSubmitting(true);
      await onSubmit(payload);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data pegawai.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = isLoading || submitting;

  const updateEdu = (idx: number, patch: Partial<EmployeeEducationRow>) => {
    const next = [...(form.educations ?? [])];
    next[idx] = { ...next[idx], ...patch };
    setField('educations', next);
  };

  const updateCareer = (tierOrder: number, patch: Partial<EmployeeCareerHistoryRow>) => {
    const next = (form.career_histories ?? []).map((c) =>
      c.tier_order === tierOrder
        ? { ...c, ...patch }
        : patch.is_active_tier
        ? { ...c, is_active_tier: false }
        : c
    );
    setField('career_histories', next);
  };

  const updateCert = (idx: number, patch: Partial<EmployeeCertificationRow>) => {
    const next = [...(form.certifications ?? [])];
    next[idx] = { ...next[idx], ...patch };
    setField('certifications', next);
  };

  const updateFamily = (idx: number, patch: Partial<EmployeeFamilyMemberRow>) => {
    const next = [...(form.family_members ?? [])];
    next[idx] = { ...next[idx], ...patch };
    setField('family_members', next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-4xl rounded-xl bg-white p-6 shadow-elevated border border-slate-200 my-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">
              {isEditing ? <Save className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? 'Perbarui Buku Induk Pegawai' : 'Tambah Data Pegawai Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                Formulir terpadu sesuai kolom Spreadsheet Master Pegawai, Form 1–4, dan Sheet Keluarga/Bank.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 6 Tab Navigasi */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {[
            { id: 'identity', label: '1. Identitas & Keluarga' },
            { id: 'address', label: '2. Alamat KTP & Domisili' },
            { id: 'employment', label: '3. Kepegawaian & Keahlian' },
            { id: 'finance', label: '4. Kontak, Bank & Dokumen' },
            { id: 'education', label: '5. Pendidikan & Sertifikasi' },
            { id: 'sk_family', label: '6. SK 5 Tingkat & Anak' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as EmployeeTab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {formError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* TAB 1: IDENTITAS & KELUARGA */}
          {activeTab === 'identity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Pegawai <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={form.employee_category}
                    onChange={(e) => setField('employee_category', e.target.value as EmployeeFormValues['employee_category'])}
                    className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs"
                    disabled={disabled}
                  >
                    <option value="guru_kepsek">Guru &amp; Kepala Sekolah</option>
                    <option value="ktu">Kepala Tata Usaha (KTU)</option>
                    <option value="tendik">Pegawai Non Guru / Tendik</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap &amp; Gelar <span className="text-red-600">*</span>
                  </label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => setField('full_name', e.target.value)}
                    placeholder="Contoh: Dra. Siti Rahmawati, M.Pd."
                    className="h-9 text-xs"
                    disabled={disabled}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sesuai KTP (Tanpa Gelar)</label>
                  <Input value={form.ktp_name ?? ''} onChange={(e) => setField('ktp_name', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIK (16 Digit)</label>
                  <Input value={form.nik ?? ''} maxLength={16} onChange={(e) => setField('nik', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor KK</label>
                  <Input value={form.kk_number ?? ''} onChange={(e) => setField('kk_number', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select value={form.gender ?? 'L'} onChange={(e) => setField('gender', e.target.value as 'L' | 'P')} className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs" disabled={disabled}>
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Lahir</label>
                  <Input value={form.birth_place ?? ''} onChange={(e) => setField('birth_place', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                  <Input type="date" value={form.birth_date ?? ''} onChange={(e) => setField('birth_date', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agama</label>
                  <Input value={form.religion ?? ''} onChange={(e) => setField('religion', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Ibu Kandung</label>
                  <Input value={form.mother_name ?? ''} onChange={(e) => setField('mother_name', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pernikahan</label>
                  <select value={form.marital_status ?? ''} onChange={(e) => setField('marital_status', e.target.value)} className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs" disabled={disabled}>
                    <option value="">Pilih Status</option>
                    <option value="Belum Menikah">Belum Menikah</option>
                    <option value="Menikah">Menikah / Kawin</option>
                    <option value="Cerai Hidup">Cerai Hidup</option>
                    <option value="Cerai Mati">Cerai Mati</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah Anak</label>
                  <Input type="number" min={0} value={form.children_count ?? 0} onChange={(e) => setField('children_count', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                <p className="text-xs font-bold text-slate-800">Data Suami / Istri (Sheet Keluarga)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nama Suami / Istri</label>
                    <Input value={form.spouse_name ?? ''} onChange={(e) => setField('spouse_name', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">NIK Pasangan</label>
                    <Input value={form.spouse_nik ?? ''} onChange={(e) => setField('spouse_nik', e.target.value)} className="h-8 text-xs font-mono bg-white" disabled={disabled} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">NIP Pasangan (Bila PNS/ASN)</label>
                    <Input value={form.spouse_nip ?? ''} onChange={(e) => setField('spouse_nip', e.target.value)} className="h-8 text-xs font-mono bg-white" disabled={disabled} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pekerjaan Pasangan</label>
                    <Input value={form.spouse_occupation ?? ''} onChange={(e) => setField('spouse_occupation', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">TTL Pasangan</label>
                    <Input value={form.spouse_birth_info ?? ''} placeholder="Malang, 12/04/1982" onChange={(e) => setField('spouse_birth_info', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">No. HP Pasangan</label>
                    <Input value={form.spouse_phone ?? ''} onChange={(e) => setField('spouse_phone', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ALAMAT KTP & DOMISILI */}
          {activeTab === 'address' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                <p className="text-xs font-bold text-slate-800">Alamat Sesuai KTP (Form 2 Kependudukan)</p>
                <Input value={form.ktp_address ?? ''} placeholder="Jalan / Nomor Rumah sesuai KTP" onChange={(e) => setField('ktp_address', e.target.value)} className="h-9 text-xs bg-white" disabled={disabled} />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <Input value={form.ktp_rt_rw ?? ''} placeholder="RT / RW (001/002)" onChange={(e) => setField('ktp_rt_rw', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_dusun ?? ''} placeholder="Dusun / Lingkungan" onChange={(e) => setField('ktp_dusun', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_village ?? ''} placeholder="Kelurahan / Desa" onChange={(e) => setField('ktp_village', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_district ?? ''} placeholder="Kecamatan" onChange={(e) => setField('ktp_district', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_city ?? ''} placeholder="Kota / Kabupaten" onChange={(e) => setField('ktp_city', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_province ?? ''} placeholder="Provinsi" onChange={(e) => setField('ktp_province', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.ktp_postal_code ?? ''} placeholder="Kode Pos" onChange={(e) => setField('ktp_postal_code', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">Alamat Domisili Saat Ini</p>
                  <Button type="button" size="sm" variant="outline" onClick={handleCopyKtpToDomicile} className="h-7 text-[11px]">
                    Salin dari Alamat KTP
                  </Button>
                </div>
                <Input value={form.domicile_address ?? ''} placeholder="Jalan / Nomor Rumah domisili" onChange={(e) => setField('domicile_address', e.target.value)} className="h-9 text-xs bg-white" disabled={disabled} />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <Input value={form.domicile_rt_rw ?? ''} placeholder="RT / RW" onChange={(e) => setField('domicile_rt_rw', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_dusun ?? ''} placeholder="Dusun / Lingkungan" onChange={(e) => setField('domicile_dusun', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_village ?? ''} placeholder="Kelurahan / Desa" onChange={(e) => setField('domicile_village', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_district ?? ''} placeholder="Kecamatan" onChange={(e) => setField('domicile_district', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_city ?? ''} placeholder="Kota / Kabupaten" onChange={(e) => setField('domicile_city', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_province ?? ''} placeholder="Provinsi" onChange={(e) => setField('domicile_province', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.domicile_postal_code ?? ''} placeholder="Kode Pos" onChange={(e) => setField('domicile_postal_code', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KEPEGAWAIAN, SK & KEAHLIAN */}
          {activeTab === 'employment' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP (PNS)</label>
                  <Input value={form.nip ?? ''} onChange={(e) => setField('nip', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIY / NIGK</label>
                  <Input value={form.niy_nigk ?? ''} onChange={(e) => setField('niy_nigk', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NUPTK</label>
                  <Input value={form.nuptk ?? ''} onChange={(e) => setField('nuptk', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NRG</label>
                  <Input value={form.nrg ?? ''} onChange={(e) => setField('nrg', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan / Tugas Utama</label>
                  <Input value={form.job_title ?? ''} placeholder="Guru Matematika / Staf TU" onChange={(e) => setField('job_title', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Kepegawaian UPT</label>
                  <select value={form.status_upt ?? ''} onChange={(e) => setField('status_upt', e.target.value)} className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs" disabled={disabled}>
                    <option value="">Pilih Status UPT</option>
                    <option value="GT/PT">GT/PT (Tetap)</option>
                    <option value="GTT/PTT">GTT/PTT</option>
                    <option value="CGTT/CPTT">CGTT/CPTT</option>
                    <option value="CGT/CPT">CGT/CPT</option>
                    <option value="Kontrak">Kontrak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Dapodik</label>
                  <Input value={form.status_dapodik ?? ''} placeholder="GTY/PTY, Guru Honor Sekolah" onChange={(e) => setField('status_dapodik', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">TMT Masuk Kerja</label>
                  <Input type="date" value={form.tmt_entry ?? ''} onChange={(e) => setField('tmt_entry', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pendidikan Terakhir</label>
                  <select value={form.latest_education ?? ''} onChange={(e) => setField('latest_education', e.target.value)} className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs" disabled={disabled}>
                    <option value="SMP">SMP / Sederajat</option>
                    <option value="SMA">SMA / Sederajat</option>
                    <option value="D3">D3 / Diploma</option>
                    <option value="S1">S1 / Sarjana</option>
                    <option value="S2">S2 / Magister</option>
                    <option value="S3">S3 / Doktor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tugas Tambahan (Pisahkan Koma)</label>
                  <Input value={dutiesText} placeholder="Wali Kelas 7A, Pembina OSIS" onChange={(e) => setDutiesText(e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                <p className="text-xs font-bold text-slate-800">Kepangkatan / Golongan &amp; SK Penetapan</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input value={form.rank_grade ?? ''} placeholder="Pangkat / Golongan (Contoh: III/a)" onChange={(e) => setField('rank_grade', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.rank_sk_number ?? ''} placeholder="Nomor SK Pangkat/Golongan" onChange={(e) => setField('rank_sk_number', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input type="date" value={form.rank_sk_date ?? ''} onChange={(e) => setField('rank_sk_date', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.rank_issuer ?? ''} placeholder="Lembaga Penerbit SK" onChange={(e) => setField('rank_issuer', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.rank_signer ?? ''} placeholder="Pejabat Pengesah SK" onChange={(e) => setField('rank_signer', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                  <Input value={form.nukks_number ?? ''} placeholder="Nomor NUKKS (Bila Kepala Sekolah)" onChange={(e) => setField('nukks_number', e.target.value)} className="h-8 text-xs bg-white" disabled={disabled} />
                </div>
                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={Boolean(form.is_certified)} onChange={(e) => setField('is_certified', e.target.checked)} disabled={disabled} />
                    Sudah Sertifikasi Pendidik (Serdik)
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={Boolean(form.has_principal_license)} onChange={(e) => setField('has_principal_license', e.target.checked)} disabled={disabled} />
                    Memiliki Lisensi Kepala Sekolah
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={form.is_active !== false} onChange={(e) => setField('is_active', e.target.checked)} disabled={disabled} />
                    Pegawai Aktif
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Keahlian Lab</label>
                  <Input value={form.lab_skill ?? ''} placeholder="Lab IPA / Komputer" onChange={(e) => setField('lab_skill', e.target.value)} className="h-8 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Keahlian ABK / Inklusi</label>
                  <Input value={form.abk_skill ?? ''} onChange={(e) => setField('abk_skill', e.target.value)} className="h-8 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Keahlian Braille</label>
                  <Input value={form.braille_skill ?? ''} onChange={(e) => setField('braille_skill', e.target.value)} className="h-8 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bahasa Isyarat</label>
                  <Input value={form.sign_language_skill ?? ''} onChange={(e) => setField('sign_language_skill', e.target.value)} className="h-8 text-xs" disabled={disabled} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KONTAK, BANK & FINANSIAL */}
          {activeTab === 'finance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp</label>
                  <Input value={form.phone ?? ''} onChange={(e) => setField('phone', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon Rumah</label>
                  <Input value={form.home_phone ?? ''} onChange={(e) => setField('home_phone', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Resmi / Aktif</label>
                  <Input type="email" value={form.email ?? ''} onChange={(e) => setField('email', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Bank</label>
                  <Input value={form.bank_name ?? ''} placeholder="BRI / BCA / Bank Jatim" onChange={(e) => setField('bank_name', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Rekening</label>
                  <Input value={form.bank_account_no ?? ''} onChange={(e) => setField('bank_account_no', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Pemilik Rekening</label>
                  <Input value={form.bank_account_holder ?? ''} onChange={(e) => setField('bank_account_holder', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Wajib Pajak (Sesuai NPWP)</label>
                  <Input value={form.tax_name ?? ''} onChange={(e) => setField('tax_name', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi Kerja</label>
                  <Input value={form.work_location ?? ''} onChange={(e) => setField('work_location', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor NPWP</label>
                  <Input value={form.npwp ?? ''} onChange={(e) => setField('npwp', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor BPJS Kesehatan</label>
                  <Input value={form.bpjs_kesehatan ?? ''} onChange={(e) => setField('bpjs_kesehatan', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor BPJS Ketenagakerjaan</label>
                  <Input value={form.bpjs_ketenagakerjaan ?? ''} onChange={(e) => setField('bpjs_ketenagakerjaan', e.target.value)} className="h-9 text-xs font-mono" disabled={disabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tinggi Badan (cm)</label>
                  <Input type="number" value={form.height_cm ?? ''} onChange={(e) => setField('height_cm', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Berat Badan (kg)</label>
                  <Input type="number" value={form.weight_kg ?? ''} onChange={(e) => setField('weight_kg', e.target.value)} className="h-9 text-xs" disabled={disabled} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PENDIDIKAN (FORM 1) & SERTIFIKASI (FORM 4) */}
          {activeTab === 'education' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800">Riwayat Pendidikan Formal &amp; Profesi (Form 1)</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-[11px]"
                    onClick={() =>
                      setField('educations', [
                        ...(form.educations ?? []),
                        { level: 'Sarjana (S1)', institution_name: '', entry_year: '', graduation_year: '', front_title: '', back_title: '', document_url: '' },
                      ])
                    }
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tambah Jenjang</span>
                  </Button>
                </div>

                {(form.educations ?? []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic p-3 rounded border border-dashed">
                    Belum ada baris pendidikan. Klik &quot;Tambah Jenjang&quot; untuk mencatat SD/SMP/SMA/S1/S2/PPG.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(form.educations ?? []).map((ed, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={ed.level}
                            onChange={(e) => updateEdu(idx, { level: e.target.value })}
                            className="h-8 rounded border bg-white px-2 text-xs font-semibold"
                          >
                            <option value="SD / MI">SD / MI</option>
                            <option value="SMP / MTs">SMP / MTs</option>
                            <option value="SMA / SMK / MA">SMA / SMK / MA</option>
                            <option value="Diploma / D3">Diploma / D3</option>
                            <option value="Sarjana (S1)">Sarjana (S1)</option>
                            <option value="Magister (S2)">Magister (S2)</option>
                            <option value="Doktor (S3)">Doktor (S3)</option>
                            <option value="PPG">PPG</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setField('educations', (form.educations ?? []).filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 p-1"
                            title="Hapus baris"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input value={ed.institution_name} placeholder="Nama Sekolah / Universitas" onChange={(e) => updateEdu(idx, { institution_name: e.target.value })} className="h-8 text-xs bg-white sm:col-span-2" />
                          <Input value={ed.document_url ?? ''} placeholder="Tautan / URL Ijazah (Opsional)" onChange={(e) => updateEdu(idx, { document_url: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={ed.entry_year ?? ''} placeholder="Thn Masuk" onChange={(e) => updateEdu(idx, { entry_year: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={ed.graduation_year ?? ''} placeholder="Thn Lulus" onChange={(e) => updateEdu(idx, { graduation_year: e.target.value })} className="h-8 text-xs bg-white" />
                          <div className="grid grid-cols-2 gap-1.5">
                            <Input value={ed.front_title ?? ''} placeholder="Gelar Depan" onChange={(e) => updateEdu(idx, { front_title: e.target.value })} className="h-8 text-xs bg-white" />
                            <Input value={ed.back_title ?? ''} placeholder="Gelar Blkg" onChange={(e) => updateEdu(idx, { back_title: e.target.value })} className="h-8 text-xs bg-white" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800">Sertifikasi Pendidik / Profesi (Form 4)</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-[11px]"
                    onClick={() =>
                      setField('certifications', [
                        ...(form.certifications ?? []),
                        { certification_type: 'Sertifikasi Pendidik', study_field: '', certificate_number: '', nrg: '', participant_number: '', issuing_institution: '', valid_from: '', valid_until: '', qualification: '', document_url: '' },
                      ])
                    }
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tambah Sertifikasi</span>
                  </Button>
                </div>

                {(form.certifications ?? []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic p-3 rounded border border-dashed">
                    Belum ada riwayat sertifikasi tercatat.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(form.certifications ?? []).map((cert, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Input value={cert.certification_type} placeholder="Jenis Sertifikasi" onChange={(e) => updateCert(idx, { certification_type: e.target.value })} className="h-8 text-xs bg-white max-w-xs font-semibold" />
                          <button
                            type="button"
                            onClick={() => setField('certifications', (form.certifications ?? []).filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input value={cert.study_field ?? ''} placeholder="Bidang Studi / Mapel" onChange={(e) => updateCert(idx, { study_field: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.certificate_number ?? ''} placeholder="Nomor Sertifikat" onChange={(e) => updateCert(idx, { certificate_number: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.nrg ?? ''} placeholder="NRG" onChange={(e) => updateCert(idx, { nrg: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.participant_number ?? ''} placeholder="No. Peserta" onChange={(e) => updateCert(idx, { participant_number: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.issuing_institution ?? ''} placeholder="LPTK / Penerbit" onChange={(e) => updateCert(idx, { issuing_institution: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.qualification ?? ''} placeholder="Kualifikasi" onChange={(e) => updateCert(idx, { qualification: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input type="date" value={cert.valid_from ?? ''} onChange={(e) => updateCert(idx, { valid_from: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input type="date" value={cert.valid_until ?? ''} onChange={(e) => updateCert(idx, { valid_until: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={cert.document_url ?? ''} placeholder="URL Sertifikat" onChange={(e) => updateCert(idx, { document_url: e.target.value })} className="h-8 text-xs bg-white" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: RIWAYAT SK 5 TINGKATAN & ANAK/TANGGUNGAN */}
          {activeTab === 'sk_family' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-800">
                  Riwayat SK Kepegawaian Berjenjang 5 Tingkatan (Form 3)
                </p>
                {(form.career_histories ?? []).map((ch) => (
                  <div key={ch.tier_order} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{ch.tier_name}</span>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ch.is_active_tier)}
                          onChange={(e) => updateCareer(ch.tier_order, { is_active_tier: e.target.checked })}
                        />
                        Tingkat Aktif Saat Ini
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input value={ch.sk_number ?? ''} placeholder="Nomor SK" onChange={(e) => updateCareer(ch.tier_order, { sk_number: e.target.value })} className="h-8 text-xs bg-white font-mono" />
                      <Input type="date" value={ch.sk_date ?? ''} onChange={(e) => updateCareer(ch.tier_order, { sk_date: e.target.value })} className="h-8 text-xs bg-white" />
                      <Input value={ch.issuing_institution ?? ''} placeholder="Lembaga Penerbit" onChange={(e) => updateCareer(ch.tier_order, { issuing_institution: e.target.value })} className="h-8 text-xs bg-white" />
                      <Input value={ch.approving_official ?? ''} placeholder="Pejabat Pengesah" onChange={(e) => updateCareer(ch.tier_order, { approving_official: e.target.value })} className="h-8 text-xs bg-white sm:col-span-2" />
                      <Input value={ch.document_url ?? ''} placeholder="URL File SK" onChange={(e) => updateCareer(ch.tier_order, { document_url: e.target.value })} className="h-8 text-xs bg-white" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800">Data Anak &amp; Tanggungan Keluarga (Form 2)</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-[11px]"
                    onClick={() =>
                      setField('family_members', [
                        ...(form.family_members ?? []),
                        {
                          child_order: (form.family_members?.length ?? 0) + 1,
                          full_name: '',
                          relationship: 'Anak Kandung',
                          education_level: '',
                          nik: '',
                          nisn: '',
                          gender: 'L',
                          birth_place: '',
                          birth_date: '',
                          occupation: '',
                          parent_name: form.spouse_name ?? '',
                          document_url: '',
                        },
                      ])
                    }
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tambah Anak / Tanggungan</span>
                  </Button>
                </div>

                {(form.family_members ?? []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic p-3 rounded border border-dashed">
                    Belum ada data anak / tanggungan tercatat.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(form.family_members ?? []).map((fm, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">Anak / Anggota #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setField('family_members', (form.family_members ?? []).filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input value={fm.full_name} placeholder="Nama Lengkap" onChange={(e) => updateFamily(idx, { full_name: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={fm.relationship ?? ''} placeholder="Hubungan (Anak Kandung)" onChange={(e) => updateFamily(idx, { relationship: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={fm.education_level ?? ''} placeholder="Jenjang Sekolah / Kuliah" onChange={(e) => updateFamily(idx, { education_level: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={fm.nik ?? ''} placeholder="NIK" onChange={(e) => updateFamily(idx, { nik: e.target.value })} className="h-8 text-xs bg-white font-mono" />
                          <Input value={fm.nisn ?? ''} placeholder="NISN (Bila Ada)" onChange={(e) => updateFamily(idx, { nisn: e.target.value })} className="h-8 text-xs bg-white font-mono" />
                          <select value={fm.gender ?? 'L'} onChange={(e) => updateFamily(idx, { gender: e.target.value as 'L' | 'P' })} className="h-8 rounded border bg-white px-2 text-xs">
                            <option value="L">Laki-laki</option>
                            <option value="P">Perempuan</option>
                          </select>
                          <Input value={fm.birth_place ?? ''} placeholder="Tempat Lahir" onChange={(e) => updateFamily(idx, { birth_place: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input type="date" value={fm.birth_date ?? ''} onChange={(e) => updateFamily(idx, { birth_date: e.target.value })} className="h-8 text-xs bg-white" />
                          <Input value={fm.occupation ?? ''} placeholder="Pekerjaan / Pelajar" onChange={(e) => updateFamily(idx, { occupation: e.target.value })} className="h-8 text-xs bg-white" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={disabled}>
              Batal
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={disabled} disabled={disabled}>
              {isEditing ? 'Simpan Perubahan Pegawai' : 'Simpan Pegawai Baru'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
