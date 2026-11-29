import { describe, it, expect } from 'vitest';
import { sanitizeInternalRedirect } from '@/lib/auth/safe-redirect';

describe('BATCH1: sanitizeInternalRedirect (Anti Open-Redirect)', () => {
  it('mengizinkan internal path yang valid beserta query string dan hash', () => {
    expect(sanitizeInternalRedirect('/portal/siswa', '/portal/guru')).toBe('/portal/siswa');
    expect(sanitizeInternalRedirect('/portal/guru/jurnal?tab=hari-ini#atas', '/portal/guru')).toBe(
      '/portal/guru/jurnal?tab=hari-ini#atas'
    );
    expect(sanitizeInternalRedirect('/admin/master/students', '/admin', '/admin')).toBe(
      '/admin/master/students'
    );
    expect(sanitizeInternalRedirect('/admin', '/admin', '/admin')).toBe('/admin');
  });

  it('menolak URL eksternal, protocol-relative, backslash, dan skema berbahaya', () => {
    const fallback = '/portal/siswa';
    const malicious = [
      'https://evil.example',
      'http://evil.example/admin',
      '//evil.example',
      '///evil.example',
      '////evil.example/login',
      '/\\evil.example',
      '/ //evil.example',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(document.cookie)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '/%2fevil.example',
      '/%2f/evil.example',
      '/%5cevil.example',
      '%2f%2fevil.example',
      'https%3A%2F%2Fevil.example',
      '%6a%61%76%61%73%63%72%69%70%74:alert(1)',
      '/%09/evil.example',
      '/%0a/portal/siswa',
      '  ',
      '',
      null,
      undefined,
    ];

    for (const candidate of malicious) {
      expect(sanitizeInternalRedirect(candidate, fallback)).toBe(fallback);
    }
  });

  it('menegakkan requiredPrefix untuk login admin agar tidak keluar dari /admin', () => {
    expect(sanitizeInternalRedirect('/portal/siswa', '/admin', '/admin')).toBe('/admin');
    expect(sanitizeInternalRedirect('/admin-evil', '/admin', '/admin')).toBe('/admin');
    expect(sanitizeInternalRedirect('//evil.example/admin', '/admin', '/admin')).toBe('/admin');
    expect(sanitizeInternalRedirect('/admin/finance/invoices', '/admin', '/admin')).toBe(
      '/admin/finance/invoices'
    );
  });
});
