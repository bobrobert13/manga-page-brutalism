import { useConfiguredCatalogService } from '@/composables/services/catalog';
import type { LibraryService } from './library-service.contract';
import { useLibraryFixtureService } from './useLibraryFixtureService';
import { useLibraryService, type TokenProvider } from './useLibraryService';

export interface ConfiguredLibraryOptions {
  /** Identidad de la sesión, ya validada por el middleware de Clerk. */
  userId: string;
  /** Token por operación para el adapter HTTP. */
  getToken?: TokenProvider;
}

function usesApiSource(): boolean {
  return import.meta.env.PUBLIC_LIBRARY_SOURCE === 'api';
}

/**
 * Selecciona el adapter según `PUBLIC_LIBRARY_SOURCE`. Mismo patrón que el
 * catálogo: la página no sabe si los datos vienen de fixtures o de una API.
 */
export function useConfiguredLibraryService(options: ConfiguredLibraryOptions): LibraryService {
  if (usesApiSource()) {
    return useLibraryService({ getToken: options.getToken });
  }

  return useLibraryFixtureService({
    userId: options.userId,
    catalog: useConfiguredCatalogService(),
  });
}

export type { LibraryService } from './library-service.contract';
