'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  LibraryBookOption,
  LibraryBorrowersLookup,
  LibraryCategoryItem,
  LibraryEbookItem,
  LibraryLiteracyReport,
  LibraryLoanHistoryItem,
  LibraryMemberItem,
  LibraryStudentLoanRequestItem,
  perpustakaanApi,
} from '@/features/perpustakaan/perpustakaan-api';
import { ECOSYSTEM_MODULES } from '@/lib/ecosystem/modules';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Edit2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';

const LIBRARY_MANAGE_PERMISSION = 'library.book.manage';

function formatRupiah(value: number | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string } }; message?: string };
    return maybe.response?.data?.message || maybe.message || fallback;
  }
  return fallback;
}

type DeleteTarget =
  | { kind: 'category'; id: string; label: string }
  | { kind: 'member'; id: string; label: string }
  | { kind: 'ebook'; id: string; label: string };

export function PerpustakaanSubmoduleWorkspace({ submoduleSlug }: { submoduleSlug: string }) {
  const submoduleMeta = ECOSYSTEM_MODULES.perpustakaan?.submodules?.[submoduleSlug];

  const isWritable = ['kategori-buku', 'data-anggota', 'e-book', 'peminjaman-pengembalian'].includes(
    submoduleSlug
  );

  const [categories, setCategories] = useState<LibraryCategoryItem[]>([]);
  const [members, setMembers] = useState<LibraryMemberItem[]>([]);
  const [ebooks, setEbooks] = useState<LibraryEbookItem[]>([]);
  const [loans, setLoans] = useState<LibraryLoanHistoryItem[]>([]);
  const [loanRequests, setLoanRequests] = useState<LibraryStudentLoanRequestItem[]>([]);
  const [books, setBooks] = useState<LibraryBookOption[]>([]);
  const [borrowers, setBorrowers] = useState<LibraryBorrowersLookup>({ users: [], students: [] });
  const [report, setReport] = useState<LibraryLiteracyReport>({
    books_total: 0,
    categories_total: 0,
    members_total: 0,
    ebooks_total: 0,
    ebooks_reads_total: 0,
    loans_total: 0,
    loans_overdue: 0,
    unpaid_fines_total: 0,
    top_books: [],
    period_rows: [],
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Edit / Delete tracking
  const [editingCategory, setEditingCategory] = useState<LibraryCategoryItem | null>(null);
  const [editingMember, setEditingMember] = useState<LibraryMemberItem | null>(null);
  const [editingEbook, setEditingEbook] = useState<LibraryEbookItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Shared form fields
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [fileUrlVal, setFileUrlVal] = useState('');
  const [memberType, setMemberType] = useState<'siswa' | 'guru' | 'staf'>('siswa');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Loan circulation fields
  const [selectedBookId, setSelectedBookId] = useState('');
  const [selectedBorrowerId, setSelectedBorrowerId] = useState('');
  const [loanDate, setLoanDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [loanNotes, setLoanNotes] = useState('');

  const resetFormState = useCallback(() => {
    setFieldA('');
    setFieldB('');
    setFieldC('');
    setFileUrlVal('');
    setMemberType('siswa');
    setSelectedStudentId('');
    setSelectedBookId('');
    setSelectedBorrowerId('');
    const today = new Date();
    setLoanDate(today.toISOString().slice(0, 10));
    setDueDate(new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10));
    setLoanNotes('');
    setEditingCategory(null);
    setEditingMember(null);
    setEditingEbook(null);
  }, []);

  useEffect(() => {
    setShowForm(false);
    setError(null);
    setNotice(null);
    setSearchQuery('');
    setTypeFilter('');
    setStatusFilter('');
    resetFormState();
  }, [submoduleSlug, resetFormState]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const search = searchQuery.trim() || undefined;
      if (submoduleSlug === 'laporan-literasi') {
        setReport(await perpustakaanApi.getLiteracyReport());
      } else if (submoduleSlug === 'kategori-buku') {
        setCategories(await perpustakaanApi.listCategories(search));
      } else if (submoduleSlug === 'data-anggota') {
        const [memberRows, lookup] = await Promise.all([
          perpustakaanApi.listMembers({
            search,
            member_type: typeFilter || undefined,
            status: statusFilter || undefined,
          }),
          perpustakaanApi.listBorrowers(),
        ]);
        setMembers(memberRows);
        setBorrowers(lookup);
      } else if (submoduleSlug === 'e-book') {
        setEbooks(
          await perpustakaanApi.listEbooks({
            search,
            status: statusFilter || undefined,
          })
        );
      } else if (submoduleSlug === 'denda-keterlambatan') {
        setLoans(await perpustakaanApi.listLoanHistory({ fines_only: true, search }));
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        const [loanRows, bookOpts, borrowerOpts, reqRows] = await Promise.all([
          perpustakaanApi.listLoanHistory({
            search,
            status: statusFilter || undefined,
          }),
          perpustakaanApi.listBooks(),
          perpustakaanApi.listBorrowers(),
          typeof perpustakaanApi.listLoanRequests === 'function'
            ? perpustakaanApi.listLoanRequests({ search }).catch(() => [])
            : Promise.resolve([]),
        ]);
        setLoans(loanRows);
        setBooks(bookOpts);
        setBorrowers(borrowerOpts);
        setLoanRequests(reqRows);
      } else {
        setLoans(
          await perpustakaanApi.listLoanHistory({
            search,
            status: statusFilter || undefined,
          })
        );
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memuat data Perpustakaan.'));
    } finally {
      setLoading(false);
    }
  }, [submoduleSlug, searchQuery, typeFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    const stu = borrowers.students.find((s) => s.student_id === studentId);
    if (stu) {
      setFieldA(stu.full_name);
      setMemberType('siswa');
    }
  }

  function handleStartEditCategory(cat: LibraryCategoryItem) {
    setEditingCategory(cat);
    setShowForm(true);
    setFieldA(cat.ddc_code);
    setFieldB(cat.name);
    setFieldC(cat.description ?? '');
  }

  function handleStartEditMember(mem: LibraryMemberItem) {
    setEditingMember(mem);
    setShowForm(true);
    setFieldA(mem.full_name);
    setMemberType(mem.member_type);
  }

  function handleStartEditEbook(eb: LibraryEbookItem) {
    setEditingEbook(eb);
    setShowForm(true);
    setFieldA(eb.title);
    setFieldB(eb.author ?? '');
    setFieldC(eb.category);
    setFileUrlVal(eb.file_url ?? '');
  }

  async function handleToggleMemberStatus(mem: LibraryMemberItem) {
    setError(null);
    setNotice(null);
    try {
      const nextStatus = mem.status === 'aktif' ? 'nonaktif' : 'aktif';
      await perpustakaanApi.updateMember(mem.id, { status: nextStatus });
      setNotice(`Status anggota "${mem.full_name}" diubah menjadi ${nextStatus}.`);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memperbarui status anggota.'));
    }
  }

  async function handleReadEbook(eb: LibraryEbookItem) {
    setError(null);
    setNotice(null);
    try {
      const updated = await perpustakaanApi.recordEbookRead(eb.id);
      setNotice(`Pembacaan "${eb.title}" tercatat (total baca: ${updated.read_count}).`);
      if (eb.file_url && /^(https?:\/\/|\/)/i.test(eb.file_url)) {
        window.open(eb.file_url, '_blank', 'noopener,noreferrer');
      }
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal membuka e-book.'));
    }
  }

  async function handleReturnLoan(loan: LibraryLoanHistoryItem) {
    setError(null);
    setNotice(null);
    try {
      const updated = await perpustakaanApi.returnLoan(loan.id);
      setNotice(
        updated.fine_amount > 0
          ? `Buku dikembalikan dengan denda keterlambatan ${formatRupiah(updated.fine_amount)}.`
          : `Buku "${loan.book?.title ?? ''}" berhasil dikembalikan.`
      );
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memproses pengembalian buku.'));
    }
  }

  async function handlePayFine(loan: LibraryLoanHistoryItem) {
    setError(null);
    setNotice(null);
    try {
      await perpustakaanApi.payFine(loan.id);
      setNotice(`Denda sebesar ${formatRupiah(loan.fine_amount)} telah ditandai lunas.`);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memproses pelunasan denda.'));
    }
  }

  async function handleDecideLoanRequest(
    reqItem: LibraryStudentLoanRequestItem,
    decision: 'disetujui' | 'ditolak'
  ) {
    setError(null);
    setNotice(null);
    try {
      await perpustakaanApi.decideLoanRequest(reqItem.id, { decision });
      setNotice(
        decision === 'disetujui'
          ? `Ajuan pinjam "${reqItem.book?.title || 'Buku'}" disetujui & peminjaman aktif dicatat.`
          : `Ajuan pinjam "${reqItem.book?.title || 'Buku'}" ditolak.`
      );
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memproses ajuan pinjam siswa.'));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (submoduleSlug === 'kategori-buku') {
        if (editingCategory) {
          await perpustakaanApi.updateCategory(editingCategory.id, {
            ddc_code: fieldA,
            name: fieldB,
            description: fieldC || null,
          });
          setNotice('Kategori DDC berhasil diperbarui.');
        } else {
          await perpustakaanApi.createCategory({
            ddc_code: fieldA,
            name: fieldB,
            description: fieldC || undefined,
          });
          setNotice('Kategori DDC berhasil ditambahkan.');
        }
      } else if (submoduleSlug === 'data-anggota') {
        if (editingMember) {
          await perpustakaanApi.updateMember(editingMember.id, {
            full_name: fieldA,
            member_type: memberType,
          });
          setNotice('Data anggota berhasil diperbarui.');
        } else {
          await perpustakaanApi.createMember({
            student_id: selectedStudentId || undefined,
            full_name: fieldA,
            member_type: memberType,
          });
          setNotice('Anggota perpustakaan berhasil didaftarkan.');
        }
      } else if (submoduleSlug === 'e-book') {
        if (editingEbook) {
          await perpustakaanApi.updateEbook(editingEbook.id, {
            title: fieldA,
            author: fieldB || null,
            category: fieldC || 'Umum',
            file_url: fileUrlVal || null,
          });
          setNotice('Koleksi E-Book berhasil diperbarui.');
        } else {
          await perpustakaanApi.createEbook({
            title: fieldA,
            author: fieldB || undefined,
            category: fieldC || 'Umum',
            file_url: fileUrlVal || undefined,
          });
          setNotice('Koleksi E-Book baru berhasil ditambahkan.');
        }
      } else if (submoduleSlug === 'peminjaman-pengembalian') {
        await perpustakaanApi.createLoan({
          book_id: selectedBookId,
          borrower_id: selectedBorrowerId,
          loan_date: loanDate,
          due_date: dueDate,
          notes: loanNotes || undefined,
        });
        setNotice('Transaksi peminjaman buku berhasil dicatat.');
      }

      resetFormState();
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menyimpan data perpustakaan.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      if (deleteTarget.kind === 'category') {
        await perpustakaanApi.deleteCategory(deleteTarget.id);
      } else if (deleteTarget.kind === 'member') {
        await perpustakaanApi.deleteMember(deleteTarget.id);
      } else if (deleteTarget.kind === 'ebook') {
        await perpustakaanApi.deleteEbook(deleteTarget.id);
      }
      setNotice(`Data "${deleteTarget.label}" berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal menghapus data perpustakaan.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs">08. Perpustakaan</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {submoduleMeta?.title ?? submoduleSlug.replace(/-/g, ' ')}
          </h1>
          {submoduleMeta?.description && (
            <p className="mt-0.5 text-xs text-slate-500">{submoduleMeta.description}</p>
          )}
        </div>
        {isWritable && (
          <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
            <Button
              size="sm"
              onClick={() => {
                if (showForm && (editingCategory || editingMember || editingEbook)) {
                  resetFormState();
                  setShowForm(false);
                  return;
                }
                resetFormState();
                setShowForm((v) => !v);
              }}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {submoduleSlug === 'peminjaman-pengembalian'
                ? 'Catat Peminjaman Buku'
                : showForm
                  ? 'Tutup Form'
                  : 'Tambah Data'}
            </Button>
          </PermissionGate>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      {submoduleSlug !== 'laporan-literasi' && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode DDC, nama anggota, judul buku, atau e-book..."
                  className="pl-8 text-xs"
                />
              </div>

              {submoduleSlug === 'data-anggota' && (
                <>
                  <select
                    aria-label="Filter Tipe Anggota"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="">Semua Tipe</option>
                    <option value="siswa">Siswa</option>
                    <option value="guru">Guru</option>
                    <option value="staf">Staf</option>
                  </select>
                  <select
                    aria-label="Filter Status Anggota"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="">Semua Status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </>
              )}

              {(submoduleSlug === 'peminjaman-pengembalian' || submoduleSlug === 'riwayat-peminjaman') && (
                <select
                  aria-label="Filter Status Peminjaman"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="dipinjam">Dipinjam</option>
                  <option value="dikembalikan">Dikembalikan</option>
                </select>
              )}

              {submoduleSlug === 'e-book' && (
                <select
                  aria-label="Filter Status E-Book"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="aktif">Aktif</option>
                  <option value="arsip">Arsip</option>
                </select>
              )}

              {(searchQuery || typeFilter || statusFilter) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  onClick={() => {
                    setSearchQuery('');
                    setTypeFilter('');
                    setStatusFilter('');
                  }}
                >
                  Reset Filter
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Form */}
      {showForm && isWritable && (
        <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {editingCategory
                  ? 'Edit Kategori Buku (DDC)'
                  : editingMember
                    ? 'Edit Data Anggota'
                    : editingEbook
                      ? 'Edit Koleksi E-Book'
                      : submoduleSlug === 'peminjaman-pengembalian'
                        ? 'Catat Peminjaman Buku Baru'
                        : 'Tambah Data Perpustakaan'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
                {submoduleSlug === 'kategori-buku' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kode DDC</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Contoh: 500" className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Kategori</label>
                      <Input required value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Contoh: Ilmu Pengetahuan Alam" className="text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Deskripsi (Opsional)</label>
                      <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'data-anggota' && (
                  <>
                    {!editingMember && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium mb-1">Pilih Siswa dari Direktori (Opsional)</label>
                        <select
                          aria-label="Pilih Siswa Anggota"
                          value={selectedStudentId}
                          onChange={(e) => handleSelectStudent(e.target.value)}
                          className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                        >
                          <option value="">-- Input Manual / Guru / Staf --</option>
                          {borrowers.students.map((s) => (
                            <option key={s.student_id} value={s.student_id}>
                              {s.full_name} {s.class_name ? `(${s.class_name})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">Nama Lengkap Anggota</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tipe Keanggotaan</label>
                      <select
                        aria-label="Tipe Keanggotaan"
                        value={memberType}
                        onChange={(e) => setMemberType(e.target.value as 'siswa' | 'guru' | 'staf')}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="siswa">Siswa</option>
                        <option value="guru">Guru</option>
                        <option value="staf">Staf</option>
                      </select>
                    </div>
                  </>
                )}

                {submoduleSlug === 'e-book' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Judul E-Book</label>
                      <Input required value={fieldA} onChange={(e) => setFieldA(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Penulis / Penerbit</label>
                      <Input value={fieldB} onChange={(e) => setFieldB(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Kategori</label>
                      <Input value={fieldC} onChange={(e) => setFieldC(e.target.value)} placeholder="Umum" className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">URL Berkas PDF/EPUB (https://... atau /...)</label>
                      <Input value={fileUrlVal} onChange={(e) => setFileUrlVal(e.target.value)} placeholder="https://library.example/file.pdf" className="text-xs" />
                    </div>
                  </>
                )}

                {submoduleSlug === 'peminjaman-pengembalian' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">Pilih Buku</label>
                      <select
                        aria-label="Pilih Buku"
                        required
                        value={selectedBookId}
                        onChange={(e) => setSelectedBookId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Pilih Judul Buku --</option>
                        {books.map((b) => (
                          <option key={b.id} value={b.id} disabled={b.book_type === 'fisik' && b.available_stock <= 0}>
                            {b.title} (Tersedia: {b.available_stock})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Peminjam (Akun Anggota)</label>
                      <select
                        aria-label="Pilih Peminjam"
                        required
                        value={selectedBorrowerId}
                        onChange={(e) => setSelectedBorrowerId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">-- Pilih Peminjam --</option>
                        {borrowers.users.map((u) => (
                          <option key={u.user_id} value={u.user_id}>
                            {u.full_name} {u.class_name ? `(${u.class_name})` : `(@${u.username})`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Pinjam</label>
                      <Input type="date" required value={loanDate} onChange={(e) => setLoanDate(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Jatuh Tempo</label>
                      <Input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">Catatan (Opsional)</label>
                      <Input value={loanNotes} onChange={(e) => setLoanNotes(e.target.value)} className="text-xs" />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      resetFormState();
                      setShowForm(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                    {submitting
                      ? 'Menyimpan...'
                      : editingCategory || editingMember || editingEbook
                        ? 'Simpan Perubahan'
                        : 'Simpan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </PermissionGate>
      )}

      {/* Content Area */}
      {submoduleSlug === 'laporan-literasi' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Koleksi Buku</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.books_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Kategori DDC</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.categories_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Anggota Terdaftar</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.members_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Koleksi E-Book</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {report.ebooks_total ?? 0}
                <p className="text-xs font-normal text-slate-500 mt-1">
                  Dibaca: {report.ebooks_reads_total ?? 0}x
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Total Peminjaman</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{report.loans_total ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Terlambat Kembali</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-rose-600">
                {report.loans_overdue ?? 0}
              </CardContent>
            </Card>
            <Card className="sm:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-slate-500">Denda Belum Lunas</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-amber-600 font-mono">
                {formatRupiah(report.unpaid_fines_total ?? 0)}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Ringkasan Periode Literasi</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Periode</th>
                        <th className="px-3 py-2">Total Kunjungan / Baca</th>
                        <th className="px-3 py-2">Total Peminjaman</th>
                        <th className="px-3 py-2">Buku Terpopuler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(report.period_rows ?? []).map((row) => (
                        <tr key={row.period}>
                          <td className="px-3 py-2 font-mono">{row.period}</td>
                          <td className="px-3 py-2 font-semibold">{row.total_visits}</td>
                          <td className="px-3 py-2">{row.total_loans}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{row.top_book_title}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Buku Paling Sering Dipinjam</CardTitle>
              </CardHeader>
              <CardContent>
                {(report.top_books ?? []).length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">Belum ada data sirkulasi buku.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase">
                        <tr>
                          <th className="px-3 py-2">Judul Buku</th>
                          <th className="px-3 py-2">Kategori</th>
                          <th className="px-3 py-2">Total Dipinjam</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(report.top_books ?? []).map((b) => (
                          <tr key={b.id}>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              <div>{b.title}</div>
                              {b.author && <div className="text-[11px] text-slate-500">{b.author}</div>}
                            </td>
                            <td className="px-3 py-2">{b.category || '-'}</td>
                            <td className="px-3 py-2 font-semibold">{b.loans_count}x</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Daftar Data Perpustakaan</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Memuat data perpustakaan...</p>
            ) : submoduleSlug === 'kategori-buku' ? (
              categories.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada kategori DDC.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Kode DDC</th>
                        <th className="px-3 py-2">Nama Kategori</th>
                        <th className="px-3 py-2">Jumlah Judul</th>
                        <th className="px-3 py-2">Total Eksemplar</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {categories.map((c) => (
                        <tr key={c.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{c.ddc_code}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            <div>{c.name}</div>
                            {c.description && <div className="text-[11px] text-slate-500">{c.description}</div>}
                          </td>
                          <td className="px-3 py-2">{c.books_count ?? 0}</td>
                          <td className="px-3 py-2">{c.total_copies ?? 0}</td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit kategori ${c.name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditCategory(c)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus kategori ${c.name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() => setDeleteTarget({ kind: 'category', id: c.id, label: c.name })}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'data-anggota' ? (
              members.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada anggota terdaftar.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">No. Anggota</th>
                        <th className="px-3 py-2">Nama</th>
                        <th className="px-3 py-2">Tipe / Kelas</th>
                        <th className="px-3 py-2">Pinjaman Aktif</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2 font-mono">{m.member_no}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{m.full_name}</td>
                          <td className="px-3 py-2 capitalize">
                            {m.member_type}
                            {m.class_name ? ` • ${m.class_name}` : ''}
                          </td>
                          <td className="px-3 py-2 font-semibold">{m.active_loans_count ?? 0}</td>
                          <td className="px-3 py-2">
                            <Badge variant={m.status === 'aktif' ? 'success' : 'outline'}>{m.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px]"
                                  onClick={() => void handleToggleMemberStatus(m)}
                                >
                                  {m.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit anggota ${m.full_name}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditMember(m)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus anggota ${m.full_name}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() => setDeleteTarget({ kind: 'member', id: m.id, label: m.full_name })}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </PermissionGate>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'e-book' ? (
              ebooks.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Belum ada koleksi e-book.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Judul E-Book</th>
                        <th className="px-3 py-2">Penulis</th>
                        <th className="px-3 py-2">Kategori</th>
                        <th className="px-3 py-2">Jumlah Baca</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {ebooks.map((eb) => (
                        <tr key={eb.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{eb.title}</td>
                          <td className="px-3 py-2 text-slate-600">{eb.author || '-'}</td>
                          <td className="px-3 py-2">{eb.category}</td>
                          <td className="px-3 py-2 font-mono">{eb.read_count}x</td>
                          <td className="px-3 py-2">
                            <Badge variant={eb.status === 'aktif' ? 'success' : 'outline'}>{eb.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1"
                                disabled={eb.status !== 'aktif'}
                                onClick={() => void handleReadEbook(eb)}
                              >
                                <BookOpen className="h-3 w-3" />
                                Baca
                              </Button>
                              <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit e-book ${eb.title}`}
                                  className="h-7 px-2"
                                  onClick={() => handleStartEditEbook(eb)}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Hapus e-book ${eb.title}`}
                                  className="h-7 px-2 text-rose-600 hover:text-rose-700"
                                  onClick={() => setDeleteTarget({ kind: 'ebook', id: eb.id, label: eb.title })}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </PermissionGate>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : submoduleSlug === 'denda-keterlambatan' ? (
              loans.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Tidak ada denda keterlambatan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Anggota</th>
                        <th className="px-3 py-2">Judul Buku</th>
                        <th className="px-3 py-2">Hari Terlambat</th>
                        <th className="px-3 py-2">Nominal Denda</th>
                        <th className="px-3 py-2">Status Bayar</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {loans.map((l) => (
                        <tr key={l.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{l.borrower?.username || '-'}</td>
                          <td className="px-3 py-2">{l.book?.title || '-'}</td>
                          <td className="px-3 py-2">{l.days_late ?? 0} hari</td>
                          <td className="px-3 py-2 font-mono font-semibold text-amber-700">
                            {formatRupiah(l.fine_amount)}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={l.fine_paid ? 'success' : 'danger'}>
                              {l.fine_paid ? 'Lunas' : 'Belum Lunas'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            {!l.fine_paid && (
                              <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] gap-1"
                                  onClick={() => void handlePayFine(l)}
                                >
                                  <Coins className="h-3 w-3" />
                                  Tandai Lunas
                                </Button>
                              </PermissionGate>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : loans.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data peminjaman buku.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">ISBN / ID</th>
                      <th className="px-3 py-2">Anggota</th>
                      <th className="px-3 py-2">Judul Buku</th>
                      <th className="px-3 py-2">Tgl Pinjam</th>
                      <th className="px-3 py-2">
                        {submoduleSlug === 'riwayat-peminjaman' ? 'Tgl Kembali' : 'Jatuh Tempo'}
                      </th>
                      <th className="px-3 py-2">Status</th>
                      {submoduleSlug === 'peminjaman-pengembalian' && (
                        <th className="px-3 py-2 text-right">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loans.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 font-mono">{l.book?.isbn || l.id.slice(0, 8)}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{l.borrower?.username || '-'}</td>
                        <td className="px-3 py-2">{l.book?.title || '-'}</td>
                        <td className="px-3 py-2">{l.loan_date.slice(0, 10)}</td>
                        <td className="px-3 py-2">
                          {submoduleSlug === 'riwayat-peminjaman'
                            ? l.returned_at
                              ? l.returned_at.slice(0, 10)
                              : `Tempo: ${l.due_date.slice(0, 10)}`
                            : l.due_date.slice(0, 10)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={l.status === 'dikembalikan' ? 'success' : 'warning'}>
                            {l.status}
                          </Badge>
                        </td>
                        {submoduleSlug === 'peminjaman-pengembalian' && (
                          <td className="px-3 py-2 text-right">
                            {l.status === 'dipinjam' && (
                              <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] gap-1"
                                  onClick={() => void handleReturnLoan(l)}
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Kembalikan
                                </Button>
                              </PermissionGate>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {submoduleSlug === 'peminjaman-pengembalian' && loanRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Ajuan Pinjam Buku dari Portal Siswa ({loanRequests.filter((r) => r.status === 'menunggu').length} Menunggu)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Siswa</th>
                    <th className="px-3 py-2">Judul Buku</th>
                    <th className="px-3 py-2">Catatan</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loanRequests.map((reqItem) => (
                    <tr key={reqItem.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {reqItem.student?.full_name || '-'}
                        {reqItem.student?.nis ? ` (${reqItem.student.nis})` : ''}
                      </td>
                      <td className="px-3 py-2">{reqItem.book?.title || '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{reqItem.notes || '-'}</td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            reqItem.status === 'disetujui'
                              ? 'success'
                              : reqItem.status === 'ditolak'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {reqItem.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {reqItem.status === 'menunggu' && (
                          <PermissionGate permission={LIBRARY_MANAGE_PERMISSION}>
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                onClick={() => void handleDecideLoanRequest(reqItem, 'disetujui')}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Setujui
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 text-[11px] text-rose-600 hover:text-rose-700"
                                onClick={() => void handleDecideLoanRequest(reqItem, 'ditolak')}
                              >
                                Tolak
                              </Button>
                            </div>
                          </PermissionGate>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Konfirmasi Hapus Data Perpustakaan"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data "${deleteTarget.label}"? Tindakan ini tercatat di audit log.`
            : ''
        }
        affectedItemName={deleteTarget?.label}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
