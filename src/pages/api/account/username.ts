import type { APIRoute } from 'astro';
import { useAccountService } from '@/composables/services/account/useAccountService';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

/**
 * `PATCH /api/account/username` — guarda el username de Clerk del lector para
 * que pueda crear fragmentos y publicar su perfil sin salir de la app.
 */
export const prerender = false;

export const PATCH: APIRoute = async ({ request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const payload = await readJsonBody(request);
  if (!payload || typeof payload.username !== 'string') {
    return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);
  }

  // `useAccountService` solo necesita `locals` para construir `clerkClient`.
  const account = useAccountService({ locals } as Parameters<typeof useAccountService>[0]);
  const result = await account.setUsername(userId, payload.username);
  if (!result.ok) {
    return errorResponse(result.error.code, result.error.message, result.error.status ?? 503);
  }

  return jsonResponse({ profile: result.data }, 200);
};
