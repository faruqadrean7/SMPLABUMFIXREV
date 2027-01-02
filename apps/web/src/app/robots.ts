import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://smplab-um.sch.id').replace(/\/+$/, '');
const ALLOW_INDEXING =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_ALLOW_INDEXING !== 'false';

export default function robots(): MetadataRoute.Robots {
  if (!ALLOW_INDEXING) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/portal',
          '/pengawas',
          '/verifikasi',
          '/api',
          '/masuk',
          '/lupa-password',
          '/reset-password',
          '/auth',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
