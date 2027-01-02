import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://smplab-um.sch.id').replace(/\/+$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const publicRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/profil', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/akademik', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/spmb', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/berita', changeFrequency: 'daily', priority: 0.8 },
    { path: '/agenda', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/buletin', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/pendidik', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/galeri', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/unduhan', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/kontak', changeFrequency: 'yearly', priority: 0.5 },
  ];

  return publicRoutes.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
