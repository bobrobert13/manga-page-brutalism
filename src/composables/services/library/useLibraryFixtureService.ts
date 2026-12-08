import type { CatalogService } from '../catalog/catalog-service.contract';
import type { ServiceRequestOptions } from '../shared/service-request';
import type { ServiceResult } from '../shared/service-result';
import { success } from '../shared/service-result';
import { buildSyntheticLibrary } from './library.fixture';
import type { LibraryService } from './library-service.contract';
import type { LibrarySummary } from '@/types/library';

export interface LibraryFixtureServiceOptions {
  /** Identidad de la sesión; solo se usa para sembrar el ejemplo. */
  userId: string;
  catalog: CatalogService;
  /** Inyectable para tests y capturas deterministas. */
  now?: () => number;
}

/**
 * Adapter de ejemplo del contrato `LibraryService`.
 *
 * Reutiliza el catálogo configurado para que los títulos, las portadas y los
 * slugs coincidan con el sitio real. Cuando exista el endpoint, este archivo se
 * retira y `useConfiguredLibraryService` pasa a `useLibraryService`.
 */
export function useLibraryFixtureService(options: LibraryFixtureServiceOptions): LibraryService {
  async function getSummary(
    request: ServiceRequestOptions = {}
  ): Promise<ServiceResult<LibrarySummary>> {
    const catalog = await options.catalog.getAll(request);
    if (!catalog.ok) return catalog;

    return success(
      buildSyntheticLibrary(options.userId, catalog.data, options.now?.() ?? Date.now())
    );
  }

  return { getSummary };
}
