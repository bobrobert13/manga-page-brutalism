import type { COMMENT_REACTIONS, COMMENT_SORTS } from '@/config/index.config';

export type CommentReactionType = (typeof COMMENT_REACTIONS)[number];
export type CommentSort = (typeof COMMENT_SORTS)[number];
export type CommentNotificationType = 'reply' | 'reaction';

export interface CommentAuthor {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export interface CommentReactionSummary {
  type: CommentReactionType;
  count: number;
}

export interface Comment {
  id: string;
  mangaSlug: string;
  parentId: string | null;
  /** `null` when the comment was deleted and only the placeholder remains. */
  author: CommentAuthor | null;
  body: string;
  deleted: boolean;
  favoriteChapter: string | null;
  createdAt: string;
  reactions: CommentReactionSummary[];
  myReaction: CommentReactionType | null;
  replies: Comment[];
}

export interface CommentRankingEntry {
  chapter: string;
  count: number;
  percentage: number;
}

export interface CommentsPage {
  comments: Comment[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  ranking: CommentRankingEntry[];
  /** Root that contains the requested comment, when `?comment=` was focused. */
  focusedRootId: string | null;
}

export interface CommentCreateInput {
  slug: string;
  body: string;
  parentId?: string | null;
  favoriteChapter?: string | null;
}

export interface CommentReactionInput {
  type: CommentReactionType | null;
}

export interface CommentMeta {
  id: string;
  mangaSlug: string;
  authorName: string;
  body: string;
  deleted: boolean;
  favoriteChapter: string | null;
  createdAt: string;
}

export interface CommentNotification {
  id: string;
  type: CommentNotificationType;
  actorName: string;
  actorAvatarUrl: string | null;
  mangaSlug: string;
  commentId: string;
  reaction: CommentReactionType | null;
  excerpt: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationsPayload {
  items: CommentNotification[];
  unreadCount: number;
}

export interface NotificationSubscriptionToken {
  token: string;
  channel: string;
  expiresAt: number;
}

export interface CommentsApiError {
  error: string;
  message: string;
}
