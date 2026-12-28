'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmployeeDetailPayload, EmployeeFormValues, employeesApi } from '@/features/master/employees-api';
import { EmployeeDialog } from '@/features/master/employee-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { toast } from '@/components/ui/toast';
import { ArrowLeft, Edit2, Printer } from 'lucide-react';

function Row({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="grid grid-cols-12 gap-2 py-1.5 border-b border-slate-100 text-xs">
      <div className="col-span-5 text-slate-500">{label}</div>
      <div className="col-span-7 font-semibold text-slate-900 break-words">
        {value !== undefined && value !== null && String(value).trim() !== '' ? String(value) : '-'}
      </div>
    </div>
  );
}

export default function EmployeeBukuIndukPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const queryClient = useQueryClient();
  const [printing, setPrinting] = useState(false);
  const [editingPayload, setEditingPayload] = useState<EmployeeDetailPayload | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['employee-buku-induk', id],
    queryFn: () => employeesApi.getBukuInduk(id),
    enabled: Boolean(id),
  });

  const updateMutation = useMutation({
    mutationFn: (values: EmployeeFormValues) => employeesApi.update(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employee-buku-induk', id] });
      queryClient.invalidateQueries({ queryKey: ['employees-list'] });
      setEditingPayload(null);
      toast.success('Buku Induk pegawai berhasil diperbarui.');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui Buku Induk pegawai.');
    },
  });

  const handleOpenEdit = async () => {
    try {
      setLoadingEdit(true);
      const detail = await employeesApi.get(id);
      setEditingPayload(detail);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat form edit pegawai.');
    } finally {
      setLoadingEdit(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <LoadingSpinner label="Memuat Buku Induk & Riwayat Pegawai..." size="lg" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Gagal Memuat Buku Induk Pegawai"
        message="Data pegawai tidak ditemukan atau Anda tidak memiliki akses."
        onRetry={() => refetch()}
      />
    );
  }

  const handlePrint = async () => {
    setPrinting(true);
    try {
      await employeesApi.openBukuIndukPdf(id);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/master/employees">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Database Pegawai</span>
          </Button>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleOpenEdit}
            isLoading={loadingEdit}
            className="h-9 gap-1.5 text-xs"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>Edit Data Pegawai</span>
          </Button>
          <Button size="sm" onClick={handlePrint} isLoading={printing} className="h-9 gap-1.5 text-xs">
            <Printer className="h-4 w-4" />
            <span>Cetak / Unduh Buku Induk PDF</span>
          </Button>
        </div>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                Buku Induk &amp; Riwayat Pegawai
              </p>
              <CardTitle className="text-xl text-slate-900 mt-1">{data.full_name}</CardTitle>
              <p className="text-xs text-slate-600 mt-0.5">
                {data.job_title} • Status UPT: <strong>{data.status_upt}</strong> • Dapodik:{' '}
                <strong>{data.status_dapodik}</strong> • TMT: {data.tmt_entry} ({data.tenure_label})
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={data.is_certified ? 'success' : 'outline'}>
                {data.is_certified ? 'Tersertifikasi' : 'Belum Sertifikasi'}
              </Badge>
              <Badge variant="info">{data.retirement_note}</Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              Data Kependudukan &amp; Keluarga
            </h3>
            <Row label="Nama Sesuai KTP" value={data.ktp_name} />
            <Row label="NIK / Nomor KK" value={`${data.demographics.nik} / ${data.demographics.kk_number}`} />
            <Row label="Tempat, Tgl Lahir" value={`${data.demographics.birth_place}, ${data.demographics.birth_date} (${data.age ?? '-'} Th)`} />
            <Row label="Jenis Kelamin / Agama" value={`${data.demographics.gender_label} / ${data.demographics.religion}`} />
            <Row label="Nama Ibu Kandung" value={data.demographics.mother_name} />
            <Row label="Status Nikah / Anak" value={`${data.demographics.marital_status} / ${data.demographics.children_count}`} />
            <Row label="Pasangan (NIP / Pekerjaan)" value={`${data.demographics.spouse_name} (${data.demographics.spouse_nip} / ${data.demographics.spouse_occupation})`} />
            <Row label="NIK / HP / TTL Pasangan" value={`${data.demographics.spouse_nik} • ${data.demographics.spouse_phone} • ${data.demographics.spouse_birth_info}`} />
            <Row label="Alamat KTP" value={data.demographics.ktp_address_full} />
            <Row label="Alamat Domisili" value={data.demographics.domicile_address_full} />
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              Kepegawaian, Kontak &amp; Finansial
            </h3>
            <Row label="NIP (PNS) / NIY / NUPTK" value={`${data.other_data.nip} / ${data.other_data.niy_nigk} / ${data.other_data.nuptk}`} />
            <Row label="NRG / Golongan / Pangkat" value={`${data.other_data.nrg} / ${data.other_data.rank_grade}`} />
            <Row label="SK Pangkat / Penerbit / Pengesah" value={`${data.other_data.rank_sk_number} (${data.other_data.rank_sk_date}) • ${data.other_data.rank_issuer} / ${data.other_data.rank_signer}`} />
            <Row label="No. HP / Telp Rumah / Email" value={`${data.other_data.phone} / ${data.other_data.home_phone} / ${data.other_data.email}`} />
            <Row label="Bank / No. Rekening" value={`${data.other_data.bank_name} / ${data.other_data.bank_account_no}`} />
            <Row label="Pemilik Rekening / Lokasi Kerja" value={`${data.other_data.bank_account_holder ?? '-'} / ${data.other_data.work_location ?? '-'}`} />
            <Row label="NPWP / Wajib Pajak" value={`${data.other_data.npwp} (${data.other_data.tax_name})`} />
            <Row label="BPJS Kesehatan / TK" value={`${data.other_data.bpjs_kesehatan} / ${data.other_data.bpjs_ketenagakerjaan}`} />
            <Row label="Tinggi / Berat Badan" value={`${data.other_data.height_cm ?? '-'} cm / ${data.other_data.weight_kg ?? '-'} kg`} />
            <Row label="Lisensi Kepsek / NUKKS" value={`${data.other_data.has_principal_license ? 'Ya' : 'Tidak'} / ${data.other_data.nukks_number}`} />
            <Row label="Keahlian Lab / ABK / Braille / Isyarat" value={`${data.other_data.lab_skill} / ${data.other_data.abk_skill} / ${data.other_data.braille_skill} / ${data.other_data.sign_language_skill}`} />
            <Row label="Tugas Tambahan" value={Array.isArray(data.other_data.additional_duties) && data.other_data.additional_duties.length > 0 ? data.other_data.additional_duties.join(', ') : '-'} />
          </div>
        </CardContent>
      </Card>

      {/* Riwayat Pendidikan */}
      <Card className="border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Riwayat Pendidikan Formal &amp; Profesi</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="p-2.5">Jenjang</th>
                <th className="p-2.5">Nama Sekolah / Perguruan Tinggi</th>
                <th className="p-2.5">Masuk</th>
                <th className="p-2.5">Lulus</th>
                <th className="p-2.5">Gelar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.educations.map((ed: any, idx: number) => (
                <tr key={idx}>
                  <td className="p-2.5 font-semibold">{ed.level}</td>
                  <td className="p-2.5">{ed.institution_name}</td>
                  <td className="p-2.5">{ed.entry_year}</td>
                  <td className="p-2.5">{ed.graduation_year}</td>
                  <td className="p-2.5">{ed.front_title} / {ed.back_title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Riwayat Kepegawaian Berjenjang 5 Tingkatan */}
      <Card className="border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Riwayat Kepegawaian Berjenjang (5 Tingkatan)</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="p-2.5">Tingkatan</th>
                <th className="p-2.5">Nomor SK</th>
                <th className="p-2.5">Tanggal SK</th>
                <th className="p-2.5">Lembaga</th>
                <th className="p-2.5">Pejabat Pengesah</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.career_histories.map((ch: any) => (
                <tr key={ch.tier_order}>
                  <td className="p-2.5 font-semibold">{ch.tier_name}</td>
                  <td className="p-2.5 font-mono">{ch.sk_number}</td>
                  <td className="p-2.5">{ch.sk_date}</td>
                  <td className="p-2.5">{ch.issuing_institution}</td>
                  <td className="p-2.5">{ch.approving_official}</td>
                  <td className="p-2.5">
                    <Badge variant={ch.is_active_tier ? 'success' : 'outline'}>
                      {ch.status_label}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Sertifikasi & Tanggungan Keluarga */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Riwayat Sertifikasi Pendidik</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-y border-slate-200">
                <tr>
                  <th className="p-2">Bidang Studi</th>
                  <th className="p-2">No. Sertifikat / NRG</th>
                  <th className="p-2">TMT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.certifications.length === 0 ? (
                  <tr><td colSpan={3} className="p-3 text-slate-400">Belum ada data sertifikasi.</td></tr>
                ) : (
                  data.certifications.map((c: any, idx: number) => (
                    <tr key={idx}>
                      <td className="p-2">{c.study_field}</td>
                      <td className="p-2 font-mono">{c.certificate_number} / {c.nrg}</td>
                      <td className="p-2">{c.valid_from}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Data Anak &amp; Tanggungan Keluarga</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-y border-slate-200">
                <tr>
                  <th className="p-2">Nama Anak</th>
                  <th className="p-2">Jenjang</th>
                  <th className="p-2">Usia</th>
                  <th className="p-2">Tunjangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.family_members.length === 0 ? (
                  <tr><td colSpan={4} className="p-3 text-slate-400">Belum ada tanggungan anak tercatat.</td></tr>
                ) : (
                  data.family_members.map((fm: any) => (
                    <tr key={fm.id}>
                      <td className="p-2">
                        <div className="font-medium">{fm.full_name}</div>
                        <div className="text-[10px] text-slate-400">
                          {fm.relationship} {fm.nisn && fm.nisn !== '-' ? `• NISN ${fm.nisn}` : ''}
                        </div>
                      </td>
                      <td className="p-2">{fm.education_level}</td>
                      <td className="p-2">{fm.age ?? '-'} Th</td>
                      <td className="p-2">{fm.allowance_status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <EmployeeDialog
        isOpen={Boolean(editingPayload)}
        onClose={() => setEditingPayload(null)}
        onSubmit={async (values) => {
          await updateMutation.mutateAsync(values);
        }}
        initialData={editingPayload}
        isLoading={updateMutation.isPending}
      />
    </div>
  );
}
