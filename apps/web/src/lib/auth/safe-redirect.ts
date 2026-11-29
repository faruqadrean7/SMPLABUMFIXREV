/**
 * Validasi terpusat untuk parameter redirect pasca-autentikasi.
 * Mencegah Open Redirect (external URL, protocol-relative //, backslash /\,
 * skema berbahaya seperti javascript:/data:, serta payload URL-encoded).
 */

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const SCHEME_PREFIX_REGEX = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

function containsEncodedDangerousPattern(input: string): boolean {
  let current = input;
  for (let i = 0; i < 3; i += 1) {
    if (
      CONTROL_CHAR_REGEX.test(current) ||
      current.includes('\\') ||
      current.startsWith('//') ||
      SCHEME_PREFIX_REGEX.test(current)
    ) {
      return true;
    }

    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next.trim();
    } catch {
      return true;
    }
  }

  return (
    CONTROL_CHAR_REGEX.test(current) ||
    current.includes('\\') ||
    current.startsWith('//') ||
    SCHEME_PREFIX_REGEX.test(current)
  );
}

/**
 * Mengembalikan internal path yang aman, atau `fallback` bila input tidak valid/berbahaya.
 * Jika `requiredPrefix` diberikan (mis. '/admin'), path wajib berada di bawah prefix tersebut.
 */
export function sanitizeInternalRedirect(
  rawRedirect: string | null | undefined,
  fallback: string,
  requiredPrefix?: string
): string {
  if (!rawRedirect || typeof rawRedirect !== 'string') {
    return fallback;
  }

  const trimmed = rawRedirect.trim();
  if (!trimmed || containsEncodedDangerousPattern(trimmed)) {
    return fallback;
  }

  // Harus diawali tepat satu '/' dan karakter kedua bukan '/', '\', atau spasi
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /^\/[\s\\]/.test(trimmed)) {
    return fallback;
  }

  try {
    const dummyOrigin = 'https://sistlabum.internal';
    const parsed = new URL(trimmed, dummyOrigin);

    if (parsed.origin !== dummyOrigin) {
      return fallback;
    }

    // Pastikan pathname juga aman setelah normalisasi dot-segments oleh URL parser
    const normalizedPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return fallback;
    }

    if (requiredPrefix) {
      const matchesPrefix =
        parsed.pathname === requiredPrefix || parsed.pathname.startsWith(`${requiredPrefix}/`);
      if (!matchesPrefix) {
        return fallback;
      }
    }

    return normalizedPath;
  } catch {
    return fallback;
  }
}
