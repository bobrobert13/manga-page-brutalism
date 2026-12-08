import { api, buildAuthHeaders, type ApiClient } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import type { ServiceRequestOptions } from '@/composables/services/shared/service-request';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { LibrarySummary } from '@/types/library';
import type { LibraryService } from './library-service.contract';
import { LIBRARY_ENDPOINTS } from './library.endpoints';
import { isLibrarySummary } from './library.mapper';

export type TokenProvider = () => string | null | undefined | Promise<string | null | undefined>;

export interface LibraryServiceOptions {
  client?: ApiClient;
  /** Se resuelve en cada operación; nunca se captura en el scope del módulo. */
  getToken?: TokenProvider;
}

/**
 * Adapter HTTP del contrato. `GET /library` identifica a la persona por el
 * token de Clerk: la URL no lleva identidad.
 */
export function useLibraryService(options: LibraryServiceOptions = {}): LibraryService {
  const client = options.client ?? api;

  async function getSummary(
    request: ServiceRequestOptions = {}
  ): Promise<ServiceResult<LibrarySummary>> {
    try {
      const token = await options.getToken?.();
      const response = await client.get<unknown>(LIBRARY_ENDPOINTS.summary, {
        signal: request.signal,
        headers: buildAuthHeaders(token),
      });

      if (!isLibrarySummary(response.data)) {
        return failure(createServiceError('validation', 'El servicio devolvió datos inválidos.'));
      }

      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { getSummary };
}
