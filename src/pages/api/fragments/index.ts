import type { APIRoute } from 'astro';
import { useAccountService } from '@/composables/services/account/useAccountService';
import { useConfiguredCatalogService } from '@/composables/services/catalog';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';
import { validateFragmentDraft } from '@/features/fragments/lib/fragment-validation';
import { authorFromProfile } from '@/features/fragments/server/author';
import { getFragmentsRuntime } from '@/features/fragments/server/fragments-runtime';

export const prerender = false;

export const GET: APIRoute = ({ locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const fragments = getFragmentsRuntime().repository.listByAuthor(userId);
  return jsonResponse({ fragments });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const payload = await readJsonBody(request);
  if (!payload) return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);

  const slug = typeof payload.mangaSlug === 'string' ? payload.mangaSlug.trim() : '';
  if (!slug) return errorResponse('bad_request', 'Falta indicar el manga.', 400);
  const chapterNumber = payload.chapterNumber;
  if (!Number.isInteger(chapterNumber) || (chapterNumber as number) < 1) {
    return errorResponse('bad_request', 'Falta indicar el capítulo.', 400);
  }

  const catalog = useConfiguredCatalogService();
  const [mangaResult, chaptersResult] = await Promise.all([
    catalog.getBySlug(slug),
    catalog.getChapters(slug),
  ]);
  if (!mangaResult.ok) {
    return errorResponse(
      'manga_not_found',
      'No encontramos ese manga.',
      mangaResult.error.status === 404 ? 404 : 503
    );
  }
  if (!chaptersResult.ok) {
    return errorResponse(
      'chapter_not_found',
      'No encontramos ese capítulo.',
      chaptersResult.error.status === 404 ? 404 : 503
    );
  }

  const chapterNumbers = chaptersResult.data.map((chapter) => chapter.number);
  if (!chapterNumbers.some((number) => Number(number) === chapterNumber)) {
    return errorResponse('chapter_not_found', 'No encontramos ese capítulo.', 404);
  }

  const pageCountResult = await catalog.getChapterPageCount(slug, chapterNumber as number);
  if (!pageCountResult.ok) {
    return errorResponse(
      'chapter_not_found',
      'No encontramos ese capítulo.',
      pageCountResult.error.status === 404 ? 404 : 503
    );
  }

  const validation = validateFragmentDraft(payload, {
    pageCount: pageCountResult.data,
    chapterNumbers,
  });
  if (!validation.ok) return errorResponse('invalid_fragment', validation.message, 400);
  const draft = validation.value;

  // `useAccountService` solo necesita `locals` para construir `clerkClient`.
  const account = useAccountService({ locals } as Parameters<typeof useAccountService>[0]);
  const profileResult = await account.getProfile(userId);
  if (!profileResult.ok) {
    return errorResponse(
      'profile_unavailable',
      'No pudimos cargar tu perfil para guardar el fragmento.',
      503
    );
  }
  const actor = authorFromProfile(profileResult.data);
  if (!actor) {
    return errorResponse(
      'username_required',
      'Configurá un nombre de usuario en tu cuenta para guardar fragmentos y tener perfil público.',
      400
    );
  }

  const chapter = chaptersResult.data.find((item) => Number(item.number) === draft.chapterNumber);
  const chapterTitle = chapter?.title.trim() || `Capítulo ${draft.chapterNumber}`;
  const created = getFragmentsRuntime().repository.createFragment({
    actor,
    source: {
      mangaSlug: mangaResult.data.slug,
      mangaTitle: mangaResult.data.title,
      chapterNumber: draft.chapterNumber,
      chapterTitle,
      coverColor: mangaResult.data.coverColor,
      coverPattern: mangaResult.data.coverPattern,
      acronym: mangaResult.data.acronym,
      pageCount: pageCountResult.data,
    },
    layout: draft.layout,
    thought: draft.thought ?? null,
    visibility: draft.visibility ?? 'public',
    crops: draft.crops,
    now: Date.now(),
  });

  return jsonResponse({ fragment: created }, 201);
};
