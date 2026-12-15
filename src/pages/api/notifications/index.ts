import type { APIRoute } from 'astro';
import { getCommentsRuntime } from '@/features/comments/server/comments-runtime';
import {
  jsonResponse,
  sessionUserId,
  unauthorizedResponse,
} from '@/composables/services/shared/server-http';

export const prerender = false;

export const GET: APIRoute = ({ locals }) => {
  const userId = sessionUserId(locals);
  if (!userId) return unauthorizedResponse();

  return jsonResponse(getCommentsRuntime().repository.listNotifications(userId));
};
