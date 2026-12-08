/**
 * Servicio del token de conexión al chat.
 *
 * Factoría funcional sin estado de Vue, igual que el resto de `services/`: la
 * sesión la resuelve el endpoint a partir de la cookie de Clerk, así que acá no
 * hay token que capturar ni identidad que cachear.
 */
import { api, type ApiClient } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';

/** Endpoint relativo al `baseURL` del cliente Axios (por defecto `/api`). */
const TOKEN_ENDPOINT = '/chat/token';

export interface ChatToken {
  token: string;
  /** Segundos Unix; el SDK lo usa para saber cuándo refrescar. */
  expiresAt: number;
}

export interface ChatTokenRequestOptions {
  signal?: AbortSignal;
}

export interface ChatTokenServiceOptions {
  client?: Pick<ApiClient, 'get'>;
}

export interface ChatTokenService {
  getToken: (request?: ChatTokenRequestOptions) => Promise<ServiceResult<ChatToken>>;
}

function isChatToken(value: unknown): value is ChatToken {
  if (typeof value !== 'object' || value === null) return false;

  const candidate = value as Partial<ChatToken>;
  return typeof candidate.token === 'string' && candidate.token.length > 0;
}

export function useChatTokenService(options: ChatTokenServiceOptions = {}): ChatTokenService {
  const client = options.client ?? api;

  async function getToken(
    request: ChatTokenRequestOptions = {}
  ): Promise<ServiceResult<ChatToken>> {
    try {
      const response = await client.get<unknown>(TOKEN_ENDPOINT, {
        signal: request.signal,
        headers: {},
      });

      if (!isChatToken(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió un token.'));
      }

      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { getToken };
}
