import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { ServiceRequestOptions } from '@/composables/services/shared/service-request';
import type { LibrarySummary } from '@/types/library';

/**
 * Biblioteca personal de la persona autenticada.
 *
 * El usuario no viaja como parámetro: lo resuelve el endpoint a partir de la
 * sesión. Así el mismo contrato sirve para el fixture y para la API sin exponer
 * identidad en la URL.
 */
export interface LibraryService {
  getSummary(options?: ServiceRequestOptions): Promise<ServiceResult<LibrarySummary>>;
}
