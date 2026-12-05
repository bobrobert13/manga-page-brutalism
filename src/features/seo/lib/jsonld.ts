/**
 * JSON-LD builders — one `@graph` per page keeps ids stable and avoids the
 * duplicate-schema problem the previous two-block approach had.
 */
import { ROUTES } from '@/config/index.config';
import type { Manga } from '@/types/manga';

export interface JsonLdGraph {
  '@context': 'https://schema.org';
  '@graph': Record<string, unknown>[];
}

export interface SiteGraphInput {
  siteUrl: string;
  name: string;
  description: string;
  locale: string;
}

export interface BookGraphInput {
  siteUrl: string;
  manga: Manga;
  canonicalPath: string;
  chapter?: { number: number; title: string };
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

function absolute(path: string, siteUrl: string): string {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return new URL(path.replace(/^\/+/, ''), base).toString();
}

export function buildSiteGraph(input: SiteGraphInput): JsonLdGraph {
  const home = absolute('/', input.siteUrl).replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${home}/#website`,
        name: input.name,
        description: input.description,
        url: `${home}/`,
        inLanguage: input.locale,
        publisher: { '@id': `${home}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${home}/#organization`,
        name: input.name,
        url: `${home}/`,
      },
    ],
  };
}

export function buildBookGraph(input: BookGraphInput): JsonLdGraph {
  const url = absolute(input.canonicalPath, input.siteUrl);
  const book: Record<string, unknown> = {
    '@type': 'Book',
    '@id': `${url}#book`,
    name: input.manga.title,
    url,
    author: { '@type': 'Person', name: input.manga.author },
    inLanguage: 'es-419',
    image: absolute(ROUTES.ogImage(input.manga.slug), input.siteUrl),
    genre: input.manga.genres,
    description: input.manga.synopsis,
    publisher: input.manga.publisher
      ? { '@type': 'Organization', name: input.manga.publisher }
      : undefined,
  };

  if (input.chapter) {
    book.hasPart = {
      '@type': 'Chapter',
      position: input.chapter.number,
      name: input.chapter.title,
      isPartOf: { '@id': `${url}#book` },
    };
  }

  return { '@context': 'https://schema.org', '@graph': [book] };
}

export function buildBreadcrumbList(
  siteUrl: string,
  items: readonly BreadcrumbItem[]
): JsonLdGraph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.label,
          ...(item.href ? { item: absolute(item.href, siteUrl) } : {}),
        })),
      },
    ],
  };
}

export function buildCatalogItemList(siteUrl: string, items: readonly Manga[]): JsonLdGraph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((manga, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: absolute(ROUTES.title(manga.slug), siteUrl),
          name: manga.title,
        })),
      },
    ],
  };
}

/** Merges graphs into a single `@graph`, deduplicating by `@id` when present. */
export function mergeGraphs(graphs: readonly JsonLdGraph[]): JsonLdGraph {
  const seen = new Set<string>();
  const nodes: Record<string, unknown>[] = [];

  for (const graph of graphs) {
    for (const node of graph['@graph']) {
      const id = typeof node['@id'] === 'string' ? node['@id'] : null;
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      nodes.push(node);
    }
  }

  return { '@context': 'https://schema.org', '@graph': nodes };
}
