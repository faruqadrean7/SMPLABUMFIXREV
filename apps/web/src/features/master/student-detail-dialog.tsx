'use client';

import React from 'react';
import { StudentItem } from '@/types/master';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { X, User, BookOpen, Users, Clock, MapPin, Calendar } from 'lucide-react';

export interface StudentDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentItem | null;
}

export function StudentDetailDialog({ isOpen, onClose, student }: StudentDetailDialogProps) {
  if (!isOpen || !student) return null;

  const statusBadgeMap: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' }> = {
    aktif: { label: 'Aktif', variant: 'success' },
    lulus: { label: 'Lulus', variant: 'info' },
    pindah: { label: 'Pindah', variant: 'warning' },
    keluar: { label: 'Keluar', variant: 'danger' },
  };

  const statusInfo = statusBadgeMap[student.status] || { label: student.status, variant: 'info' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-2xl rounded-xl bg-white p-6 shadow-elevated border border-slate-200 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <Avatar
              src={student.photo_file?.url || (student as any).photo_url}
              name={student.full_name}
              size="lg"
              shape="rounded"
              alt={`Foto ${student.full_name}`}
              className="border border-slate-200 shadow-2xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">{student.full_name}</h2>
                <Badge variant={statusInfo.variant} className="text-[10px] py-0 px-2 uppercase">
                  {statusInfo.label}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                NIS: {student.nis} • NISN: {student.nisn}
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

        <div className="mt-4 space-y-5 text-xs text-slate-600">
          {/* Identitas Kependudukan & Pribadi */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
              <User className="h-3.5 w-3.5 text-brand-blue" />
              <span>Identitas Pribadi</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div>
                <span className="text-[11px] text-slate-400 block">Jenis Kelamin</span>
                <span className="font-medium text-slate-800">
                  {student.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Tempat, Tanggal Lahir</span>
                <span className="font-medium text-slate-800">
                  {student.birth_place},{' '}
                  {student.birth_date ? new Date(student.birth_date).toLocaleDateString('id-ID') : '-'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Agama</span>
                <span className="font-medium text-slate-800">{student.religion || '-'}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Tanggal Masuk</span>
                <span className="font-medium text-slate-800">
                  {student.entry_date ? new Date(student.entry_date).toLocaleDateString('id-ID') : '-'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Program</span>
                <span className="font-semibold uppercase text-slate-800">{student.program_type || 'reguler'}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">WhatsApp / HP</span>
                <span className="font-medium text-slate-800">{student.whatsapp_number || student.phone || '-'}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Email</span>
                <span className="font-medium text-slate-800">{student.email || '-'}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Anak ke- / Saudara</span>
                <span className="font-medium text-slate-800">
                  {student.child_order ?? '-'} dari {student.siblings_count ?? '-'} bersaudara
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">No. Registrasi PPDB</span>
                <span className="font-mono font-medium text-slate-800">{student.ppdb_registration_no || '-'}</span>
              </div>
              <div className="sm:col-span-3">
                <span className="text-[11px] text-slate-400 block">Alamat Domisili Lengkap</span>
                <span className="font-medium text-slate-800">
                  {[student.address, student.rt_rw ? `RT/RW ${student.rt_rw}` : null, student.village, student.district, student.city, student.province, student.postal_code]
                    .filter(Boolean)
                    .join(', ') || '-'}
                </span>
              </div>
            </div>
          </div>

          {/* Asal Sekolah & Nilai Akademik Awal (PPDB) */}
          {(student.origin_school_name || student.previous_academic_scores) && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                <span>Asal Sekolah &amp; Nilai Akademik Awal</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-[11px] text-slate-400 block">Sekolah Asal</span>
                  <span className="font-medium text-slate-800">{student.origin_school_name || '-'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">NPSN / Tahun Lulus</span>
                  <span className="font-medium text-slate-800">
                    {student.origin_school_npsn || '-'} • {student.graduation_year || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">No. Ijazah</span>
                  <span className="font-medium text-slate-800">{student.ijazah_number || '-'}</span>
                </div>
                {student.previous_academic_scores && (
                  <div className="sm:col-span-3 flex flex-wrap gap-2 pt-1">
                    {Object.entries(student.previous_academic_scores).map(([k, v]) => (
                      <span key={k} className="rounded bg-white border px-2 py-0.5 text-[11px] text-slate-700">
                        <span className="capitalize">{k.replace(/_/g, ' ')}:</span> <strong>{String(v ?? '-')}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Rombel / Kelas Aktif */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
              <BookOpen className="h-3.5 w-3.5 text-brand-teal" />
              <span>Rombongan Belajar (Kelas)</span>
            </h3>
            {student.classes && student.classes.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                {student.classes.map((cls) => (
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

          {/* Orang Tua / Wali */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
              <Users className="h-3.5 w-3.5 text-purple-600" />
              <span>Data Orang Tua / Wali Terhubung</span>
            </h3>
            {student.guardians && student.guardians.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {student.guardians.map((g) => (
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
                    <p className="text-[11px] text-slate-600">WA / HP: {g.whatsapp_number || g.phone}</p>
                    {g.email && <p className="text-[11px] text-slate-500">Email: {g.email}</p>}
                    <p className="text-[11px] text-slate-500">
                      Pendidikan: {g.education || '-'} • Profesi: {g.occupation || '-'}
                    </p>
                    {g.income_range && <p className="text-[11px] text-slate-500">Penghasilan: {g.income_range}</p>}
                    {g.address && <p className="text-[11px] text-slate-400">Alamat: {g.address}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 italic p-3 rounded bg-slate-50 border border-slate-100">
                Belum ada data orang tua/wali yang terhubung.
              </p>
            )}
          </div>

          {/* Berkas & Dokumen Siswa (Hasil PPDB) */}
          {student.documents && student.documents.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                <span>Berkas Persyaratan Tersimpan ({student.documents.length})</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {student.documents.map((doc) => (
                  <span key={doc.id} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                    {doc.document_type}{doc.file?.original_name ? ` (${doc.file.original_name})` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Riwayat Mutasi Status */}
          {student.statusHistory && student.statusHistory.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5 text-xs">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                <span>Riwayat Perubahan Status</span>
              </h3>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                {student.statusHistory.map((h) => (
                  <div key={h.id} className="p-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-medium text-slate-800 capitalize">
                        {h.previous_status ? `${h.previous_status} → ` : ''}
                        {h.new_status}
                      </span>
                      {h.reason && <p className="text-[11px] text-slate-400">Alasan: {h.reason}</p>}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(h.effective_date).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                ))}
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
