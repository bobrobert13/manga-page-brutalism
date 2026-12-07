import { describe, expect, it } from 'vitest';
import {
  SITEMAP_MAX_URLS,
  buildSitemapIndex,
  buildSitemapUrlSet,
  chunkSitemapEntries,
  escapeXml,
} from './sitemap';

describe('escapeXml', () => {
  it('escapes the five XML-significant characters', () => {
    expect(escapeXml(`a & b < c > d " e ' f`)).toBe('a &amp; b &lt; c &gt; d &quot; e &apos; f');
  });
});

describe('chunkSitemapEntries', () => {
  it('keeps a small catalog in a single chunk', () => {
    const entries = Array.from({ length: 3 }, (_, index) => ({ loc: `/titulo/${index}` }));
    expect(chunkSitemapEntries(entries)).toEqual([entries]);
  });

  it('splits above the protocol limit and drops empty chunks', () => {
    const entries = Array.from({ length: SITEMAP_MAX_URLS + 1 }, (_, index) => ({
      loc: `/titulo/${index}`,
    }));
    const chunks = chunkSitemapEntries(entries);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(SITEMAP_MAX_URLS);
    expect(chunkSitemapEntries([])).toEqual([]);
  });
});

describe('buildSitemapUrlSet', () => {
  it('emits absolute URLs and an optional lastmod', () => {
    const xml = buildSitemapUrlSet(
      [{ loc: '/', lastmod: '2026-07-31T12:00:00.000Z' }, { loc: '/catalogo' }],
      'https://inkpxl.example'
    );

    expect(xml).toContain('<loc>https://inkpxl.example/</loc>');
    expect(xml).toContain('<loc>https://inkpxl.example/catalogo</loc>');
    expect(xml).toContain('<lastmod>2026-07-31T12:00:00.000Z</lastmod>');
    expect(xml.match(/<url>/g)).toHaveLength(2);
  });

  it('escapes query-string ampersands inside a location', () => {
    const xml = buildSitemapUrlSet([{ loc: '/catalogo?sort=az&page=2' }], 'https://inkpxl.example');
    expect(xml).toContain('&amp;');
    expect(xml).not.toContain('&page=');
  });
});

describe('buildSitemapIndex', () => {
  it('lists one absolute entry per sitemap chunk', () => {
    const xml = buildSitemapIndex(2, 'https://inkpxl.example');
    expect(xml).toContain('<sitemapindex');
    expect(xml).toContain('<loc>https://inkpxl.example/sitemap/1.xml</loc>');
    expect(xml).toContain('<loc>https://inkpxl.example/sitemap/2.xml</loc>');
  });
});
