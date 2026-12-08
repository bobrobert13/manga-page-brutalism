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

function catalogReturning(result: ServiceResult<readonly Manga[]>): CatalogService {
  return { ...useCatalogFixtureService(), getAll: async () => result };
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

  it('uses the catalog it was given instead of importing one', async () => {
    const single = MANGAS[0];
    if (!single) throw new Error('The catalog fixture needs at least one title.');

    const service = useLibraryFixtureService({
      userId: 'reader-contract',
      catalog: catalogReturning({ ok: true, data: [single] }),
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
      catalog: catalogReturning(
        failure(createServiceError('unavailable', 'Catálogo no disponible', { status: 503 }))
      ),
      now: NOW,
    });

    const result = await service.getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('unavailable');
  });
});
