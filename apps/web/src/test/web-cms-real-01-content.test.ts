import { describe, expect, it } from 'vitest';
import { NEWS_FEATURED_ARTICLE, NEWS_GRID_ARTICLES } from '@/features/public-site/content/news';
import { DEFAULT_GALLERY_ALBUMS } from '@/features/public-site/content/gallery';

describe('WEB-CMS-REAL-01 konten publik resmi', () => {
  it('memakai URL aset resmi untuk setiap fallback berita', () => {
    const articles = [NEWS_FEATURED_ARTICLE, ...NEWS_GRID_ARTICLES];
    expect(articles).toHaveLength(5);
    expect(articles.every((article) => article.image.startsWith('https://smplab-um.sch.id/'))).toBe(true);
    expect(articles.every((article) => article.slug && article.title && article.excerpt)).toBe(true);
  });

  it('memakai URL aset resmi untuk setiap fallback galeri', () => {
    expect(DEFAULT_GALLERY_ALBUMS.length).toBeGreaterThan(0);
    expect(DEFAULT_GALLERY_ALBUMS.every((album) => album.cover.startsWith('https://smplab-um.sch.id/'))).toBe(true);
    expect(DEFAULT_GALLERY_ALBUMS.flatMap((album) => album.items ?? []).every((item) => item.url.startsWith('https://smplab-um.sch.id/'))).toBe(true);
  });
});
