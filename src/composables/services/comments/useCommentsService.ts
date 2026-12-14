/**
 * Servicio HTTP de comentarios. Factoría funcional sin estado de Vue: el
 * endpoint resuelve la sesión con la cookie de Clerk, así que no captura token.
 */
import type { AxiosRequestConfig } from 'axios';
import { api } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type {
  Comment,
  CommentCreateInput,
  CommentReactionType,
  CommentSort,
  CommentsPage,
} from '@/types/comments';
import { isCommentsPage, isCreatedCommentResponse, isReactionResponse } from './comments.mapper';

export interface CommentsHttpClient {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T = unknown>(url: string, data?: unknown) => Promise<{ data: T }>;
  put: <T = unknown>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T = unknown>(url: string) => Promise<{ data: T }>;
}

export interface ListCommentsRequest {
  slug: string;
  sort: CommentSort;
  page: number;
  commentId?: string | null;
  signal?: AbortSignal;
}

export interface ReactionResult {
  commentId: string;
  reactions: { type: CommentReactionType; count: number }[];
  myReaction: CommentReactionType | null;
}

export interface CommentsService {
  listComments: (request: ListCommentsRequest) => Promise<ServiceResult<CommentsPage>>;
  createComment: (input: CommentCreateInput) => Promise<ServiceResult<Comment>>;
  deleteComment: (id: string) => Promise<ServiceResult<{ id: string }>>;
  setReaction: (
    id: string,
    type: CommentReactionType | null
  ) => Promise<ServiceResult<ReactionResult>>;
}

export function useCommentsService(options: { client?: CommentsHttpClient } = {}): CommentsService {
  const client = options.client ?? (api as unknown as CommentsHttpClient);

  async function listComments(request: ListCommentsRequest): Promise<ServiceResult<CommentsPage>> {
    try {
      const response = await client.get<unknown>('/comments', {
        params: {
          slug: request.slug,
          sort: request.sort,
          page: request.page,
          ...(request.commentId ? { comment: request.commentId } : {}),
        },
        signal: request.signal,
      });
      if (!isCommentsPage(response.data)) {
        return failure(
          createServiceError('validation', 'El servidor devolvió comentarios inválidos.')
        );
      }
      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function createComment(input: CommentCreateInput): Promise<ServiceResult<Comment>> {
    try {
      const response = await client.post<unknown>('/comments', input);
      if (!isCreatedCommentResponse(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió el comentario.'));
      }
      return success(response.data.comment);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function deleteComment(id: string): Promise<ServiceResult<{ id: string }>> {
    try {
      await client.delete<unknown>(`/comments/${encodeURIComponent(id)}`);
      return success({ id });
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function setReaction(
    id: string,
    type: CommentReactionType | null
  ): Promise<ServiceResult<ReactionResult>> {
    try {
      const response = await client.put<unknown>(`/comments/${encodeURIComponent(id)}/reaction`, {
        type,
      });
      if (!isReactionResponse(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió la reacción.'));
      }
      return success(response.data.reaction);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { listComments, createComment, deleteComment, setReaction };
}
