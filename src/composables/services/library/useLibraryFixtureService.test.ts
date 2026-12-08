import { describe, expect, it } from 'vitest';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import { useCatalogFixtureService } from '../catalog/useCatalogFixtureService';
import type { CatalogService } from '../catalog/catalog-service.contract';
import { createServiceError } from '../shared/service-error';
import { failure, type ServiceResult } from '../shared/service-result';
import type { Manga } from '@/types/manga';
import { libraryServiceContract } from '../../../../tests/contracts/libraryService.contract';
import { LIBRARY_FIXED_NOW } from '../../../../tests/mocks/library.handlers';
import { useLibraryFixtureService } from './useLibraryFixtureService';

const NOW = () => LIBRARY_FIXED_NOW;

function catalogWith(
  overrides: Partial<CatalogService>,
  getAll: ServiceResult<readonly Manga[]> = { ok: true, data: MANGAS }
): CatalogService {
  return { ...useCatalogFixtureService(), getAll: async () => getAll, ...overrides };
}

libraryServiceContract('Fixture', () =>
  useLibraryFixtureService({
    userId: 'reader-contract',
    catalog: useCatalogFixtureService(),
    now: NOW,
  })
);

describe('useLibraryFixtureService', () => {
  it('marks its data as synthetic', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: useCatalogFixtureService(),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok && result.data.source).toBe('fixture');
  });

  it('resumes titles on a chapter that exists in the catalog', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: useCatalogFixtureService(),
      now: NOW,
    });

    const result = await service.getSummary();
    if (!result.ok) throw new Error('The fixture service must resolve.');

    for (const entry of result.data.reading) {
      const chapters = await useCatalogFixtureService().getChapters(entry.manga.slug);
      const pages = await useCatalogFixtureService().getChapterPageCount(
        entry.manga.slug,
        entry.lastChapter ?? 0
      );

      expect(chapters.ok && pages.ok).toBe(true);
      if (!chapters.ok || !pages.ok) continue;
      expect(chapters.data.map((chapter) => chapter.number)).toContain(String(entry.lastChapter));
      expect(entry.progress?.total).toBe(pages.data);
      expect(entry.progress?.page).toBeLessThanOrEqual(pages.data);
    }
  });

  it('drops a title from the reading shelf when its chapter disappears', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith({ getChapters: async () => ({ ok: true, data: [] }) }),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok && result.data.reading).toEqual([]);
  });

  it('drops a title whose chapter number is not readable', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith({
        getChapters: async () => ({
          ok: true,
          data: [{ number: 'extra', title: 'Especial', publishedAt: 'ayer' }],
        }),
      }),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok && result.data.reading).toEqual([]);
  });

  it('drops a title when the page count cannot be resolved', async () => {
    const failed = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith({
        getChapterPageCount: async () =>
          failure(createServiceError('not_found', 'Sin páginas', { status: 404 })),
      }),
      now: NOW,
    });
    const empty = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith({ getChapterPageCount: async () => ({ ok: true, data: 0 }) }),
      now: NOW,
    });

    const [failedResult, emptyResult] = await Promise.all([
      failed.getSummary(),
      empty.getSummary(),
    ]);

    expect(failedResult.ok && failedResult.data.reading).toEqual([]);
    expect(emptyResult.ok && emptyResult.data.reading).toEqual([]);
  });

  it('falls back to the current clock when no `now` is injected', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: useCatalogFixtureService(),
    });

    const result = await service.getSummary();

    expect(result.ok).toBe(true);
    if (result.ok)
      expect(Date.parse(result.data.reading[0]?.updatedAt ?? '')).toBeLessThanOrEqual(Date.now());
  });

  it('uses the catalog it was given instead of importing one', async () => {
    const single = MANGAS[0];
    if (!single) throw new Error('The catalog fixture needs at least one title.');

    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith({}, { ok: true, data: [single] }),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const entry of [...result.data.reading, ...result.data.saved]) {
      expect(entry.manga.slug).toBe(single.slug);
    }
  });

  it('propagates a catalog failure instead of inventing a library', async () => {
    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogWith(
        {},
        failure(createServiceError('unavailable', 'Catálogo no disponible', { status: 503 }))
      ),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('unavailable');
  });
});
