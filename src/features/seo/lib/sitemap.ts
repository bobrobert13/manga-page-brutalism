/**
 * Sitemap serialization — pure functions over `SitemapEntry`.
 *
 * Google ignores `changefreq` and `priority`, so entries carry only `loc` and
 * an optional `lastmod`.
 */
import type { SitemapEntry } from '@/types/seo';

/** Protocol limit for a single sitemap file. */
export const SITEMAP_MAX_URLS = 50_000;

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char);
}

function toAbsolute(loc: string, siteUrl: string): string {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return new URL(loc.replace(/^\/+/, ''), base).toString();
}

/** Splits entries into protocol-sized chunks; an empty catalog yields no chunks. */
export function chunkSitemapEntries(
  entries: readonly SitemapEntry[]
): readonly (readonly SitemapEntry[])[] {
  if (entries.length === 0) return [];
  const chunks: SitemapEntry[][] = [];
  for (let index = 0; index < entries.length; index += SITEMAP_MAX_URLS) {
    chunks.push(entries.slice(index, index + SITEMAP_MAX_URLS) as SitemapEntry[]);
  }
  return chunks;
}

export function buildSitemapUrlSet(entries: readonly SitemapEntry[], siteUrl: string): string {
  const urls = entries
    .map((entry) => {
      const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(toAbsolute(entry.loc, siteUrl))}</loc>${lastmod}</url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function buildSitemapIndex(chunkCount: number, siteUrl: string): string {
  const sitemaps = Array.from(
    { length: chunkCount },
    (_, index) =>
      `  <sitemap><loc>${escapeXml(toAbsolute(`/sitemap/${index + 1}.xml`, siteUrl))}</loc></sitemap>`
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps}
</sitemapindex>
`;
}
