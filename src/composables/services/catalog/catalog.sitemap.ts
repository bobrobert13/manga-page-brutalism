/**
 * Sitemap entry derivation shared by the fixture service (and mirrored by the
 * HTTP endpoint). Chapters come from the page-count map because it is the real
 * availability source, not the curated chapter list.
 */
import { ROUTES } from '@/config/index.config';
import type { Manga } from '@/types/manga';
import type { SitemapEntry } from '@/types/seo';

export function buildCatalogSitemapEntries(
  mangas: readonly Manga[],
  chapterPages: Readonly<Record<string, Readonly<Record<string, number>>>>
): readonly SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { loc: ROUTES.home },
    { loc: ROUTES.catalog },
    // Static, indexable legal pages.
    { loc: ROUTES.terms },
    { loc: ROUTES.privacy },
  ];

  for (const manga of mangas) {
    entries.push({
      loc: ROUTES.title(manga.slug),
      ...(manga.updatedAt ? { lastmod: manga.updatedAt } : {}),
    });

    const pages = chapterPages[manga.slug];
    if (!pages) continue;
    for (const number of Object.keys(pages)) {
      entries.push({ loc: ROUTES.chapter(manga.slug, number) });
    }
  }

  return entries;
}
