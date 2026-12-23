/** Fallback galeri memakai URL aset asli dari situs resmi SMP Laboratorium UM. */
export interface GalleryCategoryTab { id: string; name: string; slug: string }
export interface GalleryAlbumDetailItem {
  id: string; title: string;
  category: { name: string; slug: string; badgeStyle: string };
  created_at: string; dateFormatted: string; items_count: number; cover: string; description: string;
  items?: Array<{ id: string; caption: string; url: string }>;
}

export const GALLERY_CATEGORIES: GalleryCategoryTab[] = [
  { id: 'cat-all', name: 'Semua', slug: '' },
  { id: 'cat-kesiswaan', name: 'Kesiswaan', slug: 'kesiswaan' },
  { id: 'cat-spmb', name: 'SPMB', slug: 'spmb' },
  { id: 'cat-artikel', name: 'Artikel', slug: 'artikel' },
];

const SOURCE = 'https://smplab-um.sch.id/';
const image = (path: string) => `${SOURCE}wp-content/uploads/${path}`;

export const DEFAULT_GALLERY_ALBUMS: GalleryAlbumDetailItem[] = [
  {
    id: 'real-maulid-1446', title: 'Maulid Nabi Muhammad 1446', category: { name: 'Kesiswaan', slug: 'kesiswaan', badgeStyle: 'bg-[#D45B45] text-white' },
    created_at: '2025-01-17T00:00:00Z', dateFormatted: '17 Januari 2025', items_count: 1,
    cover: image('2025/01/Tim-Banjari-yang-Mengiringi-Selawat-Nabi-300x169.jpg'),
    description: 'Dokumentasi kegiatan keagamaan dan tim banjari yang mengiringi selawat Nabi.',
    items: [{ id: 'maulid-1', caption: 'Tim banjari yang mengiringi selawat Nabi', url: image('2025/01/Tim-Banjari-yang-Mengiringi-Selawat-Nabi-300x169.jpg') }],
  },
  {
    id: 'real-icp-camp', title: 'ICP Camp “Kindness Keeps Nation”', category: { name: 'Kesiswaan', slug: 'kesiswaan', badgeStyle: 'bg-[#D45B45] text-white' },
    created_at: '2025-01-15T00:00:00Z', dateFormatted: '15 Januari 2025', items_count: 1,
    cover: image('2025/01/Screenshot-2025-01-09-083143-300x169.png'),
    description: 'Dokumentasi ICP Camp dengan tema Kindness Keeps Nation.',
    items: [{ id: 'icp-1', caption: 'ICP Camp “Kindness Keeps Nation”', url: image('2025/01/Screenshot-2025-01-09-083143-300x169.png') }],
  },
  {
    id: 'real-spmb-2026-2027', title: 'SPMB 2026/2027', category: { name: 'SPMB', slug: 'spmb', badgeStyle: 'bg-[#0C7278] text-white' },
    created_at: '2026-01-17T00:00:00Z', dateFormatted: '17 Januari 2026', items_count: 1,
    cover: image('2026/01/Poster-SPMB-SMP-Lab-UM-2026-4-204x300.jpg'),
    description: 'Poster informasi penerimaan peserta didik baru tahun ajaran 2026/2027.',
    items: [{ id: 'spmb-1', caption: 'Poster SPMB SMP Laboratorium UM 2026/2027', url: image('2026/01/Poster-SPMB-SMP-Lab-UM-2026-4-204x300.jpg') }],
  },
  {
    id: 'real-quality-of-life', title: 'Peningkatan Kualitas Diri', category: { name: 'Artikel', slug: 'artikel', badgeStyle: 'bg-[#0A3D62] text-white' },
    created_at: '2025-01-13T00:00:00Z', dateFormatted: '13 Januari 2025', items_count: 1,
    cover: image('2025/01/42108-ilustrasi-meningkatkan-kualitas-diri-300x168.jpg'),
    description: 'Ilustrasi artikel tentang peningkatan kualitas diri untuk manfaat yang akan datang.',
    items: [{ id: 'quality-1', caption: 'Ilustrasi peningkatan kualitas diri', url: image('2025/01/42108-ilustrasi-meningkatkan-kualitas-diri-300x168.jpg') }],
  },
];

export const GALLERY_VIDEO_SHOWCASE = {
  badge: 'Video Profil Resmi', title: 'Video Profil SMP Laboratorium UM',
  description: 'Video profil sekolah yang ditautkan dari kanal resmi SMP Laboratorium UM.', affiliation: 'Universitas Negeri Malang',
  youtubeId: 'BxQztnwi_74', embedUrl: 'https://www.youtube-nocookie.com/embed/BxQztnwi_74', youtubeWatchUrl: 'https://www.youtube.com/watch?v=BxQztnwi_74',
};
