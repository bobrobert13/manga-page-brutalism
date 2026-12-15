import type {
  Comment,
  CommentNotification,
  CommentRankingEntry,
  CommentReactionSummary,
  CommentsPage,
  NotificationsPayload,
  NotificationSubscriptionToken,
} from '@/types/comments';
import { isRecord } from '@/composables/services/shared/type-guards';

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isReactionSummary(value: unknown): value is CommentReactionSummary {
  return (
    isRecord(value) &&
    (value.type === 'like' || value.type === 'heart') &&
    typeof value.count === 'number'
  );
}

function isRankingEntry(value: unknown): value is CommentRankingEntry {
  return (
    isRecord(value) &&
    typeof value.chapter === 'string' &&
    typeof value.count === 'number' &&
    typeof value.percentage === 'number'
  );
}

export function isComment(value: unknown): value is Comment {
  if (!isRecord(value)) return false;
  const authorOk =
    value.author === null ||
    (isRecord(value.author) &&
      typeof value.author.id === 'string' &&
      typeof value.author.name === 'string' &&
      isNullableString(value.author.avatarUrl));

  return (
    typeof value.id === 'string' &&
    typeof value.mangaSlug === 'string' &&
    isNullableString(value.parentId) &&
    authorOk &&
    typeof value.body === 'string' &&
    typeof value.deleted === 'boolean' &&
    isNullableString(value.favoriteChapter) &&
    typeof value.createdAt === 'string' &&
    Array.isArray(value.reactions) &&
    value.reactions.every(isReactionSummary) &&
    (value.myReaction === null || value.myReaction === 'like' || value.myReaction === 'heart') &&
    Array.isArray(value.replies) &&
    value.replies.every(isComment)
  );
}

export function isCommentsPage(value: unknown): value is CommentsPage {
  return (
    isRecord(value) &&
    Array.isArray(value.comments) &&
    value.comments.every(isComment) &&
    typeof value.total === 'number' &&
    typeof value.page === 'number' &&
    typeof value.pageSize === 'number' &&
    typeof value.hasMore === 'boolean' &&
    Array.isArray(value.ranking) &&
    value.ranking.every(isRankingEntry) &&
    isNullableString(value.focusedRootId)
  );
}

export function isCreatedCommentResponse(value: unknown): value is { comment: Comment } {
  return isRecord(value) && isComment(value.comment);
}

export function isReactionResponse(value: unknown): value is {
  reaction: {
    commentId: string;
    reactions: CommentReactionSummary[];
    myReaction: 'like' | 'heart' | null;
  };
} {
  if (!isRecord(value) || !isRecord(value.reaction)) return false;
  const reaction = value.reaction;
  return (
    typeof reaction.commentId === 'string' &&
    Array.isArray(reaction.reactions) &&
    reaction.reactions.every(isReactionSummary) &&
    (reaction.myReaction === null ||
      reaction.myReaction === 'like' ||
      reaction.myReaction === 'heart')
  );
}

function isNotification(value: unknown): value is CommentNotification {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.type === 'reply' || value.type === 'reaction') &&
    typeof value.actorName === 'string' &&
    isNullableString(value.actorAvatarUrl) &&
    typeof value.mangaSlug === 'string' &&
    typeof value.commentId === 'string' &&
    (value.reaction === null || value.reaction === 'like' || value.reaction === 'heart') &&
    typeof value.excerpt === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.read === 'boolean'
  );
}

export function isNotificationsPayload(value: unknown): value is NotificationsPayload {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isNotification) &&
    typeof value.unreadCount === 'number'
  );
}

export function isNotificationToken(value: unknown): value is NotificationSubscriptionToken {
  return (
    isRecord(value) &&
    typeof value.token === 'string' &&
    value.token.length > 0 &&
    typeof value.channel === 'string' &&
    typeof value.expiresAt === 'number'
  );
}

export function isMarkReadResult(
  value: unknown
): value is { updated: number; unreadCount: number } {
  return (
    isRecord(value) && typeof value.updated === 'number' && typeof value.unreadCount === 'number'
  );
}
