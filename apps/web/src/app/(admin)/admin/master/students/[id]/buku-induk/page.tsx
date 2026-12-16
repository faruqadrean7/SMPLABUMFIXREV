'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { studentsApi } from '@/features/master/students-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { LoadingSpinner } from '@/components/shared/loading-spinner';
import { ErrorState } from '@/components/shared/error-state';
import { ArrowLeft, Printer, FileText, GitCompare } from 'lucide-react';

function InfoRow({ label, value }: { label: string; value?: string | number | boolean | null }) {
  const display =
    typeof value === 'boolean'
      ? value
        ? 'Ya'
        : 'Tidak'
      : value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value)
      : '-';

  return (
    <div className="grid grid-cols-12 gap-2 py-1.5 border-b border-slate-100 text-xs">
      <div className="col-span-5 text-slate-500">{label}</div>
      <div className="col-span-7 font-semibold text-slate-900 break-words">{display}</div>
    </div>
  );
}

export default function StudentBukuIndukPage() {
  const params = useParams();
  const studentId = String(params?.id || '');
  const [printing, setPrinting] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['student-buku-induk', studentId],
    queryFn: () => studentsApi.getBukuInduk(studentId),
    enabled: Boolean(studentId),
  });

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <LoadingSpinner label="Memuat Lembar Buku Induk Siswa..." size="lg" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Gagal Memuat Buku Induk"
        message="Data Buku Induk siswa tidak dapat dimuat atau Anda tidak memiliki akses."
        onRetry={() => refetch()}
      />
    );
  }

  const handlePrintPdf = async () => {
    setPrinting(true);
    try {
      await studentsApi.openBukuIndukPdf(studentId);
    } finally {
      setPrinting(false);
    }
  };

  const a = data.section_a;
  const b = data.section_b;
  const c = data.section_c;
  const d = data.section_d;
  const h = data.section_h;
  const i = data.section_i;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href="/admin/master/students">
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Data Siswa</span>
            </Button>
          </Link>
          <Link href={`/admin/master/dapodik?student_id=${studentId}`}>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
              <GitCompare className="h-3.5 w-3.5" />
              <span>Bandingkan dengan Dapodik</span>
            </Button>
          </Link>
        </div>

        <Button size="sm" onClick={handlePrintPdf} isLoading={printing} className="h-9 gap-1.5 text-xs">
          <Printer className="h-4 w-4" />
          <span>Cetak / Unduh Buku Induk PDF</span>
        </Button>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                Lembar Buku Induk Siswa (Bagian A – J)
              </p>
              <CardTitle className="text-xl text-slate-900 mt-1">
                {String(a.full_name || '-')}
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                NIPD/NIS: <span className="font-mono font-semibold text-slate-800">{data.nis}</span> • NISN:{' '}
                <span className="font-mono font-semibold text-slate-800">{data.nisn}</span> • Kelas:{' '}
                <span className="font-semibold text-slate-800">{data.class_name || '-'}</span>
              </p>
            </div>
            <Badge variant={data.status === 'aktif' ? 'success' : 'warning'} className="uppercase">
              {data.status}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              A. Keterangan Murid
            </h3>
            <InfoRow label="1a. Nama Lengkap" value={a.full_name} />
            <InfoRow label="1b. Nama Panggilan" value={a.nickname} />
            <InfoRow label="2. Jenis Kelamin" value={a.gender_label} />
            <InfoRow label="3. NISN" value={a.nisn} />
            <InfoRow label="4. Tempat, Tanggal Lahir" value={`${a.birth_place || '-'}, ${a.birth_date_label || a.birth_date || '-'}`} />
            <InfoRow label="5. NIK" value={a.nik} />
            <InfoRow label="6. Nomor Kartu Keluarga" value={a.kk_number} />
            <InfoRow label="7. No. Reg Akta Lahir" value={a.akta_reg_no} />
            <InfoRow label="8. Agama" value={a.religion} />
            <InfoRow label="9. Kewarganegaraan" value={a.nationality} />
            <InfoRow label="10. Berkebutuhan Khusus" value={a.special_needs} />
            <InfoRow label="11. Anak Ke-" value={a.child_order} />
            <InfoRow label="12. Saudara (Kandung/Tiri/Angkat)" value={`${a.siblings_count ?? 0} / ${a.siblings_step_count ?? 0} / ${a.siblings_foster_count ?? 0}`} />
            <InfoRow label="13. Golongan Darah" value={a.blood_type} />
            <InfoRow label="14. Status Yatim/Piatu" value={a.orphan_status} />
            <InfoRow label="15. Bahasa Sehari-hari" value={a.home_language} />
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              B. Tempat Tinggal &amp; Mobilitas
            </h3>
            <InfoRow
              label="Alamat Sesuai KK"
              value={[b.ktp_address?.street, b.ktp_address?.rt_rw, b.ktp_address?.village, b.ktp_address?.district, b.ktp_address?.city].filter(Boolean).join(', ')}
            />
            <InfoRow
              label="Alamat Domisili"
              value={[b.domicile_address?.street, b.domicile_address?.rt_rw, b.domicile_address?.village, b.domicile_address?.district, b.domicile_address?.city].filter(Boolean).join(', ')}
            />
            <InfoRow label="Nomor Telepon / WA" value={b.phone} />
            <InfoRow label="Email Siswa" value={b.email} />
            <InfoRow label="Tinggal Bersama" value={b.living_with} />
            <InfoRow label="Jarak / Waktu Tempuh" value={`${b.distance_km ?? '-'} km / ${b.travel_time_minutes ?? '-'} menit`} />
            <InfoRow label="Moda Transportasi" value={b.transportation_mode} />

            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mt-5 mb-2">
              C. Keterangan Kesehatan
            </h3>
            <InfoRow label="Golongan Darah" value={c.blood_type} />
            <InfoRow label="Penyakit yang Pernah Diderita" value={c.medical_history} />
            <InfoRow label="Kelainan Jasmani" value={c.physical_disability} />
            <InfoRow label="TB / BB / Lingkar Kepala" value={`${c.height_cm ?? '-'} cm / ${c.weight_kg ?? '-'} kg / ${c.head_circumference_cm ?? '-'} cm`} />
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              D. Keterangan Pendidikan (Huruf D.1 – D.5)
            </h3>
            <InfoRow
              label="D.1 PAUD Formal (TK) / Non Formal"
              value={`${d.paud_formal ? 'Ya' : 'Tidak'} / ${d.paud_nonformal ? 'Ya' : 'Tidak'}${d.paud_school_name ? ` (${d.paud_school_name})` : ''}`}
            />
            <InfoRow label="D.2 Asal SD/MI (NPSN)" value={`${d.origin_school_name || '-'} (${d.origin_school_npsn || '-'})`} />
            <InfoRow label="D.3 No. & Tanggal Ijazah SD" value={`${d.ijazah_number || '-'} / ${d.ijazah_date || '-'}`} />
            <InfoRow
              label="D.4 Khusus Mutasi — Asal SMP/MTs"
              value={
                d.transfer_from_school
                  ? `${d.transfer_from_school}${d.transfer_from_grade ? ` (Dari Kelas ${d.transfer_from_grade})` : ''}`
                  : '-'
              }
            />
            {d.transfer_from_school && (
              <InfoRow
                label="D.4 No. Surat & Tgl Pindah"
                value={`${d.transfer_letter_number || '-'} (${d.transfer_letter_date || '-'}) • Masuk: ${d.transfer_date || '-'} • Alasan: ${d.transfer_reason || '-'}`}
              />
            )}
            <InfoRow
              label="D.5 Diterima di Sekolah Ini (Baru & Mutasi)"
              value={`${d.admission_type || 'Baru'} • Kelas ${d.admission_grade_level || 'VII'} • Tgl ${d.entry_date || '-'} • ${String(d.program_type || 'reguler').toUpperCase()}${d.acceptance_decree_no ? ` • SK: ${d.acceptance_decree_no}` : ''}`}
            />
            <InfoRow label="Tanggal Diterima" value={d.entry_date} />
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mb-2">
              E, F, G. Orang Tua Kandung &amp; Wali
            </h3>
            <InfoRow label="Ayah Kandung" value={data.section_e_father ? `${data.section_e_father.full_name} (${data.section_e_father.occupation || '-'} • ${data.section_e_father.phone || '-'})` : '-'} />
            <InfoRow label="Ibu Kandung" value={data.section_f_mother ? `${data.section_f_mother.full_name} (${data.section_f_mother.occupation || '-'} • ${data.section_f_mother.phone || '-'})` : '-'} />
            <InfoRow label="Wali" value={data.section_g_guardian ? `${data.section_g_guardian.full_name} (${data.section_g_guardian.occupation || '-'} • ${data.section_g_guardian.phone || '-'})` : '-'} />

            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue mt-5 mb-2">
              H, I, J. Kegemaran, Mutasi &amp; Catatan
            </h3>
            <InfoRow label="Hobi / Cita-cita" value={`${h.hobby || '-'} / ${h.aspiration || '-'}`} />
            <InfoRow label="Seni / Olahraga / Organisasi" value={`${h.arts_interest || '-'} / ${h.sports_interest || '-'} / ${h.organization_interest || '-'}`} />
            <InfoRow label="Mutasi Ke / No. Surat" value={`${i.mutation_destination || '-'} / ${i.mutation_letter_no || '-'}`} />
            <InfoRow label="Kelulusan / Melanjutkan Ke" value={`${i.graduated_at || '-'} / ${i.graduation_destination || '-'}`} />
            <InfoRow label="Catatan Penting" value={data.section_j?.important_notes} />
          </div>
        </CardContent>
      </Card>

      {data.documents.length > 0 && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-sm">Berkas Lampiran Siswa</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {data.documents.map((doc) => (
              <Button
                key={doc.id}
                variant="outline"
                size="sm"
                className="text-xs gap-1.5"
                onClick={() => studentsApi.openDocument(studentId, doc.id)}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{doc.document_type}: {doc.original_name}</span>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
