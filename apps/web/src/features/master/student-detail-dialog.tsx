'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { StudentItem } from '@/types/master';
import { studentsApi } from '@/features/master/students-api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { X, User, BookOpen, Users, Clock, MapPin, FileText, ExternalLink, Loader2 } from 'lucide-react';

export interface StudentDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentItem | null;
}

type DetailTab = 'identity' | 'school' | 'guardians' | 'documents' | 'history';

export function StudentDetailDialog({ isOpen, onClose, student }: StudentDetailDialogProps) {
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('identity');

  const { data: detailedStudent, isFetching } = useQuery({
    queryKey: ['student-detail', student?.id],
    queryFn: () => (student ? studentsApi.get(student.id) : null),
    enabled: !!student?.id && isOpen,
    placeholderData: student || undefined,
    staleTime: 0,
  });

  if (!isOpen || !student) return null;

  const currentStudent = detailedStudent || student;
  const guardians = currentStudent.guardians ?? [];
  const documents = currentStudent.documents ?? [];
  const statusHistory = currentStudent.status_history ?? currentStudent.statusHistory ?? [];

  const statusBadgeMap: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' }> = {
    aktif: { label: 'Aktif', variant: 'success' },
    lulus: { label: 'Lulus', variant: 'info' },
    pindah: { label: 'Pindah', variant: 'warning' },
    keluar: { label: 'Keluar', variant: 'danger' },
  };

  const statusInfo = statusBadgeMap[currentStudent.status] || { label: currentStudent.status, variant: 'info' };

  const ktpFullAddress = [
    currentStudent.ktp_address,
    currentStudent.ktp_rt_rw ? `RT/RW ${currentStudent.ktp_rt_rw}` : null,
    currentStudent.ktp_dusun ? `Dusun ${currentStudent.ktp_dusun}` : null,
    currentStudent.ktp_village,
    currentStudent.ktp_district,
    currentStudent.ktp_city,
    currentStudent.ktp_province,
    currentStudent.ktp_postal_code,
  ]
    .filter(Boolean)
    .join(', ');

  const domicileFullAddress = [
    currentStudent.address,
    currentStudent.rt_rw ? `RT/RW ${currentStudent.rt_rw}` : null,
    currentStudent.dusun ? `Dusun ${currentStudent.dusun}` : null,
    currentStudent.village,
    currentStudent.district,
    currentStudent.city,
    currentStudent.province,
    currentStudent.postal_code,
  ]
    .filter(Boolean)
    .join(', ');

  const handleOpenDocument = async (docId: string) => {
    setOpeningDocId(docId);
    try {
      await studentsApi.openDocument(currentStudent.id, docId);
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-3xl rounded-xl bg-white p-6 shadow-elevated border border-slate-200 my-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <Avatar
              src={currentStudent.photo_file?.url || (currentStudent as any).photo_url}
              name={currentStudent.full_name}
              size="lg"
              shape="rounded"
              alt={`Foto ${currentStudent.full_name}`}
              className="border border-slate-200 shadow-2xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">{currentStudent.full_name}</h2>
                <Badge variant={statusInfo.variant} className="text-[10px] py-0 px-2 uppercase">
                  {statusInfo.label}
                </Badge>
                {isFetching && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Memuat detail...
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                NIS: {currentStudent.nis} • NISN: {currentStudent.nisn}
                {currentStudent.user?.username ? ` • Akun Belajar: ${currentStudent.user.username}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigasi Tab Detail Siswa */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {[
            { id: 'identity', label: 'Identitas & Alamat' },
            { id: 'guardians', label: `Orang Tua / Wali (${guardians.length})` },
            { id: 'documents', label: `Berkas & KTP (${documents.length})` },
            { id: 'school', label: 'Asal Sekolah & Nilai' },
            { id: 'history', label: 'Kelas & Riwayat' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as DetailTab)}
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

        <div className="mt-4 space-y-5 text-xs text-slate-600">
          {/* Tab 1: Identitas Kependudukan & Alamat */}
          {activeTab === 'identity' && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <User className="h-3.5 w-3.5 text-brand-blue" />
                <span>Identitas Pribadi &amp; Alamat</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-[11px] text-slate-400 block">Nama Panggilan</span>
                  <span className="font-medium text-slate-800">{currentStudent.nickname || '-'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">NIK / No. KK / Akta Lahir</span>
                  <span className="font-mono font-medium text-slate-800">
                    {currentStudent.nik || '-'} • {currentStudent.kk_number || '-'} • {currentStudent.akta_reg_no || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Jenis Kelamin</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tempat, Tanggal Lahir</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.birth_place},{' '}
                    {currentStudent.birth_date ? new Date(currentStudent.birth_date).toLocaleDateString('id-ID') : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Agama / Kewarganegaraan</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.religion || '-'} • {currentStudent.nationality || 'WNI'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tanggal Masuk / Program</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.entry_date ? new Date(currentStudent.entry_date).toLocaleDateString('id-ID') : '-'} •{' '}
                    <span className="font-semibold uppercase">{currentStudent.program_type || 'reguler'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">WhatsApp / HP &amp; Email</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.whatsapp_number || currentStudent.phone || '-'} • {currentStudent.email || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Berkebutuhan Khusus / Yatim</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.special_needs || 'Tidak Ada'} • {currentStudent.orphan_status || 'Tidak'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Gol. Darah &amp; Bahasa di Rumah</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.blood_type || '-'} • {currentStudent.home_language || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Anak ke- / Saudara (Kandung/Tiri/Angkat)</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.child_order ?? '-'} / {currentStudent.siblings_count ?? 0} •{' '}
                    {currentStudent.siblings_step_count ?? 0} • {currentStudent.siblings_foster_count ?? 0}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tinggal Bersama &amp; Transportasi</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.living_with || '-'} • {currentStudent.transportation_mode || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Jarak &amp; Waktu Tempuh</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.distance_km ?? '-'} km • {currentStudent.travel_time_minutes ?? '-'} menit
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tinggi / Berat / Lingkar Kepala</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.height_cm ?? '-'} cm / {currentStudent.weight_kg ?? '-'} kg /{' '}
                    {currentStudent.head_circumference_cm ?? '-'} cm
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Riwayat Penyakit / Kelainan Fisik</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.medical_history || '-'} • {currentStudent.physical_disability || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">No. Registrasi SPMB</span>
                  <span className="font-mono font-medium text-slate-800">{currentStudent.ppdb_registration_no || '-'}</span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-[11px] text-slate-400 block">Kegemaran, Cita-Cita &amp; Minat Bakat</span>
                  <span className="font-medium text-slate-800">
                    Hobi: {currentStudent.hobby || '-'} • Cita-cita: {currentStudent.aspiration || '-'} • Seni:{' '}
                    {currentStudent.arts_interest || '-'} • Olahraga: {currentStudent.sports_interest || '-'} • Organisasi:{' '}
                    {currentStudent.organization_interest || '-'}
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-3 border-t border-slate-200 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">Alamat Sesuai KTP / KK</span>
                    {currentStudent.ktp_latitude && currentStudent.ktp_longitude && (
                      <a
                        href={`https://www.google.com/maps?q=${currentStudent.ktp_latitude},${currentStudent.ktp_longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-blue hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Peta KTP ({currentStudent.ktp_latitude}, {currentStudent.ktp_longitude})
                      </a>
                    )}
                  </div>
                  <span className="font-medium text-slate-800">{ktpFullAddress || '-'}</span>
                </div>

                <div className="col-span-2 sm:col-span-3 border-t border-slate-200 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      Alamat Domisili Saat Ini
                      {currentStudent.domicile_same_as_ktp ? ' (Sama dengan KTP/KK)' : ''}
                    </span>
                    {currentStudent.latitude && currentStudent.longitude && (
                      <a
                        href={`https://www.google.com/maps?q=${currentStudent.latitude},${currentStudent.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-blue hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Peta Domisili ({currentStudent.latitude}, {currentStudent.longitude})
                      </a>
                    )}
                  </div>
                  <span className="font-medium text-slate-800">{domicileFullAddress || '-'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Orang Tua / Wali */}
          {activeTab === 'guardians' && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <Users className="h-3.5 w-3.5 text-purple-600" />
                <span>Data Orang Tua / Wali Terhubung ({guardians.length})</span>
              </h3>
              {guardians.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {guardians.map((g) => (
                    <div key={g.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{g.full_name}</span>
                        <div className="flex items-center gap-1">
                          {g.user_id && (
                            <Badge variant="success" className="text-[10px]">
                              Akun Portal Utama
                            </Badge>
                          )}
                          <Badge variant="info" className="text-[10px] capitalize">
                            {g.pivot?.relationship || 'Wali'}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Status: {g.is_alive === false ? 'Almarhum/ah' : 'Masih Hidup'}
                        {g.gender ? ` • ${g.gender === 'L' ? 'Laki-laki' : 'Perempuan'}` : ''}
                      </p>
                      {(g.birth_place || g.birth_date) && (
                        <p className="text-[11px] text-slate-500">
                          TTL: {g.birth_place || '-'}, {g.birth_date ? new Date(g.birth_date).toLocaleDateString('id-ID') : '-'}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-600">WA / HP: {g.whatsapp_number || g.phone}</p>
                      {g.user?.username && (
                        <p className="text-[11px] text-slate-600">
                          Username Portal: <span className="font-mono font-semibold">{g.user.username}</span>
                        </p>
                      )}
                      {g.email && <p className="text-[11px] text-slate-500">Email: {g.email}</p>}
                      <p className="text-[11px] text-slate-500">
                        Pendidikan: {g.education || '-'} • Profesi: {g.occupation || '-'}
                      </p>
                      {g.income_range && <p className="text-[11px] text-slate-500">Penghasilan: {g.income_range}</p>}
                      {g.work_address && <p className="text-[11px] text-slate-500">Alamat Kerja: {g.work_address}</p>}
                      {g.ktp_address && (
                        <p className="text-[11px] text-slate-500">
                          Alamat KTP: {g.ktp_address}
                          {g.ktp_latitude && g.ktp_longitude && (
                            <>
                              {' '}
                              <a
                                href={`https://www.google.com/maps?q=${g.ktp_latitude},${g.ktp_longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand-blue underline"
                              >
                                (Peta KTP)
                              </a>
                            </>
                          )}
                        </p>
                      )}
                      {g.address && (
                        <p className="text-[11px] text-slate-500">
                          Alamat Domisili: {g.address}
                          {g.latitude && g.longitude && (
                            <>
                              {' '}
                              <a
                                href={`https://www.google.com/maps?q=${g.latitude},${g.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand-blue underline"
                              >
                                (Peta Domisili)
                              </a>
                            </>
                          )}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic p-3 rounded bg-slate-50 border border-slate-100">
                  {isFetching ? 'Memuat data orang tua / wali...' : 'Belum ada data orang tua/wali yang terhubung.'}
                </p>
              )}
            </div>
          )}

          {/* Tab 3: Berkas & Dokumen Siswa + KTP Ortu */}
          {activeTab === 'documents' && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <FileText className="h-3.5 w-3.5 text-emerald-600" />
                <span>Berkas Persyaratan &amp; KTP Tersimpan ({documents.length})</span>
              </h3>
              {documents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{doc.document_type}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {doc.file?.original_name ||
                            (doc.file?.object_key ? doc.file.object_key.split('/').pop() : 'Berkas terlampir')}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={openingDocId === doc.id}
                        onClick={() => handleOpenDocument(doc.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-blue hover:bg-blue-50 disabled:opacity-50"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {openingDocId === doc.id ? 'Membuka...' : 'Buka File'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic p-3 rounded bg-slate-50 border border-slate-100">
                  {isFetching ? 'Memuat berkas persyaratan...' : 'Belum ada berkas persyaratan yang tersimpan.'}
                </p>
              )}
            </div>
          )}

          {/* Tab 4: Asal Sekolah & Nilai Akademik Awal */}
          {activeTab === 'school' && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                <span>Asal Sekolah &amp; Nilai Akademik Awal</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-[11px] text-slate-400 block">Jenis Pendaftaran</span>
                  <span className="font-medium text-slate-800">{currentStudent.admission_type || 'Baru'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">PAUD Formal / Nonformal</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.paud_formal ? 'Ya' : 'Tidak'} / {currentStudent.paud_nonformal ? 'Ya' : 'Tidak'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Lama Belajar SD/MI</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.sd_study_duration_years ? `${currentStudent.sd_study_duration_years} tahun` : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Sekolah Asal</span>
                  <span className="font-medium text-slate-800">{currentStudent.origin_school_name || '-'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">NPSN / Tahun Lulus</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.origin_school_npsn || '-'} • {currentStudent.graduation_year || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Kec / Kota / Prov SD</span>
                  <span className="font-medium text-slate-800">
                    {[currentStudent.sd_district, currentStudent.sd_city, currentStudent.sd_province]
                      .filter(Boolean)
                      .join(', ') || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">No. &amp; Tgl Ijazah / SKHUN</span>
                  <span className="font-medium text-slate-800">
                    {currentStudent.ijazah_number || '-'}
                    {currentStudent.ijazah_date ? ` (${currentStudent.ijazah_date.split('T')[0]})` : ''}
                    {currentStudent.skhun_number ? ` / ${currentStudent.skhun_number}` : ''}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-[11px] text-slate-400 block">Alamat Sekolah Asal</span>
                  <span className="font-medium text-slate-800">{currentStudent.origin_school_address || '-'}</span>
                </div>
                {currentStudent.admission_type === 'Pindahan' && (
                  <div className="col-span-2 sm:col-span-3 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                    <strong>Asal Pindahan:</strong> {currentStudent.transfer_from_school || '-'} (NPSN:{' '}
                    {currentStudent.transfer_from_npsn || '-'}) —{' '}
                    {[currentStudent.transfer_from_district, currentStudent.transfer_from_city, currentStudent.transfer_from_province]
                      .filter(Boolean)
                      .join(', ') || '-'}
                    {currentStudent.transfer_reason ? ` | Alasan: ${currentStudent.transfer_reason}` : ''}
                  </div>
                )}
                {currentStudent.previous_academic_scores && (
                  <div className="col-span-2 sm:col-span-3 flex flex-wrap gap-2 pt-1">
                    {Object.entries(currentStudent.previous_academic_scores).map(([k, v]) => (
                      <span key={k} className="rounded bg-white border px-2 py-0.5 text-[11px] text-slate-700">
                        <span className="capitalize">{k.replace(/_/g, ' ')}:</span> <strong>{String(v ?? '-')}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 5: Rombel / Kelas & Riwayat Status */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                  <BookOpen className="h-3.5 w-3.5 text-brand-teal" />
                  <span>Rombongan Belajar (Kelas)</span>
                </h3>
                {currentStudent.classes && currentStudent.classes.length > 0 ? (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {currentStudent.classes.map((cls) => (
                      <div key={cls.id} className="p-3 flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-slate-800">{cls.name}</span>
                          <span className="text-[11px] text-slate-400 block">
                            Terdaftar sejak:{' '}
                            {cls.pivot?.joined_at
                              ? new Date(cls.pivot.joined_at).toLocaleDateString('id-ID')
                              : '-'}
                          </span>
                        </div>
                        <Badge variant="success" className="text-[10px]">
                          Aktif di Kelas
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 italic p-3 rounded bg-slate-50 border border-slate-100">
                    Siswa belum terdaftar pada rombel aktif mana pun.
                  </p>
                )}
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  <span>Riwayat Perubahan Status</span>
                </h3>
                {statusHistory.length > 0 ? (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {statusHistory.map((h) => (
                      <div key={h.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <span className="font-medium text-slate-800 capitalize">
                            {h.previous_status ? `${h.previous_status} → ` : ''}
                            {h.status ?? h.new_status}
                          </span>
                          {h.reason && <p className="text-[11px] text-slate-400">Alasan: {h.reason}</p>}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {new Date(h.effective_date).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 italic p-3 rounded bg-slate-50 border border-slate-100">
                    Belum ada riwayat perubahan status.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end pt-4 border-t border-slate-100 mt-5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    </div>
  );
}
