import type { APIRoute } from 'astro';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';
import {
  isFragmentVisibility,
  normalizeThought,
} from '@/features/fragments/lib/fragment-validation';
import { getFragmentsRuntime } from '@/features/fragments/server/fragments-runtime';
import type { FragmentUpdate } from '@/types/fragments';

export const prerender = false;

function fragmentNotFound(): Response {
  return errorResponse('not_found', 'No encontramos ese fragmento.', 404);
}

export const PATCH: APIRoute = async ({ params, request, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const id = params.id?.trim();
  if (!id) return errorResponse('bad_request', 'Falta indicar el fragmento.', 400);

  const payload = await readJsonBody(request);
  if (!payload) return errorResponse('bad_request', 'El cuerpo de la petición no es válido.', 400);

  const hasThought = Object.prototype.hasOwnProperty.call(payload, 'thought');
  const hasVisibility = Object.prototype.hasOwnProperty.call(payload, 'visibility');
  if (!hasThought && !hasVisibility) {
    return errorResponse('bad_request', 'No hay cambios para guardar.', 400);
  }

  const patch: FragmentUpdate = {};
  if (hasThought) {
    const thought = normalizeThought(payload.thought);
    if (!thought.ok) return errorResponse('invalid_fragment', thought.message, 400);
    patch.thought = thought.value;
  }
  if (hasVisibility) {
    if (!isFragmentVisibility(payload.visibility)) {
      return errorResponse('invalid_fragment', 'La visibilidad del fragmento no es válida.', 400);
    }
    patch.visibility = payload.visibility;
  }

  const updated = getFragmentsRuntime().repository.updateFragment({
    id,
    authorId: userId,
    ...patch,
    now: Date.now(),
  });
  if (!updated) return fragmentNotFound();

  return jsonResponse({ fragment: updated });
};

export const DELETE: APIRoute = ({ params, locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const id = params.id?.trim();
  if (!id) return errorResponse('bad_request', 'Falta indicar el fragmento.', 400);

  const deleted = getFragmentsRuntime().repository.deleteFragment({ id, authorId: userId });
  if (!deleted) return fragmentNotFound();

  return jsonResponse({ ok: true, id });
};
