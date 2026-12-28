import crypto from 'node:crypto';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js';

export default function nextConfigFunction(phase) {
  // Non-production dev server: bagikan ADMIN_GATEWAY_SECRET acak per-boot
  // antara Node runtime (/api/admin-session) dan Edge runtime (middleware.ts).
  if (
    phase === PHASE_DEVELOPMENT_SERVER &&
    process.env.NODE_ENV !== 'production' &&
    (!process.env.ADMIN_GATEWAY_SECRET || process.env.ADMIN_GATEWAY_SECRET.trim().length < 16)
  ) {
    process.env.ADMIN_GATEWAY_SECRET = crypto.randomBytes(32).toString('hex');
  }
  // BATCH 5B - A.4: Guard produksi dilewati HANYA bila perintah persis `next lint` (argv[2] === 'lint')
  const isExactNextLint = process.argv[2] === 'lint';

  // Validasi Lingkungan Produksi: Mock mode dilarang keras aktif saat build / startup production
  if (
    !isExactNextLint &&
    phase === PHASE_PRODUCTION_BUILD &&
    (process.env.NEXT_PUBLIC_MOCK_MODE === 'true' || process.env.NEXT_PUBLIC_USE_MOCK === 'true')
  ) {
    throw new Error('FATAL: Mock mode dilarang keras aktif pada lingkungan production (NEXT_PUBLIC_MOCK_MODE / NEXT_PUBLIC_USE_MOCK = true)!');
  }

  // Validasi Lingkungan Produksi: ADMIN_LOGIN_PATH tidak boleh memakai default di production
  if (
    !isExactNextLint &&
    phase === PHASE_PRODUCTION_BUILD &&
    (!process.env.ADMIN_LOGIN_PATH || process.env.ADMIN_LOGIN_PATH === '/secret-admin-gate-login')
  ) {
    throw new Error('FATAL: Lingkungan production dilarang keras memakai ADMIN_LOGIN_PATH default (/secret-admin-gate-login). Konfigurasikan ADMIN_LOGIN_PATH unik di environment!');
  }

  /** @type {import('next').NextConfig} */
  const nextConfig = {
  optimizeFonts: false,
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '8000',
      },
      {
        protocol: 'http',
        hostname: 'api',
        port: '8000',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/admin/grades',
        destination: '/admin/academic/grades',
        permanent: false,
      },
      {
        source: '/admin/grades/input',
        destination: '/admin/academic/grades',
        permanent: false,
      },
      {
        source: '/admin/grades/progress-report',
        destination: '/admin/academic/progress-reports',
        permanent: false,
      },
      {
        source: '/admin/grades/report-cards',
        destination: '/admin/academic/report-cards',
        permanent: false,
      },
      // === KONSOLIDASI RUTE DUPLIKAT & USANG (GAP-DUP-01) ===
      {
        source: '/admin/users',
        destination: '/admin/settings/users',
        permanent: false,
      },
      {
        source: '/admin/facilities/library',
        destination: '/admin/library',
        permanent: false,
      },
      {
        source: '/portal/siswa/notifications',
        destination: '/portal/notifikasi',
        permanent: false,
      },
      {
        source: '/portal/ortu/notifications',
        destination: '/portal/notifikasi',
        permanent: false,
      },
      // === URL ALIASES SESUAI SPESIFIKASI PORTAL SEKOLAH ===
      {
        source: '/guru',
        destination: '/portal/guru',
        permanent: false,
      },
      {
        source: '/guru/sarpras',
        destination: '/portal/guru/fasilitas',
        permanent: false,
      },
      {
        source: '/portal/guru/sarpras',
        destination: '/portal/guru/fasilitas',
        permanent: false,
      },
      {
        source: '/guru/:path*',
        destination: '/portal/guru/:path*',
        permanent: false,
      },
      {
        source: '/siswa',
        destination: '/portal/siswa',
        permanent: false,
      },
      {
        source: '/siswa/:path*',
        destination: '/portal/siswa/:path*',
        permanent: false,
      },
      {
        source: '/ortu',
        destination: '/portal/ortu',
        permanent: false,
      },
      {
        source: '/ortu/:path*',
        destination: '/portal/ortu/:path*',
        permanent: false,
      },
      {
        source: '/staf',
        destination: '/portal/staf',
        permanent: false,
      },
      {
        source: '/staf/:path*',
        destination: '/portal/staf/:path*',
        permanent: false,
      },
      {
        source: '/kepsek',
        destination: '/portal/kepsek',
        permanent: false,
      },
      {
        source: '/kepsek/:path*',
        destination: '/portal/kepsek/:path*',
        permanent: false,
      },
      {
        source: '/ppdb',
        destination: '/spmb',
        permanent: true,
      },
      {
        source: '/ppdb/:path*',
        destination: '/spmb/:path*',
        permanent: true,
      },
      {
        source: '/admin/ppdb',
        destination: '/admin/spmb',
        permanent: true,
      },
      {
        source: '/admin/ppdb/:path*',
        destination: '/admin/spmb/:path*',
        permanent: true,
      },
    ];
  },
  // Teruskan /api/* ke backend Laravel supaya frontend & API satu origin.
  // Bisa dioverride lewat API_INTERNAL_URL (mis. saat API ada di host lain).
  async rewrites() {
    const apiInternal = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000';
    return [
      {
        source: '/api/:path*',
        destination: `${apiInternal}/api/:path*`,
      },
    ];
  },
};

  return nextConfig;
}

const baseConfig = nextConfigFunction('phase-development-server');
Object.assign(nextConfigFunction, baseConfig);

