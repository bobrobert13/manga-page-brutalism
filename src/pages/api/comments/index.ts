import type { APIRoute } from 'astro';
import { ROUTES, notificationChannel } from '@/config/index.config';
import { useAccountService } from '@/composables/services/account/useAccountService';
import { useConfiguredCatalogService } from '@/composables/services/catalog';
import {
  parseCommentSort,
  parsePage,
  validateCommentDraft,
} from '@/features/comments/lib/comment-validation';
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

const REPO_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  rate_limited: {
    status: 429,
    code: 'rate_limited',
    message: 'Demasiados comentarios seguidos. Esperá un minuto y probá de nuevo.',
  },
  parent_not_found: {
    status: 404,
    code: 'parent_not_found',
    message: 'El comentario al que querés responder ya no existe.',
  },
  parent_deleted: {
    status: 409,
    code: 'parent_deleted',
    message: 'No se puede responder a un comentario eliminado.',
  },
  parent_not_root: {
    status: 400,
    code: 'parent_not_root',
    message: 'Solo se puede responder a comentarios principales.',
  },
};

export const GET: APIRoute = ({ url, locals }) => {
  const slug = url.searchParams.get('slug')?.trim() ?? '';
  if (!slug) return errorResponse('bad_request', 'Falta indicar el manga.', 400);

  const runtime = getCommentsRuntime();
  const data = runtime.repository.listComments({
    slug,
    sort: parseCommentSort(url.searchParams.get('sort')),
    page: parsePage(url.searchParams.get('page')),
    viewerId: sessionUserId(locals),
    focusCommentId: url.searchParams.get('comment'),
  });

  return jsonResponse(data);
};

export const POST: APIRoute = async ({ request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const payload = await readJsonBody(request);
  if (!payload) return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);

  const slug = typeof payload.slug === 'string' ? payload.slug.trim() : '';
  if (!slug) return errorResponse('bad_request', 'Falta indicar el manga.', 400);

  if (typeof payload.body !== 'string') {
    return errorResponse('bad_request', 'Escribí un comentario antes de enviarlo.', 400);
  }

  const parentId =
    typeof payload.parentId === 'string' && payload.parentId.trim().length > 0
      ? payload.parentId.trim()
      : null;
  const favoriteChapter =
    typeof payload.favoriteChapter === 'string' && payload.favoriteChapter.trim().length > 0
      ? payload.favoriteChapter.trim()
      : null;

  const catalog = useConfiguredCatalogService();
  const mangaResult = await catalog.getBySlug(slug);
  if (!mangaResult.ok) {
    return errorResponse(
      'manga_not_found',
      'No encontramos ese manga.',
      mangaResult.error.status === 404 ? 404 : 503
    );
  }

  const chaptersResult = await catalog.getChapters(slug);
  const chapterNumbers = chaptersResult.ok
    ? chaptersResult.data.map((chapter) => chapter.number)
    : undefined;

  const validation = validateCommentDraft(
    { body: payload.body, favoriteChapter },
    { chapterNumbers }
  );
  if (!validation.ok) return errorResponse('invalid_comment', validation.message, 400);

  // `useAccountService` solo necesita `locals` para construir `clerkClient`.
  const account = useAccountService({ locals } as Parameters<typeof useAccountService>[0]);
  const profileResult = await account.getProfile(userId);
  const actor = actorFromProfile(profileResult.ok ? profileResult.data : fallbackProfile(userId));

  const runtime = getCommentsRuntime();
  const created = runtime.repository.createComment({
    slug,
    actor,
    body: validation.value.body,
    favoriteChapter: validation.value.favoriteChapter,
    parentId,
    now: Date.now(),
  });

  if (!created.ok) {
    const mapped = REPO_ERRORS[created.code] ?? {
      status: 400,
      code: created.code,
      message: 'No pudimos publicar el comentario.',
    };
    return errorResponse(mapped.code, mapped.message, mapped.status);
  }

  if (created.data.notification) {
    await runtime.publisher.publish(created.data.notification);
  }

  return jsonResponse(
    {
      comment: created.data.comment,
      notificationChannel: created.data.notification
        ? notificationChannel(created.data.notification.userId)
        : null,
      sharePath: ROUTES.title(slug),
    },
    201
  );
};
