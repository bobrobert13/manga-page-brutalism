import { describe, expect, it } from 'vitest';
import type { Manga } from '@/types/manga';
import { buildCatalogSitemapEntries } from './catalog.sitemap';

function manga(slug: string, updatedAt?: string): Manga {
  return {
    slug,
    title: slug.toUpperCase(),
    acronym: 'XX',
    author: 'Author',
    type: 'Manga',
    status: 'En curso',
    genres: ['Seinen'],
    coverColor: '#111111',
    coverPattern: 'dots',
    volumeCount: 'Vol. 1',
    rating: '9.0',
    format: 'manga',
    synopsis: 'Sinopsis.',
    ...(updatedAt ? { updatedAt } : {}),
  };
}

describe('buildCatalogSitemapEntries', () => {
  it('always includes the static pages first', () => {
    const entries = buildCatalogSitemapEntries([], {});
    expect(entries.map((entry) => entry.loc)).toEqual([
      '/',
      '/catalogo',
      '/terminos',
      '/privacidad',
    ]);
  });

  it('adds title and chapter paths, carrying lastmod from the title', () => {
    const entries = buildCatalogSitemapEntries([manga('berserk', '2026-07-31T12:00:00.000Z')], {
      berserk: { 374: 18, 373: 16 },
    });

    expect(entries).toContainEqual({
      loc: '/titulo/berserk',
      lastmod: '2026-07-31T12:00:00.000Z',
    });
    expect(entries.map((entry) => entry.loc)).toEqual(
      expect.arrayContaining(['/titulo/berserk/374', '/titulo/berserk/373'])
    );
  });

  it('skips chapters for titles without page data', () => {
    const entries = buildCatalogSitemapEntries([manga('watchmen')], {});
    expect(entries.map((entry) => entry.loc)).toEqual([
      '/',
      '/catalogo',
      '/terminos',
      '/privacidad',
      '/titulo/watchmen',
    ]);
    expect(entries[4].lastmod).toBeUndefined();
  });
});
