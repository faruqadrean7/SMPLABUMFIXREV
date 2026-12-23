import { ApiClientError } from '@/lib/api/errors';

export function masterError(error: unknown): string {
  if (error instanceof ApiClientError && Array.isArray(error.details)) {
    const messages = error.details.flatMap((detail) => {
      if ('row' in detail && 'messages' in detail && Array.isArray(detail.messages)) {
        return [`Baris ${detail.row} — ${detail.messages.join(', ')}`];
      }
      return detail.message ? [detail.message] : [];
    });
    if (messages.length) return messages.join('\n');
  }
  return error instanceof Error ? error.message : 'Data gagal disimpan. Silakan coba lagi.';
}
