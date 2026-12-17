/**
 * Cliente HTTP del perfil propio. Llama al endpoint interno que resuelve la
 * sesión con la cookie de Clerk; no importa Clerk ni guarda tokens.
 */
import type { AxiosRequestConfig } from 'axios';
import { api } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import { isAccountProfileResponse } from './account.mapper';
import type { AccountProfile } from './account.types';

export interface AccountHttpClient {
  patch: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ) => Promise<{ data: T }>;
}

export interface AccountHttpService {
  setUsername: (
    username: string,
    options?: { signal?: AbortSignal }
  ) => Promise<ServiceResult<AccountProfile>>;
}

export function useAccountHttpService(
  options: { client?: AccountHttpClient } = {}
): AccountHttpService {
  const client = options.client ?? (api as unknown as AccountHttpClient);

  async function setUsername(
    username: string,
    request: { signal?: AbortSignal } = {}
  ): Promise<ServiceResult<AccountProfile>> {
    try {
      const response = await client.patch<unknown>(
        '/account/username',
        { username },
        { signal: request.signal }
      );
      if (!isAccountProfileResponse(response.data)) {
        return failure(
          createServiceError('validation', 'El servidor no confirmó tu nombre de usuario.')
        );
      }
      return success(response.data.profile);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { setUsername };
}
