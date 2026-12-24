/**
 * Validasi URL eksternal/internal sebelum dirender ke `<a href>` atau `window.open()`.
 * Menolak skema berbahaya seperti `javascript:`, `data:`, `vbscript:`, dan protocol-relative `//`.
 */
export function safeExternalUrl(url: string | null | undefined, allowRelative = false): string | null {
  if (!url) {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}
