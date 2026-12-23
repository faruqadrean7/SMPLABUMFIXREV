/** Reuse existing services inside the student shell on mobile. */
export function studentMobileHref(href: string): string {
  if (href === '/portal/notifikasi') return '/portal/siswa/notifikasi';
  if (href === '/lapor') return '/portal/siswa/lapor';
  return href;
}
