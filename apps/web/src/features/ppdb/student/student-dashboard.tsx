'use client';

import './applicant-dashboard.css';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/features/ppdb/api-fetch';
import { CopyableVaBox } from '@/features/ppdb/public/copyable-va-box';
import { AddressPreviewMap } from './address-preview-map';
import { getApplicantProgramTheme } from './program-dashboard-theme';
import {
  ProgramDashboardHero,
  ProgramPipelineStepper,
  ProgramSpecificInfoPanel,
} from './ProgramAwareDashboardSections';

interface ParentFormRow {
  parent_type: 'ayah' | 'ibu' | 'wali';
  name: string;
  nik: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  religion: string;
  nationality: string;
  education: string;
  occupation: string;
  income_range: string;
  special_needs: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  ktp_address: string;
  ktp_latitude: string;
  ktp_longitude: string;
  domicile_same_as_ktp: boolean;
  domicile_same_as_father?: boolean;
  address: string;
  rt_rw: string;
  dusun: string;
  village: string;
  district: string;
  city: string;
  province: string;
  postal_code: string;
  latitude: string;
  longitude: string;
  work_address: string;
  is_alive: boolean;
  is_primary_contact: boolean;
}

interface DocumentRow {
  id: string;
  document_type: string;
  status: string;
  reject_reason?: string | null;
  original_name?: string | null;
}

interface UniformMasterItem {
  id: string;
  name: string;
  code?: string | null;
  category?: string | null;
  available_sizes?: string[];
  target_gender?: string;
}

interface UniformApplicantEntry {
  uniform_item_id: string;
  item_name?: string | null;
  size?: string | null;
  quantity?: number;
  is_delivered?: boolean;
  delivered_at?: string | null;
  received_by_name?: string | null;
  uniform_item?: UniformMasterItem | null;
}

interface SelectionDashboardData {
  id: string;
  registration_no: string;
  full_name: string;
  gender?: string | null;
  nis: string | null;
  nisn?: string | null;
  origin_school: string | null;
  program_choice: string | null;
  program_label?: string | null;
  admission_type?: string | null;
  whatsapp_number?: string | null;
  mother_name?: string | null;
  status: string;
  payment_status?: string | null;
  payment_reject_reason?: string | null;
  selection_status: 'pending' | 'scheduled' | 'passed' | 'failed';
  exam_schedule_at: string | null;
  exam_location: string | null;
  interview_schedule_at: string | null;
  interview_location: string | null;
  exam_score?: number | null;
  interview_score?: number | null;
  program_test_score?: number | null;
  final_selection_score?: number | null;
  scored_at?: string | null;
  selection_notes: string | null;
  can_re_register: boolean;
  schedule?: {
    academic_year?: string;
    registration_start?: string;
    registration_end?: string;
    exam_date?: string;
    exam_time?: string;
    exam_location?: string;
    interview_date?: string;
    interview_time?: string;
    interview_location?: string;
    announcement_date?: string;
    re_registration_start?: string;
    re_registration_end?: string;
    payment_bank_name?: string;
    payment_va_number?: string;
    payment_account_name?: string;
    registration_fee_note?: string;
    dpp_va_portal_url?: string | null;
    dpp_fee_note?: string | null;
    uniform_bank_name?: string | null;
    uniform_account_number?: string | null;
    uniform_account_name?: string | null;
    uniform_fee_note?: string | null;
    uniform_enabled?: boolean;
    notes?: string;
    is_published?: boolean;
  } | null;
  login_expires_at?: string | null;
  document_deadline_at?: string | null;
  document_extension_until?: string | null;
  document_extension_count?: number;
  step_data?: {
    personal?: Record<string, string | number | boolean | null | undefined>;
    origin_school?: Record<string, string | number | boolean | null | undefined>;
  };
  parents?: Array<Partial<ParentFormRow>>;
  documents?: DocumentRow[];
  re_registration?: {
    id: string;
    status: string;
    confirmed_at?: string | null;
    payment_status?: string | null;
    payment_amount?: number | string | null;
    has_payment_proof?: boolean;
    payment_reject_reason?: string | null;
    dpp_amount?: number | string | null;
    has_dpp_proof?: boolean;
    dpp_paid_verified?: boolean;
    dpp_receipt_no?: string | null;
    dpp_verified_at?: string | null;
    dpp_reject_reason?: string | null;
    dpp_rejection_reason?: string | null;
    uniform_amount?: number | string | null;
    has_uniform_proof?: boolean;
    uniform_paid_verified?: boolean;
    uniform_receipt_no?: string | null;
    uniform_verified_at?: string | null;
    uniform_reject_reason?: string | null;
    uniform_rejection_reason?: string | null;
    notes?: string | null;
  } | null;
  uniform_items?: UniformMasterItem[];
  uniforms?: UniformApplicantEntry[];
  student?: {
    id: string;
    nis: string;
    nisn: string;
    program_type: string;
    status: string;
  } | null;
}

const SELECTION_BADGE: Record<string, { label: string; color: string }> = {
  pending: { label: 'Menunggu Jadwal Seleksi', color: 'bg-amber-100 text-amber-800' },
  scheduled: { label: 'Terjadwal Ujian & Wawancara', color: 'bg-blue-100 text-blue-800' },
  passed: { label: 'Lulus Seleksi — Siap Daftar Ulang', color: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Tidak Lulus Seleksi', color: 'bg-rose-100 text-rose-800' },
};

const DOC_TYPES = [
  { code: 'KK', label: 'Kartu Keluarga (KK)' },
  { code: 'AKTA', label: 'Akta Kelahiran' },
  { code: 'IJAZAH_SKL', label: 'Ijazah / SKL SD' },
  { code: 'PAS_FOTO', label: 'Pas Foto Murid' },
  { code: 'RAPOR', label: 'Scan Rapor SD' },
  { code: 'KTP_AYAH', label: 'Scan / Foto KTP Ayah' },
  { code: 'KTP_IBU', label: 'Scan / Foto KTP Ibu' },
  { code: 'KTP_WALI', label: 'Scan / Foto KTP Wali (Opsional)' },
];

const emptyParent = (type: 'ayah' | 'ibu' | 'wali', primary = false): ParentFormRow => ({
  parent_type: type,
  name: '',
  nik: '',
  gender: type === 'ibu' ? 'P' : 'L',
  birth_place: '',
  birth_date: '',
  religion: 'Islam',
  nationality: 'WNI',
  education: 'SMA',
  occupation: '',
  income_range: '',
  special_needs: '',
  phone: '',
  whatsapp_number: '',
  email: '',
  ktp_address: '',
  ktp_latitude: '',
  ktp_longitude: '',
  domicile_same_as_ktp: true,
  domicile_same_as_father: false,
  address: '',
  rt_rw: '',
  dusun: '',
  village: '',
  district: '',
  city: '',
  province: '',
  postal_code: '',
  latitude: '',
  longitude: '',
  work_address: '',
  is_alive: true,
  is_primary_contact: primary,
});

function formatDateOnly(value?: string | null): string {
  if (!value) return 'Belum ditetapkan';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Belum dijadwalkan';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' });
}

export default function StudentPpdbDashboard() {
  const [data, setData] = useState<SelectionDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form Tahap 3 (data daftar ulang + pembayaran)
  // Form Tahap 3 (data daftar ulang + pembayaran)
  const [activeTab, setActiveTab] = useState<'payment' | 'profile' | 'docs'>('payment');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [personal, setPersonal] = useState<Record<string, string>>({
    full_name: '',
    nickname: '',
    nik: '',
    kk_number: '',
    akta_reg_no: '',
    nisn: '',
    gender: 'L',
    birth_place: '',
    birth_date: '',
    religion: 'Islam',
    nationality: 'WNI',
    special_needs: 'Tidak Ada',
    whatsapp_number: '',
    email: '',
    child_order: '1',
    siblings_count: '0',
    siblings_step_count: '0',
    siblings_foster_count: '0',
    blood_type: '',
    orphan_status: 'Tidak',
    home_language: 'Bahasa Indonesia / Jawa',
    living_with: 'Orang Tua',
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
    address: '',
    rt_rw: '',
    dusun: '',
    village: '',
    district: '',
    city: 'Kota Malang',
    province: 'Jawa Timur',
    postal_code: '',
    latitude: '',
    longitude: '',
    domicile_same_as_ktp: 'false',
    ktp_address: '',
    ktp_rt_rw: '',
    ktp_dusun: '',
    ktp_village: '',
    ktp_district: '',
    ktp_city: 'Kota Malang',
    ktp_province: 'Jawa Timur',
    ktp_postal_code: '',
    ktp_latitude: '',
    ktp_longitude: '',
  });
  const [parents, setParents] = useState<ParentFormRow[]>([
    emptyParent('ayah', true),
    emptyParent('ibu', false),
  ]);
  const [originSchool, setOriginSchool] = useState<Record<string, string>>({
    paud_formal: 'false',
    paud_nonformal: 'false',
    paud_school_name: '',
    school_name: '',
    npsn: '',
    school_address: '',
    sd_district: '',
    sd_city: '',
    sd_province: '',
    graduation_year: String(new Date().getFullYear()),
    ijazah_number: '',
    ijazah_date: '',
    skhun_number: '',
    sd_study_duration_years: '6',
    admission_type: 'Baru',
    admission_grade_level: 'VII',
    acceptance_decree_no: '',
    transfer_from_school: '',
    transfer_from_npsn: '',
    transfer_from_district: '',
    transfer_from_city: '',
    transfer_from_province: '',
    transfer_from_grade: '',
    transfer_letter_number: '',
    transfer_letter_date: '',
    transfer_date: '',
    transfer_reason: '',
  });
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [dppAmount, setDppAmount] = useState('');
  const [dppProof, setDppProof] = useState<File | null>(null);
  const [uniformAmount, setUniformAmount] = useState('');
  const [uniformProof, setUniformProof] = useState<File | null>(null);
  const [uniformSelections, setUniformSelections] = useState<Record<string, { size: string; quantity: number }>>({});
  const [downloadingReceipt, setDownloadingReceipt] = useState<'dpp' | 'uniform' | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/spmb/student/selection-dashboard', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Gagal memuat data dashboard calon murid. Pastikan Anda sudah login.');
      const json = await res.json();
      const d: SelectionDashboardData = json.data;
      setData(d);

      const sp = d.step_data?.personal ?? {};
      setPersonal((prev) => ({
        ...prev,
        full_name: String(sp.full_name ?? d.full_name ?? ''),
        nickname: String(sp.nickname ?? ''),
        nik: String(sp.nik ?? ''),
        kk_number: String(sp.kk_number ?? ''),
        akta_reg_no: String(sp.akta_reg_no ?? ''),
        nisn: String(sp.nisn ?? d.nisn ?? d.nis ?? ''),
        gender: String(sp.gender ?? d.gender ?? 'L'),
        birth_place: String(sp.birth_place ?? ''),
        birth_date: String(sp.birth_date ?? ''),
        religion: String(sp.religion ?? 'Islam'),
        nationality: String(sp.nationality ?? 'WNI'),
        special_needs: String(sp.special_needs ?? 'Tidak Ada'),
        whatsapp_number: String(sp.whatsapp_number ?? d.whatsapp_number ?? ''),
        email: String(sp.email ?? ''),
        child_order: String(sp.child_order ?? '1'),
        siblings_count: String(sp.siblings_count ?? '0'),
        siblings_step_count: String(sp.siblings_step_count ?? '0'),
        siblings_foster_count: String(sp.siblings_foster_count ?? '0'),
        blood_type: String(sp.blood_type ?? ''),
        orphan_status: String(sp.orphan_status ?? 'Tidak'),
        home_language: String(sp.home_language ?? 'Bahasa Indonesia / Jawa'),
        living_with: String(sp.living_with ?? 'Orang Tua'),
        distance_km: String(sp.distance_km ?? ''),
        travel_time_minutes: String(sp.travel_time_minutes ?? ''),
        transportation_mode: String(sp.transportation_mode ?? ''),
        medical_history: String(sp.medical_history ?? ''),
        physical_disability: String(sp.physical_disability ?? ''),
        height_cm: String(sp.height_cm ?? ''),
        weight_kg: String(sp.weight_kg ?? ''),
        head_circumference_cm: String(sp.head_circumference_cm ?? ''),
        hobby: String(sp.hobby ?? ''),
        aspiration: String(sp.aspiration ?? ''),
        arts_interest: String(sp.arts_interest ?? ''),
        sports_interest: String(sp.sports_interest ?? ''),
        organization_interest: String(sp.organization_interest ?? ''),
        address: String(sp.address ?? ''),
        rt_rw: String(sp.rt_rw ?? ''),
        dusun: String(sp.dusun ?? ''),
        village: String(sp.village ?? ''),
        district: String(sp.district ?? ''),
        city: String(sp.city ?? 'Kota Malang'),
        province: String(sp.province ?? 'Jawa Timur'),
        postal_code: String(sp.postal_code ?? ''),
        latitude: String(sp.latitude ?? ''),
        longitude: String(sp.longitude ?? ''),
        domicile_same_as_ktp: sp.domicile_same_as_ktp === true || sp.domicile_same_as_ktp === 'true' ? 'true' : 'false',
        ktp_address: String(sp.ktp_address ?? ''),
        ktp_rt_rw: String(sp.ktp_rt_rw ?? ''),
        ktp_dusun: String(sp.ktp_dusun ?? ''),
        ktp_village: String(sp.ktp_village ?? ''),
        ktp_district: String(sp.ktp_district ?? ''),
        ktp_city: String(sp.ktp_city ?? 'Kota Malang'),
        ktp_province: String(sp.ktp_province ?? 'Jawa Timur'),
        ktp_postal_code: String(sp.ktp_postal_code ?? ''),
        ktp_latitude: String(sp.ktp_latitude ?? ''),
        ktp_longitude: String(sp.ktp_longitude ?? ''),
      }));

      if (d.parents && d.parents.length > 0) {
        const mapped: ParentFormRow[] = d.parents.map((p, idx) => ({
          ...emptyParent((p.parent_type as 'ayah' | 'ibu' | 'wali') ?? 'ayah', idx === 0),
          ...p,
          name: String(p.name ?? ''),
          nik: String(p.nik ?? ''),
          birth_place: String(p.birth_place ?? ''),
          birth_date: String(p.birth_date ?? ''),
          religion: String(p.religion ?? 'Islam'),
          nationality: String(p.nationality ?? 'WNI'),
          education: String(p.education ?? 'SMA'),
          occupation: String(p.occupation ?? ''),
          income_range: String(p.income_range ?? ''),
          special_needs: String(p.special_needs ?? ''),
          phone: String(p.phone ?? ''),
          whatsapp_number: String(p.whatsapp_number ?? ''),
          email: String(p.email ?? ''),
          ktp_address: String(p.ktp_address ?? ''),
          ktp_latitude: String(p.ktp_latitude ?? ''),
          ktp_longitude: String(p.ktp_longitude ?? ''),
          domicile_same_as_ktp: Boolean(p.domicile_same_as_ktp),
          domicile_same_as_father: Boolean(p.domicile_same_as_father),
          address: String(p.address ?? ''),
          rt_rw: String(p.rt_rw ?? ''),
          dusun: String(p.dusun ?? ''),
          village: String(p.village ?? ''),
          district: String(p.district ?? ''),
          city: String(p.city ?? ''),
          province: String(p.province ?? ''),
          postal_code: String(p.postal_code ?? ''),
          latitude: String(p.latitude ?? ''),
          longitude: String(p.longitude ?? ''),
          work_address: String(p.work_address ?? ''),
          is_alive: p.is_alive ?? true,
          is_primary_contact: Boolean(p.is_primary_contact),
        }));
        if (!mapped.some((p) => p.parent_type === 'ayah')) {
          mapped.unshift(emptyParent('ayah', false));
        }
        if (!mapped.some((p) => p.parent_type === 'ibu')) {
          mapped.push(emptyParent('ibu', false));
        }
        setParents(mapped);
      } else if (d.mother_name) {
        setParents([
          emptyParent('ayah', true),
          { ...emptyParent('ibu', false), name: String(d.mother_name) },
        ]);
      }

      const ss = d.step_data?.origin_school ?? {};
      const normalizedAdmissionType =
        String(ss.admission_type ?? d.admission_type ?? 'Baru').toLowerCase() === 'mutasi' ||
        String(ss.admission_type ?? d.admission_type ?? 'Baru').toLowerCase() === 'pindahan'
          ? 'Pindahan'
          : 'Baru';
      setOriginSchool((prev) => ({
        ...prev,
        paud_formal: ss.paud_formal === true || ss.paud_formal === 'true' ? 'true' : 'false',
        paud_nonformal: ss.paud_nonformal === true || ss.paud_nonformal === 'true' ? 'true' : 'false',
        paud_school_name: String(ss.paud_school_name ?? ''),
        school_name: String(ss.school_name ?? d.origin_school ?? ''),
        npsn: String(ss.npsn ?? ''),
        school_address: String(ss.school_address ?? ''),
        sd_district: String(ss.sd_district ?? ''),
        sd_city: String(ss.sd_city ?? ''),
        sd_province: String(ss.sd_province ?? ''),
        graduation_year: String(ss.graduation_year ?? new Date().getFullYear()),
        ijazah_number: String(ss.ijazah_number ?? ''),
        ijazah_date: String(ss.ijazah_date ?? ''),
        skhun_number: String(ss.skhun_number ?? ''),
        sd_study_duration_years: String(ss.sd_study_duration_years ?? '6'),
        admission_type: normalizedAdmissionType,
        admission_grade_level: String(ss.admission_grade_level ?? 'VII'),
        acceptance_decree_no: String(ss.acceptance_decree_no ?? ''),
        transfer_from_school: String(ss.transfer_from_school ?? ''),
        transfer_from_npsn: String(ss.transfer_from_npsn ?? ''),
        transfer_from_district: String(ss.transfer_from_district ?? ''),
        transfer_from_city: String(ss.transfer_from_city ?? ''),
        transfer_from_province: String(ss.transfer_from_province ?? ''),
        transfer_from_grade: String(ss.transfer_from_grade ?? ''),
        transfer_letter_number: String(ss.transfer_letter_number ?? ''),
        transfer_letter_date: String(ss.transfer_letter_date ?? ''),
        transfer_date: String(ss.transfer_date ?? ''),
        transfer_reason: String(ss.transfer_reason ?? ''),
      }));

      if (d.re_registration?.payment_amount) {
        setPaymentAmount(String(d.re_registration.payment_amount));
      }
      if (d.re_registration?.dpp_amount) {
        setDppAmount(String(d.re_registration.dpp_amount));
      }
      if (d.re_registration?.uniform_amount) {
        setUniformAmount(String(d.re_registration.uniform_amount));
      }
      const nextUniforms: Record<string, { size: string; quantity: number }> = {};
      (d.uniforms ?? []).forEach((u) => {
        nextUniforms[u.uniform_item_id] = {
          size: u.size ?? '',
          quantity: u.quantity ?? 1,
        };
      });
      setUniformSelections(nextUniforms);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function updateParent(index: number, patch: Partial<ParentFormRow>) {
    setParents((prev) => {
      const updated = prev.map((row, idx) => {
        if (patch.is_primary_contact) {
          return idx === index ? { ...row, ...patch, is_primary_contact: true } : { ...row, is_primary_contact: false };
        }
        return idx === index ? { ...row, ...patch } : row;
      });

      // Jika data Ayah berubah, sinkronkan alamat domisili ke Ibu/Wali yang mencentang "Sama dengan alamat domisili Ayah"
      const father = updated.find((r) => r.parent_type === 'ayah');
      if (father) {
        const fatherAddr = father.domicile_same_as_ktp ? father.ktp_address : father.address;
        const fatherLat = father.domicile_same_as_ktp ? father.ktp_latitude : father.latitude;
        const fatherLng = father.domicile_same_as_ktp ? father.ktp_longitude : father.longitude;
        return updated.map((row) =>
          row.parent_type !== 'ayah' && row.domicile_same_as_father
            ? {
                ...row,
                domicile_same_as_ktp: false,
                address: fatherAddr,
                rt_rw: father.rt_rw,
                dusun: father.dusun,
                village: father.village,
                district: father.district,
                city: father.city,
                province: father.province,
                postal_code: father.postal_code,
                latitude: fatherLat,
                longitude: fatherLng,
              }
            : row
        );
      }

      return updated;
    });
  }

  async function handleUploadDocument(docType: string, file: File) {
    if (!data) return;
    setUploadingDoc(docType);
    setError(null);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('document_type', docType);
      fd.append('file', file);
      const res = await apiFetch(`/api/v1/spmb/applications/${data.id}/documents`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message ?? json.message ?? 'Gagal mengunggah berkas.');
      setFeedback(`Berkas ${docType} berhasil diunggah.`);

      const uploaded = json.data as DocumentRow | undefined;
      if (uploaded) {
        setData((prev) => {
          if (!prev) return prev;
          const nextDoc: DocumentRow = {
            id: uploaded.id,
            document_type: uploaded.document_type ?? docType,
            status: uploaded.status ?? 'menunggu',
            reject_reason: uploaded.reject_reason ?? null,
            original_name: uploaded.original_name ?? file.name,
          };
          const currentDocs = prev.documents ?? [];
          const exists = currentDocs.some((doc) => doc.document_type === nextDoc.document_type);
          const documents = exists
            ? currentDocs.map((doc) => (doc.document_type === nextDoc.document_type ? nextDoc : doc))
            : [...currentDocs, nextDoc];
          return { ...prev, documents };
        });
      }

      // Sinkronkan metadata dashboard (progres/status) tanpa memicu loading spinner atau menimpa state form yang sedang diisi
      const dashRes = await apiFetch('/api/v1/spmb/student/selection-dashboard', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        if (dashJson?.data) {
          setData(dashJson.data);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploadingDoc(null);
    }
  }

  async function handleSubmitReRegistration(e: FormEvent, isDraft: boolean) {
    e.preventDefault();
    if (!data) return;
    if (!isDraft && !personal.full_name.trim()) {
      setActiveTab('profile');
      setError('Nama lengkap calon murid wajib diisi pada Tab 2 sebelum mengirim daftar ulang.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append('is_draft', isDraft ? '1' : '0');
      if (paymentAmount) fd.append('payment_amount', paymentAmount);
      if (paymentProof) fd.append('payment_proof', paymentProof);
      if (dppAmount) fd.append('dpp_amount', dppAmount);
      if (dppProof) fd.append('dpp_payment_proof', dppProof);
      const uniformActive = data.schedule?.uniform_enabled !== false;
      if (uniformActive && uniformAmount) fd.append('uniform_amount', uniformAmount);
      if (uniformActive && uniformProof) fd.append('uniform_payment_proof', uniformProof);

      const uniformPayload = Object.entries(uniformSelections)
        .filter(([, v]) => v.size.trim() !== '')
        .map(([uniform_item_id, v]) => ({
          uniform_item_id,
          size: v.size,
          quantity: v.quantity || 1,
        }));
      if (uniformActive && uniformPayload.length > 0) {
        fd.append('uniform_selections', JSON.stringify(uniformPayload));
      }

      fd.append(
        'personal',
        JSON.stringify({
          ...personal,
          domicile_same_as_ktp: personal.domicile_same_as_ktp === 'true',
          child_order: personal.child_order !== '' ? Number(personal.child_order) : null,
          siblings_count: personal.siblings_count !== '' ? Number(personal.siblings_count) : null,
          siblings_step_count: personal.siblings_step_count !== '' ? Number(personal.siblings_step_count) : null,
          siblings_foster_count: personal.siblings_foster_count !== '' ? Number(personal.siblings_foster_count) : null,
          distance_km: personal.distance_km !== '' ? Number(personal.distance_km) : null,
          travel_time_minutes: personal.travel_time_minutes !== '' ? Number(personal.travel_time_minutes) : null,
          height_cm: personal.height_cm !== '' ? Number(personal.height_cm) : null,
          weight_kg: personal.weight_kg !== '' ? Number(personal.weight_kg) : null,
          head_circumference_cm: personal.head_circumference_cm !== '' ? Number(personal.head_circumference_cm) : null,
        })
      );
      fd.append(
        'parents',
        JSON.stringify(parents.filter((p) => p.name.trim() !== ''))
      );
      fd.append(
        'origin_school',
        JSON.stringify({
          ...originSchool,
          paud_formal: originSchool.paud_formal === 'true',
          paud_nonformal: originSchool.paud_nonformal === 'true',
          graduation_year: originSchool.graduation_year ? Number(originSchool.graduation_year) : null,
          sd_study_duration_years: originSchool.sd_study_duration_years
            ? Number(originSchool.sd_study_duration_years)
            : null,
          ijazah_date: originSchool.ijazah_date || null,
          transfer_letter_date: originSchool.transfer_letter_date || null,
          transfer_date: originSchool.transfer_date || null,
        })
      );
      const res = await apiFetch(`/api/v1/spmb/applications/${data.id}/re-registration-data`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        body: fd,
      });
      const rawText = await res.text();
      let json: {
        message?: string;
        error?: { message?: string };
        errors?: Record<string, string[]>;
      } = {};
      if (rawText) {
        try {
          json = JSON.parse(rawText);
        } catch {
          json = {};
        }
      }
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Sesi login Anda telah habis. Silakan login kembali lalu kirim ulang daftar ulang.');
        }
        if (res.status === 413) {
          throw new Error('Ukuran file bukti pembayaran terlalu besar. Perkecil ukuran file di bawah 5 MB.');
        }
        const fieldErrors = json.errors
          ? Object.values(json.errors).flat().filter(Boolean).slice(0, 3).join(' · ')
          : '';
        const msg = fieldErrors || json.error?.message || json.message || `Gagal menyimpan data daftar ulang (HTTP ${res.status}).`;
        throw new Error(msg);
      }
      setFeedback(json.message ?? 'Data daftar ulang berhasil dikirim ke panitia.');
      setLastSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      setPaymentProof(null);
      setDppProof(null);
      setUniformProof(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadDigitalReceipt(kind: 'dpp' | 'uniform') {
    if (!data) return;
    setDownloadingReceipt(kind);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/spmb/applications/${data.id}/digital-receipt/${kind}`, {
        headers: { Accept: 'application/pdf' },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message ?? 'Gagal mengunduh kwitansi digital.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kwitansi-${kind}-${data.registration_no}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh kwitansi digital.');
    } finally {
      setDownloadingReceipt(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 py-8">
        <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6" aria-busy="true">
          <div className="rounded-2xl bg-gradient-to-br from-[#062940] to-[#0A3D62] p-7 text-white shadow-lg">
            <p className="text-sm font-semibold text-white/90">Memuat Dashboard Calon Murid SPMB...</p>
            <div className="mt-4 space-y-3 animate-pulse">
              <div className="h-7 w-64 rounded-lg bg-white/20" />
              <div className="h-4 w-96 max-w-full rounded-lg bg-white/15" />
              <div className="h-3 w-full rounded-full bg-white/15" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-4 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-20 rounded-xl border border-slate-200 bg-white p-4" />
            ))}
          </div>
          <div className="h-48 rounded-2xl border border-slate-200 bg-white p-6 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    const noApplicant = error.toLowerCase().includes('tidak ditemukan');
    return (
      <div className="min-h-screen bg-slate-50 py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-2xl border border-rose-200 bg-white p-6 sm:p-8 shadow-sm spmb-fade-up">
            <div className="flex items-start gap-3 text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-base font-bold">
                  {noApplicant ? 'Belum ada data pendaftaran pada akun ini' : 'Dashboard gagal dimuat'}
                </p>
                <p className="mt-1 text-sm text-rose-600">{error}</p>
              </div>
            </div>
            {noApplicant && (
              <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50/70 p-4 space-y-3 text-xs sm:text-sm text-rose-900">
                <p>
                  Akun Dashboard Calon Murid hanya diterbitkan panitia setelah formulir pendaftaran awal dan bukti
                  pembayaran formulir diverifikasi. Jika Anda belum mendaftar, silakan isi formulir pendaftaran awal
                  terlebih dahulu.
                </p>
                <Link
                  href="/spmb/daftar"
                  className="inline-flex rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
                >
                  Isi Formulir Pendaftaran Awal
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const badge = SELECTION_BADGE[data.selection_status] ?? SELECTION_BADGE.pending;
  const isEnrolled = data.status === 'enrolled';
  const isAcceptedFinal = data.status === 'accepted_final';
  const theme = getApplicantProgramTheme(data.program_choice, data.program_label);

  const statusLabel = isEnrolled
    ? 'Resmi Murid SMP LAB Malang'
    : isAcceptedFinal
      ? data.schedule?.uniform_enabled !== false
        ? 'Diterima Resmi — Pengambilan Seragam'
        : 'Diterima Resmi — Menunggu Aktivasi Akun'
      : badge.label;

  const pipelineSteps = [
    {
      label: '1. Akun & Verifikasi Bayar',
      done: data.payment_status === 'verified',
      active: data.payment_status !== 'verified',
    },
    {
      label: '2. Tes Akademik & Wawancara',
      done: data.selection_status === 'passed' || data.selection_status === 'failed',
      active: data.payment_status === 'verified' && ['pending', 'scheduled'].includes(data.selection_status),
    },
    {
      label: '3. Pengumuman & Daftar Ulang',
      done: isAcceptedFinal || isEnrolled,
      active: data.selection_status === 'passed' && !isAcceptedFinal && !isEnrolled,
    },
    {
      label: data.schedule?.uniform_enabled !== false ? '4. Pengambilan Seragam' : '4. Aktivasi Akun Resmi',
      done: isEnrolled,
      active: isAcceptedFinal,
    },
  ];

  const progressPercent = isEnrolled
    ? 100
    : isAcceptedFinal
      ? 85
      : data.selection_status === 'passed'
        ? 65
        : data.selection_status === 'scheduled'
          ? 45
          : data.payment_status === 'verified'
            ? 30
            : 15;

  const guidanceText = isEnrolled
    ? theme.stageGuidance.enrolled
    : isAcceptedFinal
      ? theme.stageGuidance.acceptedFinal
      : data.payment_status === 'rejected'
        ? theme.stageGuidance.paymentRejected
        : data.payment_status !== 'verified'
          ? theme.stageGuidance.paymentPending
          : data.selection_status === 'passed'
            ? theme.stageGuidance.selectionPassed
            : data.selection_status === 'failed'
              ? theme.stageGuidance.selectionFailed
              : data.selection_status === 'scheduled'
                ? theme.stageGuidance.selectionScheduled
                : theme.stageGuidance.selectionPending;

  return (
    <div className={`spmb-applicant min-h-screen py-6 sm:py-8 transition-colors duration-300 ${theme.pageBgClass}`}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
        {/* Hero Header Berbasis Program Pilihan + Animasi */}
        <ProgramDashboardHero
          theme={theme}
          fullName={data.full_name}
          registrationNo={data.registration_no}
          originSchool={data.origin_school}
          nisn={data.nisn ?? data.nis ?? '-'}
          gender={data.gender}
          motherName={data.mother_name}
          statusLabel={statusLabel}
          statusBadgeClass={badge.color}
          progressPercent={progressPercent}
          isPassedOrEnrolled={data.selection_status === 'passed' || isEnrolled || isAcceptedFinal}
        />

        {/* Alur 4 Tahap + Panduan Kontekstual Program */}
        <ProgramPipelineStepper
          theme={theme}
          steps={pipelineSteps}
          guidanceText={guidanceText}
        />

        {(data.login_expires_at || data.document_deadline_at || data.document_extension_until) && (
          <section className="grid gap-3 md:grid-cols-2" aria-label="Batas waktu akses SPMB">
            {data.login_expires_at && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wide text-blue-700">Batas aktivasi akun</p>
                <p className="mt-1 text-sm font-semibold text-blue-950">{formatDateTime(data.login_expires_at)}</p>
                <p className="mt-1 text-xs text-blue-800">Login pertama perlu dilakukan sebelum batas ini.</p>
              </div>
            )}
            {(data.document_deadline_at || data.document_extension_until) && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Batas pengumpulan berkas</p>
                <p className="mt-1 text-sm font-semibold text-amber-950">
                  {formatDateTime(data.document_extension_until ?? data.document_deadline_at)}
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  {data.document_extension_until ? 'Batas sudah diperpanjang oleh panitia selama 3 × 24 jam.' : 'Batas awal adalah 3 × 24 jam sejak akun diterbitkan.'}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Panel Informatif Khusus Program (Tahfiz / Inklusi / ICP / Reguler) */}
        <ProgramSpecificInfoPanel theme={theme} />

        {/* Jadwal resmi SPMB dari panitia */}
        {data.schedule?.is_published && (
          <div className={`rounded-2xl border p-5 sm:p-6 shadow-xs spmb-fade-up spmb-delay-2 ${theme.accentCardBorderClass} ${theme.accentSoftBgClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className={`h-5 w-5 ${theme.accentTextClass}`} aria-hidden="true" />
                <h2 className="font-pub-heading text-base sm:text-lg font-bold text-[#062940]">
                  Jadwal Resmi SPMB {data.schedule.academic_year ? `Tahun Ajaran ${data.schedule.academic_year}` : ''}
                </h2>
              </div>
              <span className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${theme.tabActiveClass}`}>
                Pemberitahuan Panitia
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl bg-white border border-slate-200/70 p-3.5 spmb-card-lift">
                <p className="text-[11px] font-bold uppercase text-slate-500">Pendaftaran</p>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  {formatDateOnly(data.schedule.registration_start)} — {formatDateOnly(data.schedule.registration_end)}
                </p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-3.5 spmb-card-lift">
                <p className="text-[11px] font-bold uppercase text-slate-500">Ujian Seleksi</p>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  {formatDateOnly(data.schedule.exam_date)}
                  {data.schedule.exam_time ? ` • ${data.schedule.exam_time} WIB` : ''}
                </p>
                {data.schedule.exam_location && (
                  <p className="mt-0.5 text-[11px] text-slate-500">{data.schedule.exam_location}</p>
                )}
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-3.5 spmb-card-lift">
                <p className="text-[11px] font-bold uppercase text-slate-500">Wawancara</p>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  {formatDateOnly(data.schedule.interview_date)}
                  {data.schedule.interview_time ? ` • ${data.schedule.interview_time} WIB` : ''}
                </p>
                {data.schedule.interview_location && (
                  <p className="mt-0.5 text-[11px] text-slate-500">{data.schedule.interview_location}</p>
                )}
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-3.5 spmb-card-lift">
                <p className="text-[11px] font-bold uppercase text-slate-500">Pengumuman Hasil</p>
                <p className="mt-1 text-xs font-semibold text-slate-800">{formatDateOnly(data.schedule.announcement_date)}</p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-3.5 spmb-card-lift">
                <p className="text-[11px] font-bold uppercase text-slate-500">Daftar Ulang</p>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  {formatDateOnly(data.schedule.re_registration_start)} — {formatDateOnly(data.schedule.re_registration_end)}
                </p>
              </div>
              {data.schedule.registration_fee_note && (
                <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3.5 spmb-card-lift">
                  <p className="text-[11px] font-bold uppercase text-amber-700">Biaya Formulir</p>
                  <p className="mt-1 text-xs font-semibold text-amber-900">{data.schedule.registration_fee_note}</p>
                </div>
              )}
            </div>
            {data.schedule.notes && (
              <p className="mt-3 rounded-xl bg-white/85 border border-slate-200/70 p-3 text-[11px] text-slate-700 leading-relaxed">
                {data.schedule.notes}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 spmb-fade-up">{error}</div>
        )}
        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 spmb-fade-up">{feedback}</div>
        )}

        {/* Tahap 4: Resmi Diterima & Aktif */}
        {isEnrolled && data.student && (
          <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-teal-50 p-6 shadow-sm spmb-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold text-emerald-800 mb-2">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  AKTIVASI PORTAL SELESAI
                </span>
                <h2 className="font-pub-heading text-lg sm:text-xl font-bold text-emerald-950">
                  Selamat! Anda Resmi Diterima Sebagai Murid SMP LAB Malang
                </h2>
                <p className="mt-1 text-sm text-emerald-900">
                  NIS Resmi: <span className="font-mono font-bold">{data.student.nis}</span> • Program:{' '}
                  <span className="font-semibold">{theme.displayTitle}</span>
                </p>
                <p className="mt-2 text-xs text-emerald-700">
                  Informasi akun resmi Murid &amp; akun Portal Orang Tua utama telah dikirimkan melalui WhatsApp.
                </p>
              </div>
              <Link
                href="/portal/siswa"
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
              >
                Masuk ke Portal Murid
              </Link>
            </div>
          </div>
        )}

        {/* Tahap 2: Jadwal Ujian & Wawancara (dengan keterangan khusus program) */}
        <div className="grid gap-4 md:grid-cols-2 spmb-fade-up spmb-delay-3">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs spmb-card-lift">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-pub-heading text-base font-bold text-[#062940]">Jadwal Ujian Seleksi</h2>
                <p className={`mt-0.5 text-[11px] font-semibold ${theme.accentTextClass}`}>
                  {theme.examCardSubtitle}
                </p>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${theme.accentSoftBgClass} ${theme.accentTextClass}`}>
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">{formatDateTime(data.exam_schedule_at)}</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Lokasi / Tautan: {data.exam_location ?? 'Menunggu informasi panitia'}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs spmb-card-lift">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-pub-heading text-base font-bold text-[#062940]">Jadwal Wawancara</h2>
                <p className={`mt-0.5 text-[11px] font-semibold ${theme.accentTextClass}`}>
                  {theme.interviewCardSubtitle}
                </p>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${theme.accentSoftBgClass} ${theme.accentTextClass}`}>
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">{formatDateTime(data.interview_schedule_at)}</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Lokasi / Tautan: {data.interview_location ?? 'Menunggu informasi panitia'}</span>
            </p>
          </div>
        </div>

        {data.selection_notes && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-2xs spmb-fade-up">
            <span className="font-bold text-[#062940]">Catatan Panitia Seleksi:</span> {data.selection_notes}
          </div>
        )}

        {/* Banner Pengumuman Kelulusan Seleksi (tanpa menampilkan angka nilai internal) */}
        {data.selection_status === 'passed' && !isEnrolled && (
          <div className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-sky-50 p-5 sm:p-6 shadow-sm spmb-fade-up">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  PENGUMUMAN KELULUSAN SELEKSI
                </span>
                <h2 className="font-pub-heading text-base sm:text-lg font-bold text-slate-900">
                  Selamat! Ananda Dinyatakan Lulus &amp; Diterima di Program {data.program_label || theme.shortTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Silakan lanjutkan tahap <strong>Daftar Ulang</strong>. Pembayaran <strong>Daftar Ulang</strong> dilakukan dengan mengakses tautan sistem Virtual Account UM untuk melihat &amp; membuat tagihan (generate VA), sedangkan <strong>Pembayaran Seragam</strong> ditransfer ke rekening sekolah terpisah.
                </p>
                {data.schedule?.dpp_fee_note && (
                  <p className="text-xs font-medium text-emerald-900">
                    Catatan Biaya Daftar Ulang: {data.schedule.dpp_fee_note}
                  </p>
                )}
              </div>
              {data.schedule?.dpp_va_portal_url && /^https?:\/\//i.test(data.schedule.dpp_va_portal_url) ? (
                <a
                  href={data.schedule.dpp_va_portal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A3D62] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#062940] transition-colors"
                >
                  <span>Buka Portal Generate VA Daftar Ulang (UM)</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <span className="inline-flex shrink-0 items-center rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
                  Link Portal Generate VA UM segera diinformasikan panitia
                </span>
              )}
            </div>
          </div>
        )}

        {data.selection_status === 'failed' && !isEnrolled && (
          <div className="rounded-2xl border-2 border-rose-200 bg-gradient-to-r from-rose-50 via-white to-slate-50 p-5 sm:p-6 shadow-sm spmb-fade-up">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-0.5 text-[11px] font-bold text-rose-800">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                PENGUMUMAN HASIL SELEKSI
              </span>
              <h2 className="font-pub-heading text-base sm:text-lg font-bold text-slate-900">
                Mohon Maaf — Ananda Dinyatakan Tidak Diterima pada Program {data.program_label || theme.shortTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Terima kasih telah berpartisipasi dalam seleksi SPMB SMP Laboratorium UM Malang.
              </p>
            </div>
          </div>
        )}

        {/* Ringkasan Bukti Pembayaran Digital & Status Seragam ketika sudah diterima / enrolled */}
        {(isEnrolled || isAcceptedFinal || Boolean(data.re_registration?.dpp_paid_verified) || Boolean(data.re_registration?.uniform_paid_verified)) && data.re_registration && (
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-xs space-y-4 spmb-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-pub-heading text-base sm:text-lg font-bold text-slate-900">
                  {data.schedule?.uniform_enabled !== false
                    ? 'Bukti Pembayaran Digital Daftar Ulang & Status Penyerahan Seragam'
                    : 'Bukti Pembayaran Digital Daftar Ulang'}
                </h2>
                <p className="text-xs text-slate-500">
                  {data.schedule?.uniform_enabled !== false
                    ? 'Unduh kwitansi resmi pembayaran Daftar Ulang & Seragam yang telah diverifikasi panitia.'
                    : 'Unduh kwitansi resmi pembayaran Daftar Ulang yang telah diverifikasi panitia.'}
                </p>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">1. Pembayaran Daftar Ulang</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${data.re_registration.dpp_paid_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {data.re_registration.dpp_paid_verified ? 'Lunas Terverifikasi' : 'Menunggu Verifikasi'}
                    </span>
                  </div>
                  {data.re_registration.dpp_receipt_no && (
                    <p className="mt-1 text-xs text-slate-600">
                      No. Kwitansi: <span className="font-mono font-bold text-slate-900">{data.re_registration.dpp_receipt_no}</span>
                    </p>
                  )}
                </div>
                {data.re_registration.dpp_paid_verified && (
                  <button
                    type="button"
                    disabled={downloadingReceipt === 'dpp'}
                    onClick={() => handleDownloadDigitalReceipt('dpp')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingReceipt === 'dpp' ? 'Mengunduh...' : 'Unduh Bukti Pembayaran Daftar Ulang (PDF)'}
                  </button>
                )}
              </div>

              {data.schedule?.uniform_enabled !== false && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">2. Pembayaran Seragam</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${data.re_registration.uniform_paid_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {data.re_registration.uniform_paid_verified ? 'Lunas Terverifikasi' : 'Menunggu Verifikasi'}
                    </span>
                  </div>
                  {data.re_registration.uniform_receipt_no && (
                    <p className="mt-1 text-xs text-slate-600">
                      No. Kwitansi: <span className="font-mono font-bold text-slate-900">{data.re_registration.uniform_receipt_no}</span>
                    </p>
                  )}
                </div>
                {data.re_registration.uniform_paid_verified && (
                  <button
                    type="button"
                    disabled={downloadingReceipt === 'uniform'}
                    onClick={() => handleDownloadDigitalReceipt('uniform')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingReceipt === 'uniform' ? 'Mengunduh...' : 'Unduh Bukti Pembayaran Seragam (PDF)'}
                  </button>
                )}
              </div>
              )}
            </div>

            {data.schedule?.uniform_enabled !== false && (data.uniforms?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <PackageCheck className="h-4 w-4 text-emerald-700" />
                  <span>Checklist Penerimaan Item Seragam</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {data.uniforms?.map((u) => (
                    <div key={u.uniform_item_id} className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{u.item_name ?? u.uniform_item?.name ?? 'Seragam'}</p>
                        <p className="text-[11px] text-slate-500">Ukuran: {u.size ?? '-'}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${u.is_delivered ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                        {u.is_delivered ? 'Sudah Diterima' : 'Belum Diterima'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tahap 3: Form Daftar Ulang & Pengisian Data Lengkap (hanya terbuka bila lulus seleksi) */}
        {data.can_re_register && !isEnrolled && !isAcceptedFinal && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs spmb-fade-up spmb-delay-5">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-pub-heading text-lg sm:text-xl font-bold text-[#062940]">
                  Tahap 3: Daftar Ulang &amp; Pengisian Data Lengkap
                </h2>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold ${theme.accentSoftBgClass} ${theme.accentTextClass}`}>
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Jalur {theme.shortTitle}</span>
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Lengkapi data diri, orang tua, asal sekolah, serta berkas dan pembayaran daftar ulang agar data Anda dan orang tua masuk ke database sekolah.
              </p>
              {data.status === 're_registration_submitted' && (
                <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <strong>Data Daftar Ulang Sudah Terkirim.</strong> Panitia sedang memverifikasi Pembayaran Daftar Ulang, Pembayaran Seragam, serta Berkas &amp; Data Anda. Bila perlu perbaikan sebelum disetujui, Anda masih dapat memperbarui lalu kirim ulang.
                </div>
              )}
              {theme.code === 'inklusi' && (
                <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs text-emerald-900">
                  <strong>Catatan Program Inklusi:</strong> Mohon isi kolom <em>Berkebutuhan Khusus</em> &amp; <em>Riwayat Kesehatan</em> pada tab 1 secara rinci agar Guru Pendamping Khusus (GPK) dapat menyiapkan Program Pembelajaran Individual (PPI) dengan optimal.
                </p>
              )}
              {data.status === 'revision' && data.re_registration?.notes && (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Perlu Revisi dari Admin:</strong> {data.re_registration.notes}
                </div>
              )}
            </div>

            {/* Navigasi data daftar ulang (3 tab berurutan) */}
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                {
                  id: 'payment',
                  label: data.schedule?.uniform_enabled !== false ? '1. Upload Daftar Ulang & Seragam' : '1. Upload Daftar Ulang',
                },
                { id: 'profile', label: '2. Pengisian Data (Diri, Ortu, Wali & Asal Sekolah)' },
                { id: 'docs', label: '3. Upload Berkas' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? theme.tabActiveClass
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {lastSavedAt && (
              <p className="mt-2 text-xs text-slate-500">
                Terakhir disimpan pukul <span className="font-semibold text-slate-700">{lastSavedAt}</span>.
              </p>
            )}

            <form noValidate onSubmit={(e) => handleSubmitReRegistration(e, false)} className="mt-5 space-y-5 spmb-fade-up">
            {activeTab === 'profile' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                  <input value={personal.full_name} onChange={(e) => setPersonal({ ...personal, full_name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Panggilan</label>
                  <input placeholder="Sesuai panggilan sehari-hari" value={personal.nickname} onChange={(e) => setPersonal({ ...personal, nickname: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NIK Murid (16 Digit)</label>
                  <input value={personal.nik} onChange={(e) => setPersonal({ ...personal, nik: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nomor Kartu Keluarga (KK)</label>
                  <input value={personal.kk_number} onChange={(e) => setPersonal({ ...personal, kk_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">No. Registrasi Akta Lahir</label>
                  <input placeholder="Nomor pada kutipan akta kelahiran" value={personal.akta_reg_no} onChange={(e) => setPersonal({ ...personal, akta_reg_no: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NISN</label>
                  <input value={personal.nisn} onChange={(e) => setPersonal({ ...personal, nisn: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jenis Kelamin</label>
                  <select value={personal.gender} onChange={(e) => setPersonal({ ...personal, gender: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Agama</label>
                  <input value={personal.religion} onChange={(e) => setPersonal({ ...personal, religion: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Kewarganegaraan</label>
                  <input value={personal.nationality} onChange={(e) => setPersonal({ ...personal, nationality: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tempat Lahir</label>
                  <input value={personal.birth_place} onChange={(e) => setPersonal({ ...personal, birth_place: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tanggal Lahir</label>
                  <input type="date" value={personal.birth_date} onChange={(e) => setPersonal({ ...personal, birth_date: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nomor WhatsApp Murid</label>
                  <input value={personal.whatsapp_number} onChange={(e) => setPersonal({ ...personal, whatsapp_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Email Murid <span className="text-slate-500 font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="email"
                    placeholder="Kosongkan bila murid belum punya email, atau isi email orang tua sementara"
                    value={personal.email}
                    onChange={(e) => setPersonal({ ...personal, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Tidak wajib membuat email baru untuk murid; dapat diisi email Orang Tua sementara atau dikosongkan.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Berkebutuhan Khusus</label>
                  <input placeholder="Tidak Ada / Tuna Rungu / Lainnya" value={personal.special_needs} onChange={(e) => setPersonal({ ...personal, special_needs: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Golongan Darah</label>
                  <select value={personal.blood_type} onChange={(e) => setPersonal({ ...personal, blood_type: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="">Belum Diketahui</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="AB">AB</option>
                    <option value="O">O</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Status Yatim / Piatu</label>
                  <select value={personal.orphan_status} onChange={(e) => setPersonal({ ...personal, orphan_status: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="Tidak">Tidak (Orang Tua Lengkap)</option>
                    <option value="Yatim">Yatim</option>
                    <option value="Piatu">Piatu</option>
                    <option value="Yatim Piatu">Yatim Piatu</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Bahasa Sehari-hari di Rumah</label>
                  <input value={personal.home_language} onChange={(e) => setPersonal({ ...personal, home_language: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div className="md:col-span-2 grid gap-4 sm:grid-cols-4 rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Anak Ke-</label>
                    <input type="number" min="1" value={personal.child_order} onChange={(e) => setPersonal({ ...personal, child_order: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Jml. Saudara Kandung</label>
                    <input type="number" min="0" value={personal.siblings_count} onChange={(e) => setPersonal({ ...personal, siblings_count: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Jml. Saudara Tiri</label>
                    <input type="number" min="0" value={personal.siblings_step_count} onChange={(e) => setPersonal({ ...personal, siblings_step_count: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Jml. Saudara Angkat</label>
                    <input type="number" min="0" value={personal.siblings_foster_count} onChange={(e) => setPersonal({ ...personal, siblings_foster_count: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                  </div>
                </div>
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Alamat Sesuai KTP / Kartu Keluarga (KK)
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700">Alamat Lengkap (Sesuai KTP/KK)</label>
                      <textarea
                        rows={2}
                        value={personal.ktp_address}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_address: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { address: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">RT / RW (KTP/KK)</label>
                      <input
                        placeholder="001 / 002"
                        value={personal.ktp_rt_rw}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_rt_rw: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { rt_rw: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kode Pos (KTP/KK)</label>
                      <input
                        value={personal.ktp_postal_code}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_postal_code: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { postal_code: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Dusun / Lingkungan (KTP/KK)</label>
                      <input
                        value={personal.ktp_dusun}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_dusun: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { dusun: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kelurahan / Desa (KTP/KK)</label>
                      <input
                        value={personal.ktp_village}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_village: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { village: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kecamatan (KTP/KK)</label>
                      <input
                        value={personal.ktp_district}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_district: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { district: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten (KTP/KK)</label>
                      <input
                        value={personal.ktp_city}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_city: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { city: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Provinsi (KTP/KK)</label>
                      <input
                        value={personal.ktp_province}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPersonal((prev) => ({
                            ...prev,
                            ktp_province: val,
                            ...(prev.domicile_same_as_ktp === 'true' ? { province: val } : {}),
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <AddressPreviewMap
                      title="Peta Cross-Check Alamat Sesuai KTP / KK"
                      address={personal.ktp_address}
                      village={personal.ktp_village}
                      district={personal.ktp_district}
                      city={personal.ktp_city}
                      province={personal.ktp_province}
                      latitude={personal.ktp_latitude}
                      longitude={personal.ktp_longitude}
                      onCoordinatesChange={(lat, lng) =>
                        setPersonal((prev) => ({
                          ...prev,
                          ktp_latitude: lat,
                          ktp_longitude: lng,
                          ...(prev.domicile_same_as_ktp === 'true' ? { latitude: lat, longitude: lng } : {}),
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      Alamat Domisili (Tempat Tinggal Saat Ini)
                    </h4>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={personal.domicile_same_as_ktp === 'true'}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPersonal((prev) => ({
                            ...prev,
                            domicile_same_as_ktp: checked ? 'true' : 'false',
                            ...(checked
                              ? {
                                  address: prev.ktp_address,
                                  rt_rw: prev.ktp_rt_rw,
                                  dusun: prev.ktp_dusun,
                                  village: prev.ktp_village,
                                  district: prev.ktp_district,
                                  city: prev.ktp_city,
                                  province: prev.ktp_province,
                                  postal_code: prev.ktp_postal_code,
                                  latitude: prev.ktp_latitude,
                                  longitude: prev.ktp_longitude,
                                }
                              : {}),
                          }));
                        }}
                      />
                      Alamat domisili sama dengan alamat KTP / KK
                    </label>
                  </div>

                  {personal.domicile_same_as_ktp === 'true' ? (
                    <p className="text-xs text-slate-600">
                      Alamat domisili menggunakan alamat &amp; titik koordinat sesuai KTP/KK di atas. Hilangkan centang bila tempat tinggal saat ini berbeda.
                    </p>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-slate-700">Alamat Lengkap Domisili</label>
                        <textarea rows={2} value={personal.address} onChange={(e) => setPersonal({ ...personal, address: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">RT / RW Domisili</label>
                        <input placeholder="001 / 002" value={personal.rt_rw} onChange={(e) => setPersonal({ ...personal, rt_rw: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kode Pos Domisili</label>
                        <input value={personal.postal_code} onChange={(e) => setPersonal({ ...personal, postal_code: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Dusun / Lingkungan Domisili</label>
                        <input value={personal.dusun} onChange={(e) => setPersonal({ ...personal, dusun: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kelurahan / Desa Domisili</label>
                        <input value={personal.village} onChange={(e) => setPersonal({ ...personal, village: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kecamatan Domisili</label>
                        <input value={personal.district} onChange={(e) => setPersonal({ ...personal, district: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten Domisili</label>
                        <input value={personal.city} onChange={(e) => setPersonal({ ...personal, city: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Provinsi Domisili</label>
                        <input value={personal.province} onChange={(e) => setPersonal({ ...personal, province: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                      </div>
                      <AddressPreviewMap
                        title="Peta Cross-Check Alamat Domisili"
                        address={personal.address}
                        village={personal.village}
                        district={personal.district}
                        city={personal.city}
                        province={personal.province}
                        latitude={personal.latitude}
                        longitude={personal.longitude}
                        onCoordinatesChange={(lat, lng) =>
                          setPersonal((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                        }
                      />
                    </div>
                  )}
                </div>

                {/* Mobilitas & Tempat Tinggal */}
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Mobilitas &amp; Tempat Tinggal Murid
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Tinggal Bersama</label>
                      <select value={personal.living_with} onChange={(e) => setPersonal({ ...personal, living_with: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                        <option value="Orang Tua">Bersama Orang Tua</option>
                        <option value="Wali">Wali / Saudara</option>
                        <option value="Kakek/Nenek">Kakek / Nenek</option>
                        <option value="Asrama / Kos">Asrama / Kos / Pesantren</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Alat Transportasi ke Sekolah</label>
                      <input
                        list="transport-options"
                        placeholder="Jalan kaki, Sepeda Motor, Antar Jemput, dll."
                        value={personal.transportation_mode}
                        onChange={(e) => setPersonal({ ...personal, transportation_mode: e.target.value })}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                      <datalist id="transport-options">
                        <option value="Jalan kaki" />
                        <option value="Sepeda" />
                        <option value="Sepeda Motor" />
                        <option value="Angkutan Umum / Ojek" />
                        <option value="Antar Jemput / Kendaraan Pribadi" />
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Jarak Rumah ke Sekolah (km)</label>
                      <input type="number" step="0.1" min="0" placeholder="Contoh: 2.5" value={personal.distance_km} onChange={(e) => setPersonal({ ...personal, distance_km: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Waktu Tempuh (menit)</label>
                      <input type="number" min="0" placeholder="Contoh: 15" value={personal.travel_time_minutes} onChange={(e) => setPersonal({ ...personal, travel_time_minutes: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>
                </div>

                {/* Bagian C: Kesehatan & Data Fisik */}
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Kesehatan &amp; Data Periodik Fisik (Buku Induk Bagian C)
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Tinggi Badan (cm)</label>
                      <input type="number" min="30" max="250" placeholder="Contoh: 150" value={personal.height_cm} onChange={(e) => setPersonal({ ...personal, height_cm: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Berat Badan (kg)</label>
                      <input type="number" min="10" max="200" placeholder="Contoh: 45" value={personal.weight_kg} onChange={(e) => setPersonal({ ...personal, weight_kg: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Lingkar Kepala (cm)</label>
                      <input type="number" min="20" max="100" placeholder="Contoh: 54" value={personal.head_circumference_cm} onChange={(e) => setPersonal({ ...personal, head_circumference_cm: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Riwayat Penyakit yang Pernah Diderita</label>
                      <input placeholder="Kosongkan atau isi Tidak Ada bila tidak ada" value={personal.medical_history} onChange={(e) => setPersonal({ ...personal, medical_history: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kelainan Jasmani / Catatan Fisik</label>
                      <input placeholder="Kosongkan atau isi Tidak Ada bila tidak ada" value={personal.physical_disability} onChange={(e) => setPersonal({ ...personal, physical_disability: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>
                </div>

                {/* Bagian H: Kegemaran & Minat Bakat */}
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Kegemaran, Cita-Cita &amp; Minat Bakat (Buku Induk Bagian H)
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Hobi / Kegemaran Utama</label>
                      <input placeholder="Contoh: Membaca, Robotika" value={personal.hobby} onChange={(e) => setPersonal({ ...personal, hobby: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Cita-Cita</label>
                      <input placeholder="Contoh: Dokter, Insinyur, Guru" value={personal.aspiration} onChange={(e) => setPersonal({ ...personal, aspiration: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Minat Bidang Kesenian</label>
                      <input placeholder="Contoh: Musik, Lukis, Tari" value={personal.arts_interest} onChange={(e) => setPersonal({ ...personal, arts_interest: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Minat Bidang Olahraga</label>
                      <input placeholder="Contoh: Basket, Bulu Tangkis, Renang" value={personal.sports_interest} onChange={(e) => setPersonal({ ...personal, sports_interest: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700">Minat Kemasyarakatan / Organisasi</label>
                      <input placeholder="Contoh: OSIS, Pramuka, PMR" value={personal.organization_interest} onChange={(e) => setPersonal({ ...personal, organization_interest: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-700 leading-relaxed max-w-3xl">
                    Lengkapi data <strong>Ayah</strong>, <strong>Ibu</strong>, dan <strong>Wali (jika ada)</strong> agar tercatat di Buku Induk &amp; Database Sekolah. Pilih satu sebagai <strong>Kontak Utama</strong> untuk menerima akun Portal Orang Tua.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                      Ayah {parents.some((p) => p.parent_type === 'ayah' && p.name.trim()) ? '✓' : ''}
                    </span>
                    <span className="rounded-full bg-white border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                      Ibu {parents.some((p) => p.parent_type === 'ibu' && p.name.trim()) ? '✓' : ''}
                    </span>
                    {!parents.some((p) => p.parent_type === 'wali') ? (
                      <button
                        type="button"
                        onClick={() => setParents([...parents, emptyParent('wali', false)])}
                        className="rounded-full bg-[#0A3D62] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#062940]"
                      >
                        + Isi Data Wali
                      </button>
                    ) : (
                      <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                        Wali Ditampilkan ✓
                      </span>
                    )}
                  </div>
                </div>
                {parents.map((p, idx) => {
                  const ktpDocCode = `KTP_${p.parent_type.toUpperCase()}`;
                  const existingKtp = data.documents?.find((d) => d.document_type.toUpperCase() === ktpDocCode);
                  const studentKtpFull = [personal.ktp_address, personal.ktp_village, personal.ktp_district, personal.ktp_city, personal.ktp_province]
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join(', ');
                  const studentDomicileFull = [personal.address, personal.village, personal.district, personal.city, personal.province]
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold uppercase text-slate-800">
                            Data {p.parent_type}
                          </span>
                          <select
                            value={p.is_alive ? 'alive' : 'deceased'}
                            onChange={(e) => updateParent(idx, { is_alive: e.target.value === 'alive' })}
                            className="rounded-md border bg-white px-2 py-1 text-xs font-medium text-slate-700"
                          >
                            <option value="alive">Masih Hidup</option>
                            <option value="deceased">Almarhum / Almarhumah</option>
                          </select>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 cursor-pointer">
                          <input
                            type="radio"
                            name="primary_parent"
                            checked={p.is_primary_contact}
                            onChange={() => updateParent(idx, { is_primary_contact: true })}
                          />
                          Akun Portal Orang Tua Utama (WA)
                        </label>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                          <input placeholder="Nama sesuai KTP" value={p.name} onChange={(e) => updateParent(idx, { name: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">NIK (16 Digit)</label>
                          <input placeholder="16 digit NIK sesuai KTP" value={p.nik} onChange={(e) => updateParent(idx, { nik: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Jenis Kelamin</label>
                          <select value={p.gender} onChange={(e) => updateParent(idx, { gender: e.target.value as 'L' | 'P' })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                            <option value="L">Laki-laki</option>
                            <option value="P">Perempuan</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tempat Lahir</label>
                          <input placeholder="Kota/Kabupaten lahir" value={p.birth_place} onChange={(e) => updateParent(idx, { birth_place: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tanggal Lahir</label>
                          <input type="date" value={p.birth_date} onChange={(e) => updateParent(idx, { birth_date: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">No. HP / WhatsApp</label>
                          <input placeholder="08xxxxxxxxxx" value={p.whatsapp_number} onChange={(e) => updateParent(idx, { whatsapp_number: e.target.value, phone: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Email</label>
                          <input placeholder="email@contoh.com" type="email" value={p.email} onChange={(e) => updateParent(idx, { email: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Agama</label>
                          <input placeholder="Islam / Kristen / Lainnya" value={p.religion} onChange={(e) => updateParent(idx, { religion: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Kewarganegaraan</label>
                          <input value={p.nationality} onChange={(e) => updateParent(idx, { nationality: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Kebutuhan Khusus</label>
                          <input placeholder="Tidak Ada" value={p.special_needs} onChange={(e) => updateParent(idx, { special_needs: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Pendidikan Terakhir</label>
                          <select value={p.education} onChange={(e) => updateParent(idx, { education: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                            <option value="SD">SD / Sederajat</option>
                            <option value="SMP">SMP / Sederajat</option>
                            <option value="SMA">SMA / SMK / Sederajat</option>
                            <option value="D1">D1</option>
                            <option value="D2">D2</option>
                            <option value="D3">D3</option>
                            <option value="S1">S1 / D4</option>
                            <option value="S2">S2</option>
                            <option value="S3">S3</option>
                            <option value="Tidak Sekolah">Lainnya / Tidak Sekolah</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Pekerjaan</label>
                          <input placeholder="Contoh: Karyawan Swasta, Guru, Wiraswasta" value={p.occupation} onChange={(e) => updateParent(idx, { occupation: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Penghasilan per Bulan</label>
                          <input
                            list={`income-options-${idx}`}
                            placeholder="Pilih atau ketik nominal"
                            value={p.income_range}
                            onChange={(e) => updateParent(idx, { income_range: e.target.value })}
                            className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                          />
                          <datalist id={`income-options-${idx}`}>
                            <option value="< Rp 1.000.000" />
                            <option value="Rp 1.000.000 - Rp 2.500.000" />
                            <option value="Rp 2.500.000 - Rp 5.000.000" />
                            <option value="Rp 5.000.000 - Rp 10.000.000" />
                            <option value="> Rp 10.000.000" />
                            <option value="Tidak Berpenghasilan" />
                          </datalist>
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-slate-700">Alamat Tempat Kerja (Opsional)</label>
                          <input placeholder="Nama instansi / perusahaan & alamat kerja" value={p.work_address} onChange={(e) => updateParent(idx, { work_address: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>

                        {/* Alamat Sesuai KTP Orang Tua + Map */}
                        <div className="md:col-span-2 rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-800">
                              Alamat Sesuai KTP ({p.parent_type.toUpperCase()})
                            </label>
                            {studentKtpFull && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateParent(idx, {
                                    ktp_address: studentKtpFull,
                                    ktp_latitude: personal.ktp_latitude,
                                    ktp_longitude: personal.ktp_longitude,
                                    ...(p.domicile_same_as_ktp
                                      ? {
                                          address: studentKtpFull,
                                          latitude: personal.ktp_latitude,
                                          longitude: personal.ktp_longitude,
                                        }
                                      : {}),
                                  })
                                }
                                className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Salin Alamat KTP Murid
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Jalan, No. Rumah, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten, Provinsi sesuai KTP"
                            value={p.ktp_address}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateParent(idx, {
                                ktp_address: val,
                                ...(p.domicile_same_as_ktp ? { address: val } : {}),
                              });
                            }}
                            className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                          />
                          <AddressPreviewMap
                            compact
                            title={`Peta Cross-Check Alamat KTP (${p.parent_type.toUpperCase()})`}
                            address={p.ktp_address}
                            latitude={p.ktp_latitude}
                            longitude={p.ktp_longitude}
                            onCoordinatesChange={(lat, lng) =>
                              updateParent(idx, {
                                ktp_latitude: lat,
                                ktp_longitude: lng,
                                ...(p.domicile_same_as_ktp ? { latitude: lat, longitude: lng } : {}),
                              })
                            }
                          />
                        </div>

                        {/* Alamat Domisili Orang Tua + Map */}
                        {(() => {
                          const father = parents.find((row) => row.parent_type === 'ayah');
                          const fatherDomicileAddress = father
                            ? (father.domicile_same_as_ktp ? father.ktp_address : father.address)
                            : '';
                          const fatherDomicileLat = father
                            ? (father.domicile_same_as_ktp ? father.ktp_latitude : father.latitude)
                            : '';
                          const fatherDomicileLng = father
                            ? (father.domicile_same_as_ktp ? father.ktp_longitude : father.longitude)
                            : '';

                          return (
                        <div className="md:col-span-2 rounded-lg border border-blue-200 bg-white p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-800">
                              Alamat Domisili Saat Ini ({p.parent_type.toUpperCase()})
                            </label>
                            <div className="flex flex-wrap items-center gap-3">
                              {p.parent_type !== 'ayah' && (
                                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(p.domicile_same_as_father)}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      updateParent(idx, {
                                        domicile_same_as_father: checked,
                                        domicile_same_as_ktp: checked ? false : p.domicile_same_as_ktp,
                                        ...(checked
                                          ? {
                                              address: fatherDomicileAddress,
                                              latitude: fatherDomicileLat,
                                              longitude: fatherDomicileLng,
                                            }
                                          : {}),
                                      });
                                    }}
                                  />
                                  Sama dengan alamat domisili Ayah
                                </label>
                              )}
                              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-800 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={p.domicile_same_as_ktp}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                      updateParent(idx, {
                                        domicile_same_as_ktp: checked,
                                        domicile_same_as_father: checked ? false : p.domicile_same_as_father,
                                        ...(checked
                                          ? {
                                              address: p.ktp_address,
                                              latitude: p.ktp_latitude,
                                              longitude: p.ktp_longitude,
                                            }
                                          : {}),
                                      });
                                    }}
                                  />
                                  Sama dengan alamat KTP
                                </label>
                                {!p.domicile_same_as_ktp && !p.domicile_same_as_father && studentDomicileFull && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateParent(idx, {
                                        address: studentDomicileFull,
                                        rt_rw: personal.rt_rw,
                                        dusun: personal.dusun,
                                        village: personal.village,
                                        district: personal.district,
                                        city: personal.city,
                                        province: personal.province,
                                        postal_code: personal.postal_code,
                                        latitude: personal.latitude,
                                        longitude: personal.longitude,
                                      })
                                    }
                                    className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    Salin Domisili Murid
                                  </button>
                                )}
                              </div>
                            </div>

                            {p.domicile_same_as_father ? (
                              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 space-y-1">
                                <p className="font-medium">
                                  Alamat domisili mengikuti alamat &amp; koordinat domisili Ayah. Hilangkan centang bila berbeda.
                                </p>
                                {fatherDomicileAddress && (
                                  <p className="text-[11px] text-emerald-800">
                                    Alamat Ayah: {fatherDomicileAddress}
                                    {fatherDomicileLat && fatherDomicileLng
                                      ? ` (${fatherDomicileLat}, ${fatherDomicileLng})`
                                      : ''}
                                  </p>
                                )}
                              </div>
                            ) : p.domicile_same_as_ktp ? (
                              <p className="text-xs text-slate-500">
                                Alamat domisili mengikuti alamat &amp; koordinat KTP di atas. Hilangkan centang bila berbeda.
                              </p>
                            ) : (
                              <>
                                <textarea
                                  rows={2}
                                  placeholder="Jalan, No. Rumah domisili sekarang"
                                  value={p.address}
                                  onChange={(e) => updateParent(idx, { address: e.target.value })}
                                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                                />
                                <div className="grid gap-3 sm:grid-cols-3 pt-1">
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">RT / RW</label>
                                    <input placeholder="001 / 002" value={p.rt_rw} onChange={(e) => updateParent(idx, { rt_rw: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Dusun / Lingkungan</label>
                                    <input value={p.dusun} onChange={(e) => updateParent(idx, { dusun: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Kelurahan / Desa</label>
                                    <input value={p.village} onChange={(e) => updateParent(idx, { village: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Kecamatan</label>
                                    <input value={p.district} onChange={(e) => updateParent(idx, { district: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Kota / Kabupaten</label>
                                    <input value={p.city} onChange={(e) => updateParent(idx, { city: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Provinsi</label>
                                    <input value={p.province} onChange={(e) => updateParent(idx, { province: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-slate-700">Kode Pos</label>
                                    <input value={p.postal_code} onChange={(e) => updateParent(idx, { postal_code: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs" />
                                  </div>
                                </div>
                                <AddressPreviewMap
                                  compact
                                  title={`Peta Cross-Check Alamat Domisili (${p.parent_type.toUpperCase()})`}
                                  address={p.address}
                                  latitude={p.latitude}
                                  longitude={p.longitude}
                                  onCoordinatesChange={(lat, lng) =>
                                    updateParent(idx, { latitude: lat, longitude: lng })
                                  }
                                />
                              </>
                            )}
                          </div>
                            );
                          })()}

                          {/* Upload Scan / Foto KTP Orang Tua */}
                          <div className="md:col-span-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 p-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-slate-800">
                                Upload Scan / Foto KTP ({p.parent_type.toUpperCase()})
                              </p>
                              <p className="text-[11px] text-slate-600">
                                {existingKtp
                                  ? `Terunggah: ${existingKtp.original_name ?? ktpDocCode} (Status: ${existingKtp.status})`
                                  : 'Format JPG, PNG, atau PDF — maksimal 2 MB'}
                              </p>
                            </div>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf"
                              disabled={uploadingDoc === ktpDocCode}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadDocument(ktpDocCode, f);
                              }}
                              className="text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {parents.length < 3 && (
                    <button
                      type="button"
                      onClick={() => setParents([...parents, emptyParent('wali', false)])}
                      className="rounded-lg border border-dashed border-slate-400 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      + Tambah Data Wali (Opsional)
                    </button>
                  )}
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="space-y-5">
                  {/* D.1 Riwayat PAUD / Pra-Sekolah */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      D.1 — Keterangan Pendidikan Sebelumnya (PAUD / TK / RA)
                    </h4>
                    <div className="flex flex-wrap gap-6">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={originSchool.paud_formal === 'true'}
                          onChange={(e) =>
                            setOriginSchool({ ...originSchool, paud_formal: e.target.checked ? 'true' : 'false' })
                          }
                        />
                        Pernah PAUD Formal / TK / RA
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={originSchool.paud_nonformal === 'true'}
                          onChange={(e) =>
                            setOriginSchool({ ...originSchool, paud_nonformal: e.target.checked ? 'true' : 'false' })
                          }
                        />
                        Pernah PAUD Nonformal (KB / TPA / SPS)
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Nama Lembaga TK / RA / PAUD Asal (Bila Ada)</label>
                      <input
                        placeholder="Contoh: TK Laboratorium UM Kota Malang"
                        value={originSchool.paud_school_name}
                        onChange={(e) => setOriginSchool({ ...originSchool, paud_school_name: e.target.value })}
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* D.2 & D.3 Asal Sekolah SD/MI & Ijazah */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      D.2 &amp; D.3 — Pendidikan Sekolah Dasar (SD/MI) &amp; Ijazah / SKHUN
                    </h4>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Nama Sekolah Asal (SD/MI)</label>
                        <input value={originSchool.school_name} onChange={(e) => setOriginSchool({ ...originSchool, school_name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">NPSN Sekolah Asal</label>
                        <input value={originSchool.npsn} onChange={(e) => setOriginSchool({ ...originSchool, npsn: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kecamatan SD / MI</label>
                        <input value={originSchool.sd_district} onChange={(e) => setOriginSchool({ ...originSchool, sd_district: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten SD / MI</label>
                        <input value={originSchool.sd_city} onChange={(e) => setOriginSchool({ ...originSchool, sd_city: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Provinsi SD / MI</label>
                        <input value={originSchool.sd_province} onChange={(e) => setOriginSchool({ ...originSchool, sd_province: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Lama Belajar di SD / MI (Tahun)</label>
                        <input type="number" min="1" max="10" value={originSchool.sd_study_duration_years} onChange={(e) => setOriginSchool({ ...originSchool, sd_study_duration_years: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Tahun Lulus</label>
                        <input type="number" value={originSchool.graduation_year} onChange={(e) => setOriginSchool({ ...originSchool, graduation_year: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Tanggal Ijazah SD / MI</label>
                        <input type="date" value={originSchool.ijazah_date} onChange={(e) => setOriginSchool({ ...originSchool, ijazah_date: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Nomor Ijazah</label>
                        <input value={originSchool.ijazah_number} onChange={(e) => setOriginSchool({ ...originSchool, ijazah_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Nomor SKHUN (Bila Ada)</label>
                        <input value={originSchool.skhun_number} onChange={(e) => setOriginSchool({ ...originSchool, skhun_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-slate-700">Alamat Sekolah Asal</label>
                        <textarea rows={2} value={originSchool.school_address} onChange={(e) => setOriginSchool({ ...originSchool, school_address: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                      </div>
                    </div>
                  </div>

                  {/* D.5 Diterima di Sekolah Ini — DIGUNAKAN SEMUA PENDAFTAR (BARU & MUTASI) */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#062940]">
                        D.5 — Diterima di Sekolah Ini (Semua Pendaftar: Murid Baru &amp; Mutasi)
                      </h4>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Wajib diisi oleh seluruh calon murid baik jalur Murid Baru maupun Murid Mutasi/Pindahan.
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Jenis Pendaftaran (Huruf D.5)</label>
                        <select value={originSchool.admission_type} onChange={(e) => setOriginSchool({ ...originSchool, admission_type: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                          <option value="Baru">Murid Baru (Lulusan SD/MI)</option>
                          <option value="Pindahan">Murid Pindahan / Mutasi Masuk</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Diterima di Tingkat / Kelas</label>
                        <select value={originSchool.admission_grade_level} onChange={(e) => setOriginSchool({ ...originSchool, admission_grade_level: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm">
                          <option value="VII">Kelas VII (Tujuh)</option>
                          <option value="VIII">Kelas VIII (Delapan)</option>
                          <option value="IX">Kelas IX (Sembilan)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Nomor Surat Penerimaan / SK (Bila Ada)</label>
                        <input
                          placeholder="Diisi bila sudah diterbitkan panitia"
                          value={originSchool.acceptance_decree_no}
                          onChange={(e) => setOriginSchool({ ...originSchool, acceptance_decree_no: e.target.value })}
                          className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Program Pilihan Diterima</label>
                        <input
                          readOnly
                          value={theme.displayTitle}
                          className="mt-1 w-full rounded-lg border bg-slate-100 px-3 py-2 text-sm text-slate-700"
                        />
                      </div>
                    </div>
                  </div>

                  {/* D.4 Khusus Penerimaan Siswa Mutasi / Pindahan */}
                  {originSchool.admission_type === 'Pindahan' && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-amber-950">
                          D.4 — Khusus Pindahan / Mutasi Masuk (Dari Sekolah Asal)
                        </h4>
                        <p className="mt-0.5 text-[11px] text-amber-800">
                          Huruf D poin 4 khusus digunakan untuk penerimaan murid pindahan/mutasi dari SMP/MTs sebelumnya.
                        </p>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Nama SMP / MTs Asal</label>
                          <input value={originSchool.transfer_from_school} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_school: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">NPSN SMP / MTs Asal</label>
                          <input value={originSchool.transfer_from_npsn} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_npsn: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Dari Tingkat / Kelas</label>
                          <input placeholder="Contoh: Kelas VII / VIII" value={originSchool.transfer_from_grade} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_grade: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tanggal Masuk Mutasi</label>
                          <input type="date" value={originSchool.transfer_date} onChange={(e) => setOriginSchool({ ...originSchool, transfer_date: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Nomor Surat Keterangan Pindah</label>
                          <input value={originSchool.transfer_letter_number} onChange={(e) => setOriginSchool({ ...originSchool, transfer_letter_number: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Tanggal Surat Keterangan Pindah</label>
                          <input type="date" value={originSchool.transfer_letter_date} onChange={(e) => setOriginSchool({ ...originSchool, transfer_letter_date: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Kecamatan SMP Asal</label>
                          <input value={originSchool.transfer_from_district} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_district: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Kota / Kabupaten SMP Asal</label>
                          <input value={originSchool.transfer_from_city} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_city: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Provinsi SMP Asal</label>
                          <input value={originSchool.transfer_from_province} onChange={(e) => setOriginSchool({ ...originSchool, transfer_from_province: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Alasan Pindah</label>
                          <input value={originSchool.transfer_reason} onChange={(e) => setOriginSchool({ ...originSchool, transfer_reason: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

            {activeTab === 'payment' && (
              <div className="space-y-5">
                {/* 1. Pembayaran Daftar Ulang (VA Sistem UM) */}
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-blue-950">
                      1. Pembayaran Daftar Ulang (Generate VA Sistem UM)
                    </h3>
                    {data.re_registration?.dpp_paid_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Lunas Terverifikasi
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {data.re_registration?.has_dpp_proof ? 'Menunggu Verifikasi Daftar Ulang' : 'Belum Unggah Bukti Daftar Ulang'}
                      </span>
                    )}
                  </div>

                  {data.schedule?.dpp_va_portal_url && /^https?:\/\//i.test(data.schedule.dpp_va_portal_url) ? (
                    <div className="rounded-lg border border-blue-200 bg-white p-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-800">Portal Generate VA &amp; Cek Tagihan Daftar Ulang (Sistem UM)</p>
                        <p className="text-[11px] text-slate-500">
                          Klik tombol untuk membuka sistem UM, cek tagihan Daftar Ulang, lalu unggah bukti bayar di bawah ini.
                        </p>
                      </div>
                      <a
                        href={data.schedule.dpp_va_portal_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A3D62] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#062940]"
                      >
                        <span>Buka Link Generate VA UM</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      Tautan Portal Generate VA Sistem UM akan tampil setelah diperbarui panitia pada menu jadwal.
                    </p>
                  )}

                  {data.schedule?.dpp_fee_note && (
                    <p className="text-xs text-blue-900 font-medium">{data.schedule.dpp_fee_note}</p>
                  )}

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-blue-950">Nominal Pembayaran Daftar Ulang (Rp)</label>
                      <input
                        type="number"
                        value={dppAmount}
                        onChange={(e) => setDppAmount(e.target.value)}
                        placeholder="Contoh: 3500000"
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-blue-950">Upload Bukti Transfer Daftar Ulang (JPG/PNG/PDF)</label>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={(e) => setDppProof(e.target.files?.[0] ?? null)}
                        className="mt-1 block w-full text-xs text-slate-700"
                      />
                    </div>
                  </div>

                  {(data.re_registration?.dpp_reject_reason || data.re_registration?.dpp_rejection_reason) && !data.re_registration.dpp_paid_verified && (
                    <p className="text-xs font-medium text-rose-700">
                      Catatan Revisi Pembayaran Daftar Ulang: {data.re_registration.dpp_reject_reason || data.re_registration.dpp_rejection_reason}
                    </p>
                  )}

                  {data.re_registration?.dpp_paid_verified && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-xs font-semibold text-emerald-900">
                        Bukti Pembayaran Digital Daftar Ulang ({data.re_registration.dpp_receipt_no ?? 'Terverifikasi'}) siap diunduh.
                      </p>
                      <button
                        type="button"
                        disabled={downloadingReceipt === 'dpp'}
                        onClick={() => handleDownloadDigitalReceipt('dpp')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingReceipt === 'dpp' ? 'Mengunduh...' : 'Unduh Kwitansi Daftar Ulang (PDF)'}
                      </button>
                    </div>
                  )}
                </div>

                {data.schedule?.uniform_enabled !== false && (
                <>
                {/* 2. Pembayaran Seragam (Rekening Sekolah Seragam) */}
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-teal-950">
                      2. Pembayaran Seragam &amp; Perlengkapan (Rekening Sekolah Khusus Seragam)
                    </h3>
                    {data.re_registration?.uniform_paid_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Lunas Terverifikasi
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {data.re_registration?.has_uniform_proof ? 'Menunggu Verifikasi Seragam' : 'Belum Unggah Bukti Seragam'}
                      </span>
                    )}
                  </div>

                  {data.schedule?.uniform_account_number ? (
                    <CopyableVaBox
                      bankName={data.schedule.uniform_bank_name ?? undefined}
                      vaNumber={data.schedule.uniform_account_number}
                      accountName={data.schedule.uniform_account_name ?? undefined}
                      feeNote={data.schedule.uniform_fee_note ?? undefined}
                      title="Rekening Sekolah Khusus Pembayaran Seragam"
                    />
                  ) : (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      Nomor rekening sekolah khusus pembayaran seragam sedang menunggu konfirmasi resmi Bendahara Sekolah (Bu Ayun). Anda tetap dapat memilih ukuran seragam terlebih dahulu dan mengunggah bukti transfer saat nomor rekening aktif.
                    </p>
                  )}

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-teal-950">Nominal Pembayaran Seragam (Rp)</label>
                      <input
                        type="number"
                        value={uniformAmount}
                        onChange={(e) => setUniformAmount(e.target.value)}
                        placeholder="Contoh: 1250000"
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-teal-950">Upload Bukti Transfer Seragam (JPG/PNG/PDF)</label>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={(e) => setUniformProof(e.target.files?.[0] ?? null)}
                        className="mt-1 block w-full text-xs text-slate-700"
                      />
                    </div>
                  </div>

                  {(data.re_registration?.uniform_reject_reason || data.re_registration?.uniform_rejection_reason) && !data.re_registration.uniform_paid_verified && (
                    <p className="text-xs font-medium text-rose-700">
                      Catatan Revisi Seragam: {data.re_registration.uniform_reject_reason || data.re_registration.uniform_rejection_reason}
                    </p>
                  )}

                  {data.re_registration?.uniform_paid_verified && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-xs font-semibold text-emerald-900">
                        Bukti Pembayaran Digital Seragam ({data.re_registration.uniform_receipt_no ?? 'Terverifikasi'}) siap diunduh.
                      </p>
                      <button
                        type="button"
                        disabled={downloadingReceipt === 'uniform'}
                        onClick={() => handleDownloadDigitalReceipt('uniform')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingReceipt === 'uniform' ? 'Mengunduh...' : 'Unduh Kwitansi Seragam (PDF)'}
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Pilihan Ukuran & Status Penyerahan Seragam */}
                {(data.uniform_items?.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <PackageCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
                        <h3 className="text-sm font-bold text-slate-900">
                          3. Pilihan Ukuran &amp; Checklist Penerimaan Seragam
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        Checklist penerimaan diperbarui otomatis oleh Tim Seragam panitia
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {data.uniform_items?.map((item) => {
                        const existingEntry = data.uniforms?.find((u) => u.uniform_item_id === item.id);
                        const currentSel = uniformSelections[item.id] ?? {
                          size: existingEntry?.size ?? '',
                          quantity: existingEntry?.quantity ?? 1,
                        };
                        const sizes =
                          Array.isArray(item.available_sizes) && item.available_sizes.length > 0
                            ? item.available_sizes
                            : ['S', 'M', 'L', 'XL', 'XXL', '3XL', 'All Size'];

                        return (
                          <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-slate-900">{item.name}</p>
                                <p className="text-[11px] text-slate-500">{item.category ?? 'Seragam Sekolah'}</p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  existingEntry?.is_delivered
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {existingEntry?.is_delivered ? 'Sudah Diterima' : 'Belum Diterima'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                value={currentSel.size}
                                onChange={(e) =>
                                  setUniformSelections((prev) => ({
                                    ...prev,
                                    [item.id]: { ...currentSel, size: e.target.value },
                                  }))
                                }
                                className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                              >
                                <option value="">-- Pilih Ukuran --</option>
                                {sizes.map((s) => (
                                  <option key={s} value={s}>
                                    Ukuran {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                </>
                )}
              </div>
            )}

            {activeTab === 'docs' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Berkas Persyaratan Daftar Ulang</h3>
                  {DOC_TYPES.map((dt) => {
                    const existing = data.documents?.find((d) => d.document_type.toUpperCase() === dt.code);
                    return (
                      <div key={dt.code} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                        <div>
                          <p className="text-sm font-medium text-slate-800">{dt.label}</p>
                          <p className="text-xs text-slate-500">
                            {existing ? `Terunggah: ${existing.original_name ?? dt.code} (${existing.status})` : 'Belum diunggah'}
                          </p>
                        </div>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf"
                          disabled={uploadingDoc === dt.code}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadDocument(dt.code, f);
                          }}
                          className="text-xs"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}
            {feedback && (
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                {feedback}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSubmitReRegistration(e, true)}
                className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Simpan Progres
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Kirim Data Lengkap Daftar Ulang'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
}
