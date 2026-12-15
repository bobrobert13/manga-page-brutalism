import type { APIRoute } from 'astro';
import { useAccountService } from '@/composables/services/account/useAccountService';
import { isReactionType } from '@/features/comments/lib/comment-validation';
import { actorFromProfile, fallbackProfile } from '@/features/comments/server/actor';
import { getCommentsRuntime } from '@/features/comments/server/comments-runtime';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

export const prerender = false;

export const PUT: APIRoute = async ({ params, request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const commentId = params.id?.trim();
  if (!commentId) return errorResponse('bad_request', 'Falta indicar el comentario.', 400);

  const payload = await readJsonBody(request);
  if (!payload) return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);

  const rawType = payload.type;
  const type = rawType === null || rawType === undefined ? null : rawType;
  if (type !== null && !isReactionType(type)) {
    return errorResponse('bad_request', 'Esa reacción no existe.', 400);
  }

  // `useAccountService` solo necesita `locals` para construir `clerkClient`.
  const account = useAccountService({ locals } as Parameters<typeof useAccountService>[0]);
  const profileResult = await account.getProfile(userId);
  const actor = actorFromProfile(profileResult.ok ? profileResult.data : fallbackProfile(userId));

  const runtime = getCommentsRuntime();
  const result = runtime.repository.setReaction({
    commentId,
    actor,
    type,
    now: Date.now(),
  });

  if (!result.ok) {
    if (result.code === 'not_found') {
      return errorResponse('not_found', 'Ese comentario ya no existe.', 404);
    }
    if (result.code === 'comment_deleted') {
      return errorResponse(
        'comment_deleted',
        'No se puede reaccionar a un comentario eliminado.',
        409
      );
    }
    return errorResponse(result.code, 'No pudimos guardar la reacción.', 400);
  }

  if (result.data.notification) {
    await runtime.publisher.publish(result.data.notification);
  }

  return jsonResponse({ reaction: result.data.reaction });
};
