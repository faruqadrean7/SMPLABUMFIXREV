'use client';

import React, { useEffect, useState } from 'react';
import { masterError } from './master-error';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { StudentFormValues, StudentItem } from '@/types/master';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, UserPlus, Save } from 'lucide-react';
import { ProfilePhotoUploader } from '@/components/ui/profile-photo-uploader';

const optStr = z.string().nullable().optional();

export const studentSchema = z.object({
  nis: z.string().trim().min(1, 'NIS wajib diisi').max(30, 'Maksimal 30 karakter'),
  nisn: z.string().trim().min(1, 'NISN wajib diisi').max(30, 'Maksimal 30 karakter'),
  nik: z.string().regex(/^[0-9]{16}$/, 'NIK harus berupa 16 digit angka'),
  kk_number: z.string().regex(/^([0-9]{16})?$/, 'Nomor KK harus 16 digit angka').nullable().optional(),
  akta_reg_no: optStr,
  full_name: z.string().trim().min(1, 'Nama lengkap siswa wajib diisi').max(200, 'Maksimal 200 karakter'),
  nickname: optStr,
  gender: z.enum(['L', 'P'], { required_error: 'Pilih jenis kelamin' }),
  birth_place: z.string().trim().min(1, 'Tempat lahir wajib diisi').max(100, 'Maksimal 100 karakter'),
  birth_date: z.string().trim().min(1, 'Tanggal lahir wajib diisi').refine(
    (val) => new Date(val + 'T00:00:00').getTime() < new Date().setHours(0, 0, 0, 0),
    'Tanggal lahir harus sebelum hari ini'
  ),
  religion: z.string().optional(),
  nationality: optStr,
  special_needs: optStr,
  whatsapp_number: optStr,
  phone: optStr,
  email: z.string().email('Alamat email tidak valid').or(z.literal('')).nullable().optional(),
  child_order: z.union([z.number(), z.string()]).nullable().optional(),
  siblings_count: z.union([z.number(), z.string()]).nullable().optional(),
  siblings_step_count: z.union([z.number(), z.string()]).nullable().optional(),
  siblings_foster_count: z.union([z.number(), z.string()]).nullable().optional(),
  blood_type: optStr,
  orphan_status: optStr,
  home_language: optStr,
  living_with: optStr,
  address: z.string().optional(),
  rt_rw: optStr,
  dusun: optStr,
  village: optStr,
  district: optStr,
  city: optStr,
  province: optStr,
  postal_code: optStr,
  domicile_same_as_ktp: z.boolean().optional(),
  ktp_address: optStr,
  ktp_rt_rw: optStr,
  ktp_dusun: optStr,
  ktp_village: optStr,
  ktp_district: optStr,
  ktp_city: optStr,
  ktp_province: optStr,
  ktp_postal_code: optStr,
  distance_km: z.union([z.number(), z.string()]).nullable().optional(),
  travel_time_minutes: z.union([z.number(), z.string()]).nullable().optional(),
  transportation_mode: optStr,
  medical_history: optStr,
  physical_disability: optStr,
  height_cm: z.union([z.number(), z.string()]).nullable().optional(),
  weight_kg: z.union([z.number(), z.string()]).nullable().optional(),
  head_circumference_cm: z.union([z.number(), z.string()]).nullable().optional(),
  hobby: optStr,
  aspiration: optStr,
  arts_interest: optStr,
  sports_interest: optStr,
  organization_interest: optStr,
  paud_formal: z.boolean().optional(),
  paud_nonformal: z.boolean().optional(),
  origin_school_name: optStr,
  origin_school_npsn: optStr,
  origin_school_address: optStr,
  sd_district: optStr,
  sd_city: optStr,
  sd_province: optStr,
  graduation_year: z.union([z.number(), z.string()]).nullable().optional(),
  ijazah_number: optStr,
  ijazah_date: optStr,
  skhun_number: optStr,
  sd_study_duration_years: z.union([z.number(), z.string()]).nullable().optional(),
  admission_type: optStr,
  transfer_from_school: optStr,
  transfer_from_npsn: optStr,
  transfer_from_district: optStr,
  transfer_from_city: optStr,
  transfer_from_province: optStr,
  transfer_reason: optStr,
  entry_date: z.string().trim().min(1, 'Tanggal masuk wajib diisi'),
  status: z.enum(['aktif', 'lulus', 'pindah', 'keluar']).optional(),
  program_type: z.enum(['reguler', 'tahfidz', 'icp', 'inklusi']).optional(),
  photo_file_id: z.string().nullable().optional(),
});

export const editStudentSchema = studentSchema.extend({
  nik: studentSchema.shape.nik.or(z.literal('')),
});

export interface StudentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StudentFormValues, changes: Partial<StudentFormValues>) => Promise<void>;
  initialData?: StudentItem | null;
  isLoading?: boolean;
}

type DialogTab = 'identity' | 'address' | 'school' | 'interests';

function toNullInt(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const parsed = parseInt(String(val), 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function toNullFloat(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const parsed = parseFloat(String(val));
  return Number.isNaN(parsed) ? null : parsed;
}

function toNullStr(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
}

const emptyDefaults = (): StudentFormValues => ({
  nis: '',
  nisn: '',
  nik: '',
  kk_number: '',
  akta_reg_no: '',
  full_name: '',
  nickname: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  religion: '',
  nationality: 'WNI',
  special_needs: 'Tidak Ada',
  whatsapp_number: '',
  phone: '',
  email: '',
  child_order: '',
  siblings_count: '',
  siblings_step_count: '',
  siblings_foster_count: '',
  blood_type: '',
  orphan_status: 'Tidak',
  home_language: '',
  living_with: 'Orang Tua',
  address: '',
  rt_rw: '',
  dusun: '',
  village: '',
  district: '',
  city: '',
  province: '',
  postal_code: '',
  domicile_same_as_ktp: false,
  ktp_address: '',
  ktp_rt_rw: '',
  ktp_dusun: '',
  ktp_village: '',
  ktp_district: '',
  ktp_city: '',
  ktp_province: '',
  ktp_postal_code: '',
  distance_km: '',
  travel_time_minutes: '',
  transportation_mode: '',
  medical_history: '',
  physical_disability: '',
  height_cm: '',
  weight_kg: '',
  head_circumference_cm: '',
  hobby: '',
  aspiration: '',
  arts_interest: '',
  sports_interest: '',
  organization_interest: '',
  paud_formal: false,
  paud_nonformal: false,
  origin_school_name: '',
  origin_school_npsn: '',
  origin_school_address: '',
  sd_district: '',
  sd_city: '',
  sd_province: '',
  graduation_year: '',
  ijazah_number: '',
  ijazah_date: '',
  skhun_number: '',
  sd_study_duration_years: '6',
  admission_type: 'Baru',
  transfer_from_school: '',
  transfer_from_npsn: '',
  transfer_from_district: '',
  transfer_from_city: '',
  transfer_from_province: '',
  transfer_reason: '',
  entry_date: new Date().toISOString().split('T')[0],
  status: 'aktif',
  program_type: 'reguler',
  photo_file_id: null,
});

export function StudentDialog({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading = false,
}: StudentDialogProps) {
  const isEditing = !!initialData;
  const [activeTab, setActiveTab] = useState<DialogTab>('identity');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(isEditing ? editStudentSchema : studentSchema),
    defaultValues: emptyDefaults(),
  });

  useEffect(() => {
    setActiveTab('identity');
    if (initialData) {
      reset({
        nis: initialData.nis || '',
        nisn: initialData.nisn || '',
        nik: '',
        kk_number: '',
        akta_reg_no: initialData.akta_reg_no || '',
        full_name: initialData.full_name || '',
        nickname: initialData.nickname || '',
        gender: initialData.gender || 'L',
        birth_place: initialData.birth_place || '',
        birth_date: initialData.birth_date ? initialData.birth_date.split('T')[0] : '',
        religion: initialData.religion || '',
        nationality: initialData.nationality || 'WNI',
        special_needs: initialData.special_needs || '',
        whatsapp_number: initialData.whatsapp_number || '',
        phone: initialData.phone || '',
        email: initialData.email || '',
        child_order: initialData.child_order ?? '',
        siblings_count: initialData.siblings_count ?? '',
        siblings_step_count: initialData.siblings_step_count ?? '',
        siblings_foster_count: initialData.siblings_foster_count ?? '',
        blood_type: initialData.blood_type || '',
        orphan_status: initialData.orphan_status || '',
        home_language: initialData.home_language || '',
        living_with: initialData.living_with || '',
        address: initialData.address || '',
        rt_rw: initialData.rt_rw || '',
        dusun: initialData.dusun || '',
        village: initialData.village || '',
        district: initialData.district || '',
        city: initialData.city || '',
        province: initialData.province || '',
        postal_code: initialData.postal_code || '',
        domicile_same_as_ktp: Boolean(initialData.domicile_same_as_ktp),
        ktp_address: initialData.ktp_address || '',
        ktp_rt_rw: initialData.ktp_rt_rw || '',
        ktp_dusun: initialData.ktp_dusun || '',
        ktp_village: initialData.ktp_village || '',
        ktp_district: initialData.ktp_district || '',
        ktp_city: initialData.ktp_city || '',
        ktp_province: initialData.ktp_province || '',
        ktp_postal_code: initialData.ktp_postal_code || '',
        distance_km: initialData.distance_km ?? '',
        travel_time_minutes: initialData.travel_time_minutes ?? '',
        transportation_mode: initialData.transportation_mode || '',
        medical_history: initialData.medical_history || '',
        physical_disability: initialData.physical_disability || '',
        height_cm: initialData.height_cm ?? '',
        weight_kg: initialData.weight_kg ?? '',
        head_circumference_cm: initialData.head_circumference_cm ?? '',
        hobby: initialData.hobby || '',
        aspiration: initialData.aspiration || '',
        arts_interest: initialData.arts_interest || '',
        sports_interest: initialData.sports_interest || '',
        organization_interest: initialData.organization_interest || '',
        paud_formal: Boolean(initialData.paud_formal),
        paud_nonformal: Boolean(initialData.paud_nonformal),
        origin_school_name: initialData.origin_school_name || '',
        origin_school_npsn: initialData.origin_school_npsn || '',
        origin_school_address: initialData.origin_school_address || '',
        sd_district: initialData.sd_district || '',
        sd_city: initialData.sd_city || '',
        sd_province: initialData.sd_province || '',
        graduation_year: initialData.graduation_year ?? '',
        ijazah_number: initialData.ijazah_number || '',
        ijazah_date: initialData.ijazah_date ? initialData.ijazah_date.split('T')[0] : '',
        skhun_number: initialData.skhun_number || '',
        sd_study_duration_years: initialData.sd_study_duration_years ?? '',
        admission_type: initialData.admission_type || 'Baru',
        transfer_from_school: initialData.transfer_from_school || '',
        transfer_from_npsn: initialData.transfer_from_npsn || '',
        transfer_from_district: initialData.transfer_from_district || '',
        transfer_from_city: initialData.transfer_from_city || '',
        transfer_from_province: initialData.transfer_from_province || '',
        transfer_reason: initialData.transfer_reason || '',
        entry_date: initialData.entry_date ? initialData.entry_date.split('T')[0] : '',
        status: undefined,
        program_type: initialData.program_type || 'reguler',
        photo_file_id: initialData.photo_file_id || null,
      });
    } else {
      reset(emptyDefaults());
    }
  }, [initialData, reset, isOpen]);

  const admissionType = watch('admission_type');
  const domicileSameAsKtp = watch('domicile_same_as_ktp');

  const submitForm = async (raw: StudentFormValues) => {
    const cleaned: StudentFormValues = {
      ...raw,
      kk_number: toNullStr(raw.kk_number),
      akta_reg_no: toNullStr(raw.akta_reg_no),
      nickname: toNullStr(raw.nickname),
      nationality: toNullStr(raw.nationality),
      special_needs: toNullStr(raw.special_needs),
      whatsapp_number: toNullStr(raw.whatsapp_number),
      phone: toNullStr(raw.phone),
      email: toNullStr(raw.email),
      child_order: toNullInt(raw.child_order),
      siblings_count: toNullInt(raw.siblings_count),
      siblings_step_count: toNullInt(raw.siblings_step_count),
      siblings_foster_count: toNullInt(raw.siblings_foster_count),
      blood_type: toNullStr(raw.blood_type),
      orphan_status: toNullStr(raw.orphan_status),
      home_language: toNullStr(raw.home_language),
      living_with: toNullStr(raw.living_with),
      rt_rw: toNullStr(raw.rt_rw),
      dusun: toNullStr(raw.dusun),
      village: toNullStr(raw.village),
      district: toNullStr(raw.district),
      city: toNullStr(raw.city),
      province: toNullStr(raw.province),
      postal_code: toNullStr(raw.postal_code),
      ktp_address: toNullStr(raw.ktp_address),
      ktp_rt_rw: toNullStr(raw.ktp_rt_rw),
      ktp_dusun: toNullStr(raw.ktp_dusun),
      ktp_village: toNullStr(raw.ktp_village),
      ktp_district: toNullStr(raw.ktp_district),
      ktp_city: toNullStr(raw.ktp_city),
      ktp_province: toNullStr(raw.ktp_province),
      ktp_postal_code: toNullStr(raw.ktp_postal_code),
      distance_km: toNullFloat(raw.distance_km),
      travel_time_minutes: toNullInt(raw.travel_time_minutes),
      transportation_mode: toNullStr(raw.transportation_mode),
      medical_history: toNullStr(raw.medical_history),
      physical_disability: toNullStr(raw.physical_disability),
      height_cm: toNullInt(raw.height_cm),
      weight_kg: toNullInt(raw.weight_kg),
      head_circumference_cm: toNullInt(raw.head_circumference_cm),
      hobby: toNullStr(raw.hobby),
      aspiration: toNullStr(raw.aspiration),
      arts_interest: toNullStr(raw.arts_interest),
      sports_interest: toNullStr(raw.sports_interest),
      organization_interest: toNullStr(raw.organization_interest),
      origin_school_name: toNullStr(raw.origin_school_name),
      origin_school_npsn: toNullStr(raw.origin_school_npsn),
      origin_school_address: toNullStr(raw.origin_school_address),
      sd_district: toNullStr(raw.sd_district),
      sd_city: toNullStr(raw.sd_city),
      sd_province: toNullStr(raw.sd_province),
      graduation_year: toNullInt(raw.graduation_year),
      ijazah_number: toNullStr(raw.ijazah_number),
      ijazah_date: toNullStr(raw.ijazah_date),
      skhun_number: toNullStr(raw.skhun_number),
      sd_study_duration_years: toNullInt(raw.sd_study_duration_years),
      admission_type: toNullStr(raw.admission_type),
      transfer_from_school: toNullStr(raw.transfer_from_school),
      transfer_from_npsn: toNullStr(raw.transfer_from_npsn),
      transfer_from_district: toNullStr(raw.transfer_from_district),
      transfer_from_city: toNullStr(raw.transfer_from_city),
      transfer_from_province: toNullStr(raw.transfer_from_province),
      transfer_reason: toNullStr(raw.transfer_reason),
    };
    try {
      const changes = Object.fromEntries(
        Object.entries(cleaned).filter(([field]) => dirtyFields[field as keyof StudentFormValues])
      );
      await onSubmit(cleaned, changes);
    } catch (error) {
      setError('root', { message: masterError(error) });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="campus-profile relative w-full max-w-3xl rounded-xl bg-white p-6 shadow-elevated border border-slate-200 my-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">
              {isEditing ? <Save className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? 'Perbarui Data Siswa (Buku Induk)' : 'Pendaftaran Siswa Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Mengubah profil lengkap siswa ${initialData?.full_name}`
                  : 'Lengkapi identitas kependudukan, alamat, sekolah asal, dan minat siswa sesuai Master Siswa'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir siswa"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="campus-tabs mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {[
            { id: 'identity', label: '1. Identitas & Fisik' },
            { id: 'address', label: '2. Alamat & Mobilitas' },
            { id: 'school', label: '3. Asal Sekolah & Pendaftaran' },
            { id: 'interests', label: '4. Minat, Bakat & Program' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as DialogTab)}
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

        <form noValidate onSubmit={handleSubmit(submitForm, (fields) => {
          const first = Object.keys(fields)[0];
          setActiveTab(first === 'entry_date' ? 'interests' : 'identity');
        })} className="mt-4 space-y-4">
          {Object.keys(errors).length > 0 && (
            <div role="alert" className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {Object.values(errors).map((error) => error?.message).filter(Boolean).join('\n')}
            </div>
          )}
          {activeTab === 'identity' && (
            <div className="space-y-4">
              <ProfilePhotoUploader
                label="Pasfoto Resmi Siswa"
                name={watch('full_name') || initialData?.full_name}
                currentPhotoUrl={initialData?.photo_file?.url || initialData?.photo_url}
                value={watch('photo_file_id')}
                onChange={(fileId) => setValue('photo_file_id', fileId, { shouldDirty: true })}
                disabled={isLoading || isSubmitting}
                helperText="Format: JPG, PNG, atau WebP (Maks. 2 MB)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIS <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('nis')} placeholder="20261001" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.nis && <p className="mt-1 text-[11px] text-status-danger">{errors.nis.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NISN <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('nisn')} placeholder="0012345678" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.nisn && <p className="mt-1 text-[11px] text-status-danger">{errors.nisn.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIK (16 digit) {!isEditing && <span className="text-status-danger">*</span>}
                  </label>
                  <Input {...register('nik')} aria-label="NIK" inputMode="numeric" autoComplete="off" placeholder={isEditing ? "Kosongkan jika tidak berubah" : "16 digit angka"} maxLength={16} className="h-9 text-xs font-mono" disabled={isLoading || isSubmitting} />
                  {errors.nik && <p className="mt-1 text-[11px] text-status-danger">{errors.nik.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Siswa <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('full_name')} placeholder="Nama lengkap sesuai akta lahir" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.full_name && <p className="mt-1 text-[11px] text-status-danger">{errors.full_name.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Panggilan</label>
                  <Input {...register('nickname')} placeholder="Panggilan" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor KK</label>
                  <Input {...register('kk_number')} inputMode="numeric" autoComplete="off" placeholder={isEditing ? "Kosongkan jika tidak berubah" : "16 digit No. KK"} className="h-9 text-xs font-mono" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. Reg. Akta Lahir</label>
                  <Input {...register('akta_reg_no')} placeholder="Nomor registrasi akta" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Kelamin <span className="text-status-danger">*</span>
                  </label>
                  <select
                    {...register('gender')} aria-label="Jenis kelamin"
                    className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900"
                    disabled={isLoading || isSubmitting}
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tempat Lahir <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('birth_place')} placeholder="Kota/Kabupaten" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.birth_place && <p className="mt-1 text-[11px] text-status-danger">{errors.birth_place.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Lahir <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('birth_date')} aria-label="Tanggal lahir" type="date" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.birth_date && <p className="mt-1 text-[11px] text-status-danger">{errors.birth_date.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agama</label>
                  <select {...register('religion')} aria-label="Agama" className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900" disabled={isLoading || isSubmitting}>
                    <option value="">Pilih Agama</option>
                    <option value="Islam">Islam</option>
                    <option value="Kristen Protestan">Kristen Protestan</option>
                    <option value="Katolik">Katolik</option>
                    <option value="Hindu">Hindu</option>
                    <option value="Buddha">Buddha</option>
                    <option value="Konghucu">Konghucu</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kewarganegaraan</label>
                  <Input {...register('nationality')} placeholder="WNI" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp</label>
                  <Input {...register('whatsapp_number')} placeholder="08xxxxxxxxxx" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Siswa</label>
                  <Input {...register('email')} type="email" placeholder="siswa@email.com" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bahasa di Rumah</label>
                  <Input {...register('home_language')} placeholder="Bahasa Indonesia" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Anak Ke-</label>
                  <Input {...register('child_order')} aria-label="Anak ke" type="number" min="1" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Jml. Saudara Kandung</label>
                  <Input {...register('siblings_count')} aria-label="Jumlah saudara kandung" type="number" min="0" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Jml. Saudara Tiri</label>
                  <Input {...register('siblings_step_count')} aria-label="Jumlah saudara tiri" type="number" min="0" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Jml. Saudara Angkat</label>
                  <Input {...register('siblings_foster_count')} aria-label="Jumlah saudara angkat" type="number" min="0" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Berkebutuhan Khusus</label>
                  <Input {...register('special_needs')} placeholder="Tidak Ada" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Golongan Darah</label>
                  <select {...register('blood_type')} aria-label="Golongan darah" className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900" disabled={isLoading || isSubmitting}>
                    <option value="">Belum Diketahui</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="AB">AB</option>
                    <option value="O">O</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Yatim / Piatu</label>
                  <select {...register('orphan_status')} aria-label="Status yatim atau piatu" className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900" disabled={isLoading || isSubmitting}>
                    <option value="Tidak">Tidak</option>
                    <option value="Yatim">Yatim</option>
                    <option value="Piatu">Piatu</option>
                    <option value="Yatim Piatu">Yatim Piatu</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Tinggi Badan (cm)</label>
                  <Input {...register('height_cm')} aria-label="Tinggi badan dalam sentimeter" type="number" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Berat Badan (kg)</label>
                  <Input {...register('weight_kg')} aria-label="Berat badan dalam kilogram" type="number" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Lingkar Kepala (cm)</label>
                  <Input {...register('head_circumference_cm')} aria-label="Lingkar kepala dalam sentimeter" type="number" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Riwayat Penyakit</label>
                  <Input {...register('medical_history')} placeholder="Tidak Ada" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kelainan Jasmani</label>
                  <Input {...register('physical_disability')} placeholder="Tidak Ada" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'address' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                <p className="text-xs font-bold text-slate-800">Alamat Sesuai KTP / Kartu Keluarga</p>
                <Input {...register('ktp_address')} placeholder="Jalan / Nomor Rumah sesuai KTP/KK" className="h-9 text-xs bg-white" disabled={isLoading || isSubmitting} />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <Input {...register('ktp_rt_rw')} placeholder="RT/RW" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_dusun')} placeholder="Dusun" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_village')} placeholder="Kelurahan / Desa" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_district')} placeholder="Kecamatan" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_city')} placeholder="Kota / Kabupaten" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_province')} placeholder="Provinsi" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('ktp_postal_code')} placeholder="Kode Pos" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">Alamat Domisili Saat Ini</p>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" {...register('domicile_same_as_ktp')} disabled={isLoading || isSubmitting} />
                    Sama dengan alamat KTP / KK
                  </label>
                </div>
                {!domicileSameAsKtp && (
                  <>
                    <Input {...register('address')} placeholder="Alamat domisili lengkap" className="h-9 text-xs bg-white" disabled={isLoading || isSubmitting} />
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <Input {...register('rt_rw')} placeholder="RT/RW" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('dusun')} placeholder="Dusun" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('village')} placeholder="Kelurahan / Desa" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('district')} placeholder="Kecamatan" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('city')} placeholder="Kota / Kabupaten" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('province')} placeholder="Provinsi" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                      <Input {...register('postal_code')} placeholder="Kode Pos" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Tinggal Bersama</label>
                  <Input {...register('living_with')} placeholder="Orang Tua" className="h-8 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Transportasi</label>
                  <Input {...register('transportation_mode')} placeholder="Jalan kaki / Motor" className="h-8 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Jarak (km)</label>
                  <Input {...register('distance_km')} type="number" step="0.1" className="h-8 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Waktu Tempuh (mnt)</label>
                  <Input {...register('travel_time_minutes')} type="number" className="h-8 text-xs" disabled={isLoading || isSubmitting} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'school' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-6 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input type="checkbox" {...register('paud_formal')} disabled={isLoading || isSubmitting} />
                  Pernah PAUD Formal (TK/RA)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input type="checkbox" {...register('paud_nonformal')} disabled={isLoading || isSubmitting} />
                  Pernah PAUD Nonformal (KB/TPA)
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah Asal (SD/MI)</label>
                  <Input {...register('origin_school_name')} placeholder="SDN ..." className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN Sekolah Asal</label>
                  <Input {...register('origin_school_npsn')} placeholder="8 digit NPSN" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Sekolah Asal</label>
                  <Input {...register('origin_school_address')} placeholder="Alamat lengkap SD/MI" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kecamatan SD / MI</label>
                  <Input {...register('sd_district')} className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kota / Kab SD / MI</label>
                  <Input {...register('sd_city')} className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Provinsi SD / MI</label>
                  <Input {...register('sd_province')} className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lama Belajar SD (Tahun)</label>
                  <Input {...register('sd_study_duration_years')} type="number" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Lulus</label>
                  <Input {...register('graduation_year')} type="number" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Ijazah</label>
                  <Input {...register('ijazah_date')} type="date" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Ijazah</label>
                  <Input {...register('ijazah_number')} className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor SKHUN</label>
                  <Input {...register('skhun_number')} className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Pendaftaran</label>
                  <select {...register('admission_type')} className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900" disabled={isLoading || isSubmitting}>
                    <option value="Baru">Siswa Baru</option>
                    <option value="Pindahan">Siswa Pindahan</option>
                  </select>
                </div>
              </div>

              {admissionType === 'Pindahan' && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input {...register('transfer_from_school')} placeholder="Nama SMP Asal" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('transfer_from_npsn')} placeholder="NPSN SMP Asal" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('transfer_from_district')} placeholder="Kecamatan SMP Asal" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('transfer_from_city')} placeholder="Kota/Kab SMP Asal" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('transfer_from_province')} placeholder="Provinsi SMP Asal" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                  <Input {...register('transfer_reason')} placeholder="Alasan Pindah" className="h-8 text-xs bg-white" disabled={isLoading || isSubmitting} />
                </div>
              )}
            </div>
          )}

          {activeTab === 'interests' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Masuk Sekolah <span className="text-status-danger">*</span>
                  </label>
                  <Input {...register('entry_date')} type="date" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                  {errors.entry_date && <p className="mt-1 text-[11px] text-status-danger">{errors.entry_date.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Program Belajar</label>
                  <select
                    {...register('program_type')}
                    className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900"
                    disabled={isLoading || isSubmitting}
                  >
                    <option value="reguler">Reguler</option>
                    <option value="tahfidz">Tahfidz Al-Qur&apos;an</option>
                    <option value="icp">International Class Program (Cambridge)</option>
                    <option value="inklusi">Inklusi (ABK)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hobi / Kegemaran</label>
                  <Input {...register('hobby')} placeholder="Contoh: Membaca" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cita-Cita</label>
                  <Input {...register('aspiration')} placeholder="Contoh: Insinyur" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minat Bidang Kesenian</label>
                  <Input {...register('arts_interest')} placeholder="Contoh: Musik" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minat Bidang Olahraga</label>
                  <Input {...register('sports_interest')} placeholder="Contoh: Basket" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minat Organisasi / Kemasyarakatan</label>
                  <Input {...register('organization_interest')} placeholder="Contoh: OSIS, Pramuka" className="h-9 text-xs" disabled={isLoading || isSubmitting} />
                </div>
              </div>
            </div>
          )}

          <div className="campus-actions flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading || isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              size="sm"
              isLoading={isLoading || isSubmitting}
              disabled={isLoading || isSubmitting || (isEditing && !Object.keys(dirtyFields).length)}
            >
              {isEditing ? 'Simpan Perubahan' : 'Daftarkan Siswa'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
