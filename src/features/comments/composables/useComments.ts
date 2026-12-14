/**
 * Estado de la sección de comentarios: paginación, orden, publicación,
 * respuestas, borrado y reacciones. La página SSR entrega la primera página
 * para pintar contenido real sin esperar hidratación.
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { ROUTES } from '@/config/index.config';
import {
  useCommentsService,
  type CommentsService,
} from '@/composables/services/comments/useCommentsService';
import type {
  Comment,
  CommentRankingEntry,
  CommentReactionType,
  CommentSort,
  CommentsPage,
} from '@/types/comments';
import { validateCommentDraft } from '../lib/comment-validation';
import { appendReply, findComment, markCommentDeleted, replaceComment } from '../lib/comment-tree';
import { applyRankingVote } from '../lib/ranking';

export interface UseCommentsOptions {
  slug: string;
  chapterNumbers: readonly string[];
  viewerId: string | null;
  focusCommentId?: string | null;
  initialPage: CommentsPage;
  service?: CommentsService;
}

export interface CommentDraftInput {
  body: string;
  favoriteChapter?: string | null;
  parentId?: string | null;
}

export type CommentMutationResult =
  { ok: true; comment?: Comment } | { ok: false; message: string };

export interface UseCommentsResult {
  comments: Ref<Comment[]>;
  total: Ref<number>;
  ranking: Ref<CommentRankingEntry[]>;
  sort: Ref<CommentSort>;
  hasMore: Ref<boolean>;
  loading: Ref<boolean>;
  loadingMore: Ref<boolean>;
  submitting: Ref<boolean>;
  error: Ref<string>;
  actionError: Ref<string>;
  pendingIds: Ref<string[]>;
  loginUrl: ComputedRef<string>;
  changeSort: (next: CommentSort) => Promise<void>;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  submitDraft: (input: CommentDraftInput) => Promise<CommentMutationResult>;
  deleteComment: (id: string) => Promise<CommentMutationResult>;
  toggleReaction: (id: string, type: CommentReactionType) => Promise<CommentMutationResult>;
  isPending: (id: string) => boolean;
}

const LOGIN_REQUIRED = 'Iniciá sesión para participar.';

export function useComments(options: UseCommentsOptions): UseCommentsResult {
  const service = options.service ?? useCommentsService();

  const comments = ref<Comment[]>(options.initialPage.comments);
  const total = ref(options.initialPage.total);
  const ranking = ref<CommentRankingEntry[]>(options.initialPage.ranking);
  const sort = ref<CommentSort>('top');
  const page = ref(options.initialPage.page);
  const hasMore = ref(options.initialPage.hasMore);
  const loading = ref(false);
  const loadingMore = ref(false);
  const submitting = ref(false);
  const error = ref('');
  const actionError = ref('');
  const pendingIds = ref<string[]>([]);

  let requestSeq = 0;

  const loginUrl = computed(() => {
    const suffix = options.focusCommentId
      ? `?comment=${encodeURIComponent(options.focusCommentId)}`
      : '';
    return ROUTES.withRedirect(ROUTES.login, `${ROUTES.title(options.slug)}${suffix}`);
  });

  async function fetchPage(nextPage: number, nextSort: CommentSort, append: boolean) {
    const seq = ++requestSeq;
    const result = await service.listComments({
      slug: options.slug,
      sort: nextSort,
      page: nextPage,
      commentId: options.focusCommentId,
    });
    if (seq !== requestSeq) return;

    if (!result.ok) {
      error.value = result.error.message;
      return;
    }

    error.value = '';
    const data = result.data;
    if (append) {
      const existing = new Set(comments.value.map((entry) => entry.id));
      comments.value = [
        ...comments.value,
        ...data.comments.filter((entry) => !existing.has(entry.id)),
      ];
    } else {
      comments.value = data.comments;
    }
    total.value = data.total;
    ranking.value = data.ranking;
    page.value = data.page;
    hasMore.value = data.hasMore;
  }

  async function refresh(): Promise<void> {
    loading.value = true;
    await fetchPage(1, sort.value, false);
    loading.value = false;
  }

  async function changeSort(next: CommentSort): Promise<void> {
    if (next === sort.value) return;
    sort.value = next;
    await refresh();
  }

  async function loadMore(): Promise<void> {
    if (!hasMore.value || loadingMore.value) return;
    loadingMore.value = true;
    await fetchPage(page.value + 1, sort.value, true);
    loadingMore.value = false;
  }

  function isPending(id: string): boolean {
    return pendingIds.value.includes(id);
  }

  async function submitDraft(input: CommentDraftInput): Promise<CommentMutationResult> {
    if (!options.viewerId) return { ok: false, message: LOGIN_REQUIRED };

    const isReply = Boolean(input.parentId);
    const validation = validateCommentDraft(
      { body: input.body, favoriteChapter: isReply ? null : input.favoriteChapter },
      { chapterNumbers: options.chapterNumbers }
    );
    if (!validation.ok) return { ok: false, message: validation.message };

    submitting.value = true;
    actionError.value = '';
    const result = await service.createComment({
      slug: options.slug,
      body: validation.value.body,
      favoriteChapter: validation.value.favoriteChapter,
      parentId: input.parentId ?? null,
    });
    submitting.value = false;

    if (!result.ok) {
      actionError.value = result.error.message;
      return { ok: false, message: result.error.message };
    }

    const created = result.data;
    total.value += 1;

    if (isReply && input.parentId) {
      comments.value = appendReply(comments.value, input.parentId, created);
    } else {
      comments.value = [created, ...comments.value];
      if (created.favoriteChapter) {
        ranking.value = applyRankingVote(ranking.value, created.favoriteChapter, 1);
      }
    }

    return { ok: true, comment: created };
  }

  async function deleteComment(id: string): Promise<CommentMutationResult> {
    if (!options.viewerId) return { ok: false, message: LOGIN_REQUIRED };
    const target = findComment(comments.value, id);
    if (!target) return { ok: false, message: 'Ese comentario ya no existe.' };

    actionError.value = '';
    const result = await service.deleteComment(id);
    if (!result.ok) {
      actionError.value = result.error.message;
      return { ok: false, message: result.error.message };
    }

    comments.value = markCommentDeleted(comments.value, id);
    total.value = Math.max(0, total.value - 1);
    if (target.parentId === null && target.favoriteChapter) {
      ranking.value = applyRankingVote(ranking.value, target.favoriteChapter, -1);
    }
    return { ok: true };
  }

  async function toggleReaction(
    id: string,
    type: CommentReactionType
  ): Promise<CommentMutationResult> {
    if (!options.viewerId) return { ok: false, message: LOGIN_REQUIRED };
    const target = findComment(comments.value, id);
    if (!target || target.deleted) return { ok: false, message: 'Ese comentario ya no existe.' };
    if (isPending(id)) return { ok: false, message: 'Esperá a que termine la reacción anterior.' };

    const next = target.myReaction === type ? null : type;
    pendingIds.value = [...pendingIds.value, id];
    actionError.value = '';

    const result = await service.setReaction(id, next);
    pendingIds.value = pendingIds.value.filter((entry) => entry !== id);

    if (!result.ok) {
      actionError.value = result.error.message;
      return { ok: false, message: result.error.message };
    }

    const current = findComment(comments.value, id);
    if (current) {
      comments.value = replaceComment(comments.value, {
        ...current,
        reactions: result.data.reactions,
        myReaction: result.data.myReaction,
      });
    }

    return { ok: true };
  }

  return {
    comments,
    total,
    ranking,
    sort,
    hasMore,
    loading,
    loadingMore,
    submitting,
    error,
    actionError,
    pendingIds,
    loginUrl,
    changeSort,
    loadMore,
    refresh,
    submitDraft,
    deleteComment,
    toggleReaction,
    isPending,
  };
}
