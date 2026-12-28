import type { PaginatedResponse } from '@/types/api';

// Complete lists for local filters, summary counts and physical inventory.
export async function collectPages<T>(read: (page: number) => Promise<PaginatedResponse<T>>) {
  const first = await read(1);
  const data = [...first.data];
  for (let page = 2; page <= (first.meta?.totalPages ?? 1); page++) {
    const result = await read(page);
    if (result.meta.page !== page || result.meta.total !== first.meta.total) {
      throw new Error('Daftar berubah saat dimuat. Silakan muat ulang.');
    }
    data.push(...result.data);
  }
  return { ...first, data };
}
