import type { APIRoute } from 'astro';
import { CENTRIFUGO_TOKEN_SECRET } from 'astro:env/server';
import { useAccountService } from '@/composables/services/account/useAccountService';
import type { AccountProfile } from '@/composables/services/account/account.types';
import { issueConnectionToken } from '@/features/chat/server/issue-chat-token';

/**
 * `GET /api/chat/token` — token de conexión para Centrifugo.
 *
 * Adaptador fino: resuelve la sesión de Clerk, pide el perfil y delega la firma
 * en `issueConnectionToken` (probado en Node). El secreto HMAC nunca sale de
 * este proceso; el cliente solo recibe el JWT ya firmado.
 */
export const prerender = false;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      // Un token de sesión no puede quedar en ninguna caché compartida.
      'Cache-Control': 'private, no-store',
    },
  });
}

/** Perfil mínimo cuando Clerk no responde: el chat sigue, sin nombre. */
function fallbackProfile(userId: string): AccountProfile {
  return {
    id: userId,
    username: null,
    firstName: null,
    lastName: null,
    primaryEmail: null,
    imageUrl: '',
    createdAt: 0,
  };
}

export const GET: APIRoute = async ({ locals }) => {
  const auth = typeof locals.auth === 'function' ? locals.auth() : null;
  const userId = auth?.userId ?? null;

  if (!userId) {
    return json({ error: 'unauthorized' }, 401);
  }

  // `useAccountService` solo necesita `locals` para construir `clerkClient`.
  const account = useAccountService({ locals } as Parameters<typeof useAccountService>[0]);
  const profileResult = await account.getProfile(userId);
  const profile = profileResult.ok ? profileResult.data : fallbackProfile(userId);

  const result = await issueConnectionToken({
    profile,
    secret: CENTRIFUGO_TOKEN_SECRET ?? '',
    now: Math.floor(Date.now() / 1_000),
  });

  if (!result.ok) {
    return json({ error: result.error.message }, 503);
  }

  return json({ token: result.data.token, expiresAt: result.data.expiresAt }, 200);
};
