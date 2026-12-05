import { describe, expect, it } from 'vitest';
import type { Manga } from '@/types/manga';
import {
  buildBookGraph,
  buildBreadcrumbList,
  buildCatalogItemList,
  buildSiteGraph,
} from './jsonld';

const MANGA: Manga = {
  slug: 'berserk',
  title: 'BERSERK',
  acronym: 'BS',
  titleJp: 'ベルセルク',
  author: 'Kentaro Miura',
  type: 'Manga',
  status: 'En curso',
  genres: ['Seinen'],
  coverColor: '#1A0A0A',
  coverPattern: 'cross',
  volumeCount: 'Vol. 41+',
  rating: '9.6',
  format: 'manga',
  synopsis: 'Una historia de espadas y destino.',
};

describe('buildSiteGraph', () => {
  it('declares WebSite and Organization with absolute ids', () => {
    const graph = buildSiteGraph({
      siteUrl: 'https://inkpxl.example',
      name: 'INK/PXL',
      description: 'Mangas y cómics.',
      locale: 'es-419',
    });

    expect(graph['@graph']).toHaveLength(2);
    expect(graph['@graph'][0]).toMatchObject({
      '@type': 'WebSite',
      '@id': 'https://inkpxl.example/#website',
      url: 'https://inkpxl.example/',
      inLanguage: 'es-419',
    });
    expect(graph['@graph'][1]).toMatchObject({
      '@type': 'Organization',
      '@id': 'https://inkpxl.example/#organization',
      name: 'INK/PXL',
    });
  });
});

describe('buildBookGraph', () => {
  it('describes the title and, when given, the chapter as a part', () => {
    const graph = buildBookGraph({
      siteUrl: 'https://inkpxl.example',
      manga: MANGA,
      canonicalPath: '/titulo/berserk/374',
      chapter: { number: 374, title: 'El fin de un viaje' },
    });

    const book = graph['@graph'].find((node) => node['@type'] === 'Book');
    expect(book).toMatchObject({
      '@id': 'https://inkpxl.example/titulo/berserk/374#book',
      url: 'https://inkpxl.example/titulo/berserk/374',
      name: 'BERSERK',
      author: { '@type': 'Person', name: 'Kentaro Miura' },
      image: 'https://inkpxl.example/og/berserk.svg',
    });
    expect(book?.hasPart).toMatchObject({
      '@type': 'Chapter',
      position: 374,
      name: 'El fin de un viaje',
    });
  });

  it('omits hasPart on the title page and includes the synopsis', () => {
    const graph = buildBookGraph({
      siteUrl: 'https://inkpxl.example',
      manga: MANGA,
      canonicalPath: '/titulo/berserk',
    });

    const book = graph['@graph'].find((node) => node['@type'] === 'Book');
    expect(book?.hasPart).toBeUndefined();
    expect(book?.description).toBe('Una historia de espadas y destino.');
  });
});

describe('buildBreadcrumbList', () => {
  it('numbers items and resolves relative hrefs', () => {
    const graph = buildBreadcrumbList('https://inkpxl.example', [
      { label: 'Inicio', href: '/' },
      { label: 'Catálogo', href: '/catalogo' },
      { label: 'BERSERK' },
    ]);

    const list = graph['@graph'][0] as {
      '@type': string;
      itemListElement: { position: number; name: string; item?: string }[];
    };
    expect(list['@type']).toBe('BreadcrumbList');
    expect(list.itemListElement).toHaveLength(3);
    expect(list.itemListElement[2]).toMatchObject({ position: 3, name: 'BERSERK' });
    expect(list.itemListElement[1].item).toBe('https://inkpxl.example/catalogo');
  });
});

describe('buildCatalogItemList', () => {
  it('lists every manga with an absolute url and position', () => {
    const graph = buildCatalogItemList('https://inkpxl.example', [MANGA]);

    const list = graph['@graph'][0] as {
      '@type': string;
      numberOfItems: number;
      itemListElement: { position: number; url: string; name: string }[];
    };
    expect(list['@type']).toBe('ItemList');
    expect(list.numberOfItems).toBe(1);
    expect(list.itemListElement[0]).toMatchObject({
      position: 1,
      url: 'https://inkpxl.example/titulo/berserk',
      name: 'BERSERK',
    });
  });
});
