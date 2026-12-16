import { apiClient } from '@/lib/api/api-client';
import { ApiResponse } from '@/types/api';

export interface LibraryCategoryItem {
  id: string;
  ddc_code: string;
  name: string;
  description?: string | null;
  books_count?: number;
  total_copies?: number;
}

export interface LibraryMemberItem {
  id: string;
  member_no: string;
  student_id?: string | null;
  full_name: string;
  member_type: 'siswa' | 'guru' | 'staf';
  status: 'aktif' | 'nonaktif';
  class_name?: string | null;
  user_id?: string | null;
  active_loans_count?: number;
}

export interface LibraryEbookItem {
  id: string;
  title: string;
  author?: string | null;
  category: string;
  file_url?: string | null;
  read_count: number;
  status: 'aktif' | 'arsip';
}

export interface LibraryBookOption {
  id: string;
  title: string;
  author?: string | null;
  isbn?: string | null;
  category?: string | null;
  book_type: 'fisik' | 'digital';
  stock: number;
  available_stock: number;
}

export interface LibraryBorrowerUserOption {
  user_id: string;
  student_id?: string | null;
  full_name: string;
  username: string;
  class_name?: string | null;
}

export interface LibraryStudentLookupOption {
  student_id: string;
  user_id?: string | null;
  full_name: string;
  nis?: string | null;
  class_name?: string | null;
}

export interface LibraryBorrowersLookup {
  users: LibraryBorrowerUserOption[];
  students: LibraryStudentLookupOption[];
}

export interface LibraryLoanHistoryItem {
  id: string;
  book_id: string;
  borrower_id: string;
  loan_date: string;
  due_date: string;
  returned_at?: string | null;
  status: 'dipinjam' | 'dikembalikan';
  fine_amount: number;
  fine_paid: boolean;
  days_late?: number;
  notes?: string | null;
  book?: { id: string; title: string; isbn?: string | null } | null;
  borrower?: { id: string; username: string; email?: string | null } | null;
}

export interface LibraryStudentLoanRequestItem {
  id: string;
  book_id: string;
  student_id: string;
  status: 'menunggu' | 'disetujui' | 'ditolak' | string;
  notes?: string | null;
  created_at?: string | null;
  book?: { id: string; title: string; isbn?: string | null } | null;
  student?: { id: string; user_id?: string | null; full_name: string; nis?: string | null } | null;
}

export interface LibraryLiteracyTopBook {
  id: string;
  title: string;
  author?: string | null;
  category?: string | null;
  loans_count: number;
}

export interface LibraryLiteracyPeriodRow {
  period: string;
  total_visits: number;
  total_loans: number;
  top_book_title: string;
}

export interface LibraryLiteracyReport {
  books_total: number;
  categories_total: number;
  members_total: number;
  ebooks_total: number;
  ebooks_reads_total?: number;
  loans_total: number;
  loans_overdue: number;
  unpaid_fines_total?: number;
  top_books?: LibraryLiteracyTopBook[];
  period_rows?: LibraryLiteracyPeriodRow[];
}

export const perpustakaanApi = {
  async getLiteracyReport(): Promise<LibraryLiteracyReport> {
    const res = await apiClient.get<ApiResponse<LibraryLiteracyReport>>('/perpustakaan/literacy-report');
    return (
      res.data.data ?? {
        books_total: 0,
        categories_total: 0,
        members_total: 0,
        ebooks_total: 0,
        loans_total: 0,
        loans_overdue: 0,
      }
    );
  },

  async listBooks(search?: string): Promise<LibraryBookOption[]> {
    const res = await apiClient.get<ApiResponse<LibraryBookOption[]>>('/perpustakaan/books', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async listBorrowers(search?: string): Promise<LibraryBorrowersLookup> {
    const res = await apiClient.get<ApiResponse<LibraryBorrowersLookup>>('/perpustakaan/borrowers', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? { users: [], students: [] };
  },

  async listLoanHistory(
    finesOnlyOrParams:
      | boolean
      | { fines_only?: boolean; active_only?: boolean; search?: string; status?: string } = false
  ): Promise<LibraryLoanHistoryItem[]> {
    const params =
      typeof finesOnlyOrParams === 'boolean'
        ? finesOnlyOrParams
          ? { fines_only: 1 }
          : undefined
        : {
            ...(finesOnlyOrParams.fines_only ? { fines_only: 1 } : {}),
            ...(finesOnlyOrParams.active_only ? { active_only: 1 } : {}),
            ...(finesOnlyOrParams.search ? { search: finesOnlyOrParams.search } : {}),
            ...(finesOnlyOrParams.status ? { status: finesOnlyOrParams.status } : {}),
          };

    const res = await apiClient.get<ApiResponse<LibraryLoanHistoryItem[]>>('/perpustakaan/loan-history', {
      params,
    });
    return res.data.data ?? [];
  },

  async createLoan(payload: {
    book_id: string;
    borrower_id: string;
    loan_date?: string;
    due_date: string;
    notes?: string;
  }): Promise<LibraryLoanHistoryItem> {
    const res = await apiClient.post<ApiResponse<LibraryLoanHistoryItem>>('/perpustakaan/loans', payload);
    return res.data.data;
  },

  async returnLoan(
    id: string,
    payload?: { returned_at?: string; fine_paid?: boolean; notes?: string }
  ): Promise<LibraryLoanHistoryItem> {
    const res = await apiClient.patch<ApiResponse<LibraryLoanHistoryItem>>(
      `/perpustakaan/loans/${id}/return`,
      payload ?? {}
    );
    return res.data.data;
  },

  async payFine(id: string): Promise<LibraryLoanHistoryItem> {
    const res = await apiClient.patch<ApiResponse<LibraryLoanHistoryItem>>(`/perpustakaan/loans/${id}/pay-fine`);
    return res.data.data;
  },

  async listCategories(search?: string): Promise<LibraryCategoryItem[]> {
    const res = await apiClient.get<ApiResponse<LibraryCategoryItem[]>>('/perpustakaan/categories', {
      params: search ? { search } : undefined,
    });
    return res.data.data ?? [];
  },

  async createCategory(payload: {
    ddc_code: string;
    name: string;
    description?: string;
  }): Promise<LibraryCategoryItem> {
    const res = await apiClient.post<ApiResponse<LibraryCategoryItem>>('/perpustakaan/categories', payload);
    return res.data.data;
  },

  async updateCategory(
    id: string,
    payload: { ddc_code?: string; name?: string; description?: string | null }
  ): Promise<LibraryCategoryItem> {
    const res = await apiClient.patch<ApiResponse<LibraryCategoryItem>>(
      `/perpustakaan/categories/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteCategory(id: string): Promise<void> {
    await apiClient.delete(`/perpustakaan/categories/${id}`);
  },

  async listMembers(params?: {
    search?: string;
    member_type?: string;
    status?: string;
  }): Promise<LibraryMemberItem[]> {
    const res = await apiClient.get<{ data: LibraryMemberItem[] }>('/perpustakaan/members', { params });
    return res.data.data ?? [];
  },

  async createMember(payload: {
    student_id?: string;
    full_name?: string;
    member_type?: string;
  }): Promise<LibraryMemberItem> {
    const res = await apiClient.post<ApiResponse<LibraryMemberItem>>('/perpustakaan/members', payload);
    return res.data.data;
  },

  async updateMember(
    id: string,
    payload: {
      full_name?: string;
      member_type?: 'siswa' | 'guru' | 'staf';
      status?: 'aktif' | 'nonaktif';
    }
  ): Promise<LibraryMemberItem> {
    const res = await apiClient.patch<ApiResponse<LibraryMemberItem>>(`/perpustakaan/members/${id}`, payload);
    return res.data.data;
  },

  async deleteMember(id: string): Promise<void> {
    await apiClient.delete(`/perpustakaan/members/${id}`);
  },

  async listEbooks(params?: {
    search?: string;
    category?: string;
    status?: string;
  }): Promise<LibraryEbookItem[]> {
    const res = await apiClient.get<{ data: LibraryEbookItem[] }>('/perpustakaan/ebooks', { params });
    return res.data.data ?? [];
  },

  async createEbook(payload: {
    title: string;
    author?: string;
    category?: string;
    file_url?: string;
  }): Promise<LibraryEbookItem> {
    const res = await apiClient.post<ApiResponse<LibraryEbookItem>>('/perpustakaan/ebooks', payload);
    return res.data.data;
  },

  async updateEbook(
    id: string,
    payload: {
      title?: string;
      author?: string | null;
      category?: string;
      file_url?: string | null;
      status?: 'aktif' | 'arsip';
    }
  ): Promise<LibraryEbookItem> {
    const res = await apiClient.patch<ApiResponse<LibraryEbookItem>>(`/perpustakaan/ebooks/${id}`, payload);
    return res.data.data;
  },

  async deleteEbook(id: string): Promise<void> {
    await apiClient.delete(`/perpustakaan/ebooks/${id}`);
  },

  async recordEbookRead(id: string): Promise<LibraryEbookItem> {
    const res = await apiClient.post<ApiResponse<LibraryEbookItem>>(`/perpustakaan/ebooks/${id}/read`);
    return res.data.data;
  },

  async listLoanRequests(params?: {
    status?: string;
    search?: string;
  }): Promise<LibraryStudentLoanRequestItem[]> {
    const res = await apiClient.get<ApiResponse<LibraryStudentLoanRequestItem[]>>(
      '/perpustakaan/loan-requests',
      { params }
    );
    return res.data.data ?? [];
  },

  async decideLoanRequest(
    id: string,
    payload: { decision: 'disetujui' | 'ditolak'; due_date?: string; notes?: string }
  ): Promise<{ request: LibraryStudentLoanRequestItem; loan?: LibraryLoanHistoryItem | null }> {
    const res = await apiClient.patch<
      ApiResponse<{ request: LibraryStudentLoanRequestItem; loan?: LibraryLoanHistoryItem | null }>
    >(`/perpustakaan/loan-requests/${id}/decision`, payload);
    return res.data.data;
  },
};
