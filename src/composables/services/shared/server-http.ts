import type { APIContext } from 'astro';

const PRIVATE_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
} as const;

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: PRIVATE_HEADERS });
}

export function errorResponse(code: string, message: string, status: number): Response {
  return jsonResponse({ error: code, message }, status);
}

/** Lee un cuerpo JSON sin lanzar: cualquier forma inválida es `null`. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await request.json();
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Usuario Clerk de la petición, o `null` si es anónima. */
export function sessionUserId(locals: APIContext['locals']): string | null {
  const auth = typeof locals.auth === 'function' ? locals.auth() : null;
  return auth?.userId ?? null;
}

export function unauthorizedResponse(): Response {
  return errorResponse('unauthorized', 'Tenés que iniciar sesión para continuar.', 401);
}
