export interface KeuanganFormState {
  // Kas masuk / keluar
  category: string;
  description: string;
  amount: string;
  transaction_date: string;
  cash_status: 'tercatat' | 'terverifikasi' | 'dibatalkan';
  // Anggaran / RAPBS
  budget_year: string;
  code: string;
  program_name: string;
  funding_source: string;
  planned_amount: string;
  realized_amount: string;
  budget_status: 'draft' | 'disetujui' | 'berjalan';
  // Honorarium
  recipient_name: string;
  activity_name: string;
  payment_date: string;
  honorarium_status: 'diajukan' | 'dibayar';
  record_cash_out: boolean;
  notes: string;
  // Rekonsiliasi
  reconciliation_date: string;
  bank_reference: string;
  bank_amount: string;
  system_amount: string;
}

export function createEmptyKeuanganForm(): KeuanganFormState {
  const today = new Date().toISOString().slice(0, 10);
  const year = String(new Date().getFullYear());
  return {
    category: '',
    description: '',
    amount: '',
    transaction_date: today,
    cash_status: 'tercatat',
    budget_year: year,
    code: '',
    program_name: '',
    funding_source: 'BOS / Komite',
    planned_amount: '',
    realized_amount: '0',
    budget_status: 'disetujui',
    recipient_name: '',
    activity_name: '',
    payment_date: today,
    honorarium_status: 'diajukan',
    record_cash_out: true,
    notes: '',
    reconciliation_date: today,
    bank_reference: '',
    bank_amount: '',
    system_amount: '',
  };
}

export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '-';
  return String(value).slice(0, 10);
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    if (maybeAxios.response?.data?.message) {
      return maybeAxios.response.data.message;
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}
