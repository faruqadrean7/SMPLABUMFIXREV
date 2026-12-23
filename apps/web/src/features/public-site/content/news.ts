/**
 * Fallback publikasi resmi SMP Laboratorium UM.
 * Data dicatat dari https://smplab-um.sch.id/ pada 2026-12-23.
 * Aset memakai URL asli situs, bukan foto sintetis.
 */
export interface NewsArticleItem {
  id: string;
  slug: string;
  title: string;
  category: { id: string; name: string; slug: string; badgeStyle: string };
  published_at: string;
  dateFormatted: string;
  author: string;
  readingTime: string;
  excerpt: string;
  image: string;
  isFeatured?: boolean;
}

export interface NewsCategoryTab { id: string; name: string; slug: string }

export const NEWS_CATEGORIES: NewsCategoryTab[] = [
  { id: 'cat-all', name: 'Semua', slug: '' },
  { id: 'cat-berita', name: 'Berita', slug: 'berita' },
  { id: 'cat-spmb', name: 'Informasi SPMB', slug: 'informasi-spmb' },
  { id: 'cat-kesiswaan', name: 'Kesiswaan', slug: 'kesiswaan' },
];

const SOURCE = 'https://smplab-um.sch.id/';
const makeArticle = (article: NewsArticleItem): NewsArticleItem => article;

export const NEWS_FEATURED_ARTICLE = makeArticle({
  id: 'real-spmb-2026-2027', slug: 'spmb-2026-2027', title: 'SPMB 2026/2027',
  category: { id: 'cat-spmb', name: 'Informasi SPMB', slug: 'informasi-spmb', badgeStyle: 'bg-[#0C7278] text-white' },
  published_at: '2026-01-17T00:00:00Z', dateFormatted: '17 Januari 2026', author: 'Admin SMP LAB UM', readingTime: '1 menit baca',
  excerpt: 'Informasi penerimaan peserta didik baru SMP Laboratorium Universitas Negeri Malang tahun ajaran 2026/2027.',
  image: `${SOURCE}wp-content/uploads/2026/01/Poster-SPMB-SMP-Lab-UM-2026-4-204x300.jpg`, isFeatured: true,
});

export const NEWS_GRID_ARTICLES: NewsArticleItem[] = [
  makeArticle({ id: 'real-maulid-1446', slug: 'maulid-nabi-muhammad-1446', title: 'Maulid Nabi Muhammad 1446', category: { id: 'cat-kesiswaan', name: 'Kesiswaan', slug: 'kesiswaan', badgeStyle: 'bg-[#D45B45] text-white' }, published_at: '2025-01-17T00:00:00Z', dateFormatted: '17 Januari 2025', author: 'Admin SMP LAB UM', readingTime: '1 menit baca', excerpt: 'Peringatan Maulid Nabi Muhammad 1446 menjadi ruang bagi warga sekolah untuk menumbuhkan kecintaan kepada Rasulullah melalui kegiatan keagamaan dan selawat.', image: `${SOURCE}wp-content/uploads/2025/01/Tim-Banjari-yang-Mengiringi-Selawat-Nabi-300x169.jpg` }),
  makeArticle({ id: 'real-icp-camp', slug: 'icp-camp-kindness-keeps-nation', title: 'ICP Camp “Kindness Keeps Nation”', category: { id: 'cat-kesiswaan', name: 'Kesiswaan', slug: 'kesiswaan', badgeStyle: 'bg-[#D45B45] text-white' }, published_at: '2025-01-15T00:00:00Z', dateFormatted: '15 Januari 2025', author: 'Admin SMP LAB UM', readingTime: '1 menit baca', excerpt: 'ICP Camp “Kindness Keeps Nation” mengangkat pembiasaan kebaikan, kepedulian, dan pengalaman belajar bersama.', image: `${SOURCE}wp-content/uploads/2025/01/Screenshot-2025-01-09-083143-300x169.png` }),
  makeArticle({ id: 'real-quality-of-life', slug: 'peningkatan-kualitas-diri-dimulai-dari-sekarang', title: 'Peningkatan Kualitas Diri Dimulai dari Sekarang untuk Manfaat yang Akan Datang', category: { id: 'cat-berita', name: 'Berita', slug: 'berita', badgeStyle: 'bg-[#0A3D62] text-white' }, published_at: '2025-01-13T00:00:00Z', dateFormatted: '13 Januari 2025', author: 'Admin SMP LAB UM', readingTime: '3 menit baca', excerpt: 'Artikel tentang peningkatan kualitas diri melalui belajar, pengelolaan waktu, kesehatan, kemampuan adaptif, dan kelompok belajar.', image: `${SOURCE}wp-content/uploads/2025/01/42108-ilustrasi-meningkatkan-kualitas-diri-300x168.jpg` }),
  makeArticle({ id: 'real-ppdb-2025-2026', slug: 'ppdb-tahun-ajaran-2025-2026', title: 'PPDB Tahun Ajaran 2025/2026', category: { id: 'cat-spmb', name: 'Informasi SPMB', slug: 'informasi-spmb', badgeStyle: 'bg-[#0C7278] text-white' }, published_at: '2025-01-09T00:00:00Z', dateFormatted: '9 Januari 2025', author: 'Admin SMP LAB UM', readingTime: '1 menit baca', excerpt: 'Penerimaan Peserta Didik Baru tahun ajaran 2025/2026 dibuka pada Senin, 6 Januari 2025.', image: `${SOURCE}wp-content/uploads/2025/01/Flyer-SMP-Lab-UM-1-1024x725.jpeg` }),
];
