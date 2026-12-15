import type { APIRoute } from 'astro';
import { getCommentsRuntime } from '@/features/comments/server/comments-runtime';
import {
  errorResponse,
  jsonResponse,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

export const prerender = false;

export const DELETE: APIRoute = ({ params, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const id = params.id?.trim();
  if (!id) return errorResponse('bad_request', 'Falta indicar el comentario.', 400);

  const result = getCommentsRuntime().repository.deleteComment({
    id,
    actorId: userId,
    now: Date.now(),
  });

  if (!result.ok) {
    if (result.code === 'not_found') {
      return errorResponse('not_found', 'Ese comentario ya no existe.', 404);
    }
    if (result.code === 'forbidden') {
      return errorResponse('forbidden', 'Solo podés borrar tus propios comentarios.', 403);
    }
    return errorResponse(result.code, 'No pudimos borrar el comentario.', 400);
  }

  return jsonResponse({ ok: true, id: result.data.id });
};
