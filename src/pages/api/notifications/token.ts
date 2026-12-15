import type { APIRoute } from 'astro';
import { CENTRIFUGO_TOKEN_SECRET } from 'astro:env/server';
import { issueNotificationToken } from '@/features/comments/server/notification-token';
import {
  errorResponse,
  jsonResponse,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  const result = await issueNotificationToken({
    userId,
    secret: CENTRIFUGO_TOKEN_SECRET ?? '',
    now: Math.floor(Date.now() / 1_000),
  });

  if (!result.ok) {
    return errorResponse('unavailable', result.error.message, 503);
  }

  return jsonResponse(result.data);
};
