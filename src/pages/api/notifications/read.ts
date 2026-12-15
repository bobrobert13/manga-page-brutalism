import type { APIRoute } from 'astro';
import { getCommentsRuntime } from '@/features/comments/server/comments-runtime';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const payload = await readJsonBody(request);
  if (!payload) return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);

  const all = payload.all === true;
  const id =
    typeof payload.id === 'string' && payload.id.trim().length > 0 ? payload.id.trim() : null;
  if (!all && !id) {
    return errorResponse('bad_request', 'Indicá qué notificación querés marcar como leída.', 400);
  }

  const result = getCommentsRuntime().repository.markNotificationsRead({
    userId,
    id,
    all,
    now: Date.now(),
  });

  if (!result.ok) {
    return errorResponse(result.code, 'No pudimos actualizar las notificaciones.', 400);
  }

  return jsonResponse(result.data);
};
