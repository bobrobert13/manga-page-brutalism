/**
 * Repositorio de comentarios, reacciones y notificaciones sobre SQLite.
 *
 * Recibe la base por inyección (en tests `:memory:`), no conoce HTTP ni Clerk y
 * devuelve tipos de dominio. Los errores esperables viajan como códigos para
 * que la capa API decida el status sin acoplar mensajes.
 */
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { COMMENTS_CONFIG, type COMMENT_REACTIONS } from '@/config/index.config';
import { truncateText } from '@/features/comments/lib/comment-validation';
import type {
  Comment,
  CommentAuthor,
  CommentMeta,
  CommentNotification,
  CommentNotificationType,
  CommentRankingEntry,
  CommentReactionSummary,
  CommentReactionType,
  CommentSort,
  CommentsPage,
  NotificationsPayload,
} from '@/types/comments';

type ReactionType = (typeof COMMENT_REACTIONS)[number];

export interface CommentActor {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export type CommentsRepoErrorCode =
  | 'not_found'
  | 'forbidden'
  | 'parent_not_found'
  | 'parent_deleted'
  | 'parent_not_root'
  | 'comment_deleted'
  | 'rate_limited';

export type CommentsRepoResult<T> =
  { ok: true; data: T } | { ok: false; code: CommentsRepoErrorCode };

export interface NotificationDelivery {
  userId: string;
  commentId: string;
  type: CommentNotificationType;
}

export interface ListCommentsParams {
  slug: string;
  sort: CommentSort;
  page: number;
  viewerId: string | null;
  focusCommentId?: string | null;
}

export interface CreateCommentParams {
  slug: string;
  actor: CommentActor;
  body: string;
  favoriteChapter: string | null;
  parentId: string | null;
  now: number;
}

export interface SetReactionParams {
  commentId: string;
  actor: CommentActor;
  type: ReactionType | null;
  now: number;
}

export interface ReactionResult {
  commentId: string;
  reactions: CommentReactionSummary[];
  myReaction: CommentReactionType | null;
}

interface CommentRow {
  id: string;
  manga_slug: string;
  parent_id: string | null;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  body: string;
  favorite_chapter: string | null;
  created_at: number;
  deleted_at: number | null;
  reaction_count?: number;
}

interface ReactionRow {
  comment_id: string;
  type: ReactionType;
  count: number;
}

interface NotificationRow {
  id: string;
  user_id: string;
  actor_id: string;
  actor_name: string;
  actor_avatar: string | null;
  type: CommentNotificationType;
  manga_slug: string;
  comment_id: string;
  reaction: CommentReactionType | null;
  excerpt: string;
  created_at: number;
  read_at: number | null;
}

function iso(timestamp: number): string {
  return new Date(timestamp).toISOString();
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

function authorOf(row: CommentRow): CommentAuthor | null {
  if (row.deleted_at !== null) return null;
  return {
    id: row.author_id,
    name: row.author_name,
    avatarUrl: row.author_avatar,
  };
}

function toNotification(row: NotificationRow): CommentNotification {
  return {
    id: row.id,
    type: row.type,
    actorName: row.actor_name,
    actorAvatarUrl: row.actor_avatar,
    mangaSlug: row.manga_slug,
    commentId: row.comment_id,
    reaction: row.reaction,
    excerpt: row.excerpt,
    createdAt: iso(row.created_at),
    read: row.read_at !== null,
  };
}

export interface CommentsRepository {
  listComments: (params: ListCommentsParams) => CommentsPage;
  getMeta: (id: string, slug?: string) => CommentMeta | null;
  countRecentByAuthor: (authorId: string, since: number) => number;
  createComment: (
    params: CreateCommentParams
  ) => CommentsRepoResult<{ comment: Comment; notification: NotificationDelivery | null }>;
  deleteComment: (params: {
    id: string;
    actorId: string;
    now: number;
  }) => CommentsRepoResult<{ id: string }>;
  setReaction: (params: SetReactionParams) => CommentsRepoResult<{
    reaction: ReactionResult;
    notification: NotificationDelivery | null;
  }>;
  listNotifications: (userId: string) => NotificationsPayload;
  markNotificationsRead: (params: {
    userId: string;
    id?: string | null;
    all?: boolean;
    now: number;
  }) => CommentsRepoResult<{ updated: number; unreadCount: number }>;
}

type ReactionsMap = Map<string, CommentReactionSummary[]>;
type MineReactionsMap = Map<string, CommentReactionType>;

export function createCommentsRepository(db: DatabaseSync): CommentsRepository {
  function findRow(id: string): CommentRow | undefined {
    return db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as CommentRow | undefined;
  }

  function reactionsFor(commentIds: readonly string[]): ReactionsMap {
    const map: ReactionsMap = new Map();
    if (commentIds.length === 0) return map;

    const rows = db
      .prepare(
        `SELECT comment_id, type, COUNT(*) AS count FROM reactions
         WHERE comment_id IN (${placeholders(commentIds.length)})
         GROUP BY comment_id, type`
      )
      .all(...commentIds) as unknown as ReactionRow[];

    for (const row of rows) {
      const list = map.get(row.comment_id) ?? [];
      list.push({ type: row.type, count: Number(row.count) });
      map.set(row.comment_id, list);
    }
    return map;
  }

  function myReactionsFor(
    commentIds: readonly string[],
    viewerId: string | null
  ): MineReactionsMap {
    const map: MineReactionsMap = new Map();
    if (!viewerId || commentIds.length === 0) return map;

    const rows = db
      .prepare(
        `SELECT comment_id, type FROM reactions
         WHERE user_id = ? AND comment_id IN (${placeholders(commentIds.length)})`
      )
      .all(viewerId, ...commentIds) as unknown as { comment_id: string; type: ReactionType }[];

    for (const row of rows) map.set(row.comment_id, row.type);
    return map;
  }

  function mapComment(
    row: CommentRow,
    replies: Comment[],
    reactions: Map<string, CommentReactionSummary[]>,
    mine: Map<string, CommentReactionType>
  ): Comment {
    const deleted = row.deleted_at !== null;
    return {
      id: row.id,
      mangaSlug: row.manga_slug,
      parentId: row.parent_id,
      author: authorOf(row),
      body: deleted ? '' : row.body,
      deleted,
      favoriteChapter: deleted ? null : row.favorite_chapter,
      createdAt: iso(row.created_at),
      reactions: deleted ? [] : (reactions.get(row.id) ?? []),
      myReaction: deleted ? null : (mine.get(row.id) ?? null),
      replies,
    };
  }

  function ranking(slug: string): CommentRankingEntry[] {
    const rows = db
      .prepare(
        `SELECT favorite_chapter AS chapter, COUNT(*) AS count FROM comments
         WHERE manga_slug = ? AND deleted_at IS NULL AND favorite_chapter IS NOT NULL
         GROUP BY favorite_chapter`
      )
      .all(slug) as unknown as { chapter: string; count: number }[];

    const total = rows.reduce((sum, row) => sum + Number(row.count), 0);
    if (total === 0) return [];

    return rows
      .map((row) => {
        const count = Number(row.count);
        return {
          chapter: row.chapter,
          count,
          percentage: Math.round((count / total) * 100),
        };
      })
      .sort(
        (a, b) =>
          b.count - a.count || a.chapter.localeCompare(b.chapter, undefined, { numeric: true })
      );
  }

  function listComments(params: ListCommentsParams): CommentsPage {
    const { slug, sort, page, viewerId, focusCommentId } = params;
    const limit = COMMENTS_CONFIG.pageSize;
    const offset = (page - 1) * limit;
    const orderBy = sort === 'top' ? 'reaction_count DESC, c.created_at DESC' : 'c.created_at DESC';

    const rootFilter = `c.manga_slug = ? AND c.parent_id IS NULL
      AND (c.deleted_at IS NULL OR EXISTS (
        SELECT 1 FROM comments live WHERE live.parent_id = c.id AND live.deleted_at IS NULL
      ))`;

    const rootRows = db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM reactions r WHERE r.comment_id = c.id) AS reaction_count
         FROM comments c WHERE ${rootFilter}
         ORDER BY ${orderBy} LIMIT ? OFFSET ?`
      )
      .all(slug, limit, offset) as unknown as CommentRow[];

    const rootCountRow = db
      .prepare(`SELECT COUNT(*) AS count FROM comments c WHERE ${rootFilter}`)
      .get(slug) as { count: number };
    const rootCount = Number(rootCountRow.count);

    let focusedRootId: string | null = null;
    if (focusCommentId) {
      const focused = findRow(focusCommentId);
      if (focused && focused.manga_slug === slug) {
        const rootId = focused.parent_id ?? focused.id;
        focusedRootId = rootId;
        if (!rootRows.some((row) => row.id === rootId)) {
          const extra = db
            .prepare(
              `SELECT c.*, (SELECT COUNT(*) FROM reactions r WHERE r.comment_id = c.id) AS reaction_count
               FROM comments c WHERE c.id = ? AND c.manga_slug = ?`
            )
            .get(rootId, slug) as CommentRow | undefined;
          if (extra) rootRows.unshift(extra);
        }
      }
    }

    const replyRows =
      rootRows.length === 0
        ? []
        : (db
            .prepare(
              `SELECT * FROM comments WHERE parent_id IN (${placeholders(rootRows.length)})
               ORDER BY created_at ASC`
            )
            .all(...rootRows.map((row) => row.id)) as unknown as CommentRow[]);

    const allIds = [...rootRows.map((row) => row.id), ...replyRows.map((row) => row.id)];
    const reactions = reactionsFor(allIds);
    const mine = myReactionsFor(allIds, viewerId);

    const repliesByRoot = new Map<string, Comment[]>();
    for (const row of replyRows) {
      const list = repliesByRoot.get(row.parent_id ?? '') ?? [];
      list.push(mapComment(row, [], reactions, mine));
      repliesByRoot.set(row.parent_id ?? '', list);
    }

    const comments = rootRows.map((row) =>
      mapComment(row, repliesByRoot.get(row.id) ?? [], reactions, mine)
    );

    const totals = db
      .prepare('SELECT COUNT(*) AS count FROM comments WHERE manga_slug = ? AND deleted_at IS NULL')
      .get(slug) as { count: number };

    return {
      comments,
      total: Number(totals.count),
      page,
      pageSize: limit,
      hasMore: offset + limit < rootCount,
      ranking: ranking(slug),
      focusedRootId,
    };
  }

  function getMeta(id: string, slug?: string): CommentMeta | null {
    const row = findRow(id);
    if (!row || (slug && row.manga_slug !== slug)) return null;
    const deleted = row.deleted_at !== null;
    return {
      id: row.id,
      mangaSlug: row.manga_slug,
      authorName: deleted ? '' : row.author_name,
      body: deleted ? '' : row.body,
      deleted,
      favoriteChapter: deleted ? null : row.favorite_chapter,
      createdAt: iso(row.created_at),
    };
  }

  function countRecentByAuthor(authorId: string, since: number): number {
    const row = db
      .prepare('SELECT COUNT(*) AS count FROM comments WHERE author_id = ? AND created_at >= ?')
      .get(authorId, since) as { count: number };
    return Number(row.count);
  }

  function createComment(
    params: CreateCommentParams
  ): CommentsRepoResult<{ comment: Comment; notification: NotificationDelivery | null }> {
    const { slug, actor, body, favoriteChapter, parentId, now } = params;

    const recent = countRecentByAuthor(actor.id, now - COMMENTS_CONFIG.rateLimitWindowMs);
    if (recent >= COMMENTS_CONFIG.rateLimitMax) return { ok: false, code: 'rate_limited' };

    let parent: CommentRow | undefined;
    if (parentId) {
      parent = findRow(parentId);
      if (!parent || parent.manga_slug !== slug) return { ok: false, code: 'parent_not_found' };
      if (parent.deleted_at !== null) return { ok: false, code: 'parent_deleted' };
      if (parent.parent_id !== null) return { ok: false, code: 'parent_not_root' };
    }

    const id = randomUUID();
    db.prepare(
      `INSERT INTO comments
        (id, manga_slug, parent_id, author_id, author_name, author_avatar, body, favorite_chapter, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, slug, parentId, actor.id, actor.name, actor.avatarUrl, body, favoriteChapter, now);

    let notification: NotificationDelivery | null = null;
    if (parent && parent.author_id !== actor.id) {
      db.prepare(
        `INSERT INTO notifications
          (id, user_id, actor_id, actor_name, actor_avatar, type, manga_slug, comment_id, reaction, excerpt, created_at)
         VALUES (?, ?, ?, ?, ?, 'reply', ?, ?, NULL, ?, ?)`
      ).run(
        randomUUID(),
        parent.author_id,
        actor.id,
        actor.name,
        actor.avatarUrl,
        slug,
        id,
        truncateText(body, COMMENTS_CONFIG.notificationExcerptLength),
        now
      );
      notification = { userId: parent.author_id, commentId: id, type: 'reply' };
    }

    const comment: Comment = {
      id,
      mangaSlug: slug,
      parentId,
      author: { id: actor.id, name: actor.name, avatarUrl: actor.avatarUrl },
      body,
      deleted: false,
      favoriteChapter,
      createdAt: iso(now),
      reactions: [],
      myReaction: null,
      replies: [],
    };

    return { ok: true, data: { comment, notification } };
  }

  function deleteComment(params: {
    id: string;
    actorId: string;
    now: number;
  }): CommentsRepoResult<{ id: string }> {
    const row = findRow(params.id);
    if (!row) return { ok: false, code: 'not_found' };
    if (row.author_id !== params.actorId) return { ok: false, code: 'forbidden' };

    db.prepare('UPDATE comments SET deleted_at = ?, body = ?, author_name = ? WHERE id = ?').run(
      params.now,
      '',
      'Lector',
      params.id
    );
    db.prepare('DELETE FROM notifications WHERE comment_id = ?').run(params.id);
    return { ok: true, data: { id: params.id } };
  }

  function setReaction(params: SetReactionParams): CommentsRepoResult<{
    reaction: ReactionResult;
    notification: NotificationDelivery | null;
  }> {
    const row = findRow(params.commentId);
    if (!row) return { ok: false, code: 'not_found' };
    if (row.deleted_at !== null) return { ok: false, code: 'comment_deleted' };

    if (params.type === null) {
      db.prepare('DELETE FROM reactions WHERE comment_id = ? AND user_id = ?').run(
        params.commentId,
        params.actor.id
      );
      db.prepare(
        `DELETE FROM notifications
         WHERE user_id = ? AND actor_id = ? AND type = 'reaction' AND comment_id = ?`
      ).run(row.author_id, params.actor.id, params.commentId);
    } else {
      db.prepare(
        `INSERT INTO reactions (comment_id, user_id, type, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(comment_id, user_id)
         DO UPDATE SET type = excluded.type, created_at = excluded.created_at`
      ).run(params.commentId, params.actor.id, params.type, params.now);
    }

    let notification: NotificationDelivery | null = null;
    if (params.type !== null && row.author_id !== params.actor.id) {
      const excerpt = truncateText(row.body, COMMENTS_CONFIG.notificationExcerptLength);
      db.prepare(
        `INSERT INTO notifications
          (id, user_id, actor_id, actor_name, actor_avatar, type, manga_slug, comment_id, reaction, excerpt, created_at, read_at)
         VALUES (?, ?, ?, ?, ?, 'reaction', ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(user_id, actor_id, type, comment_id) DO UPDATE SET
           actor_name = excluded.actor_name,
           actor_avatar = excluded.actor_avatar,
           reaction = excluded.reaction,
           excerpt = excluded.excerpt,
           created_at = excluded.created_at,
           read_at = NULL`
      ).run(
        randomUUID(),
        row.author_id,
        params.actor.id,
        params.actor.name,
        params.actor.avatarUrl,
        row.manga_slug,
        params.commentId,
        params.type,
        excerpt,
        params.now
      );
      notification = { userId: row.author_id, commentId: params.commentId, type: 'reaction' };
    }

    const summary = reactionsFor([params.commentId]).get(params.commentId) ?? [];
    return {
      ok: true,
      data: {
        reaction: {
          commentId: params.commentId,
          reactions: summary,
          myReaction: params.type,
        },
        notification,
      },
    };
  }

  function listNotifications(userId: string): NotificationsPayload {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
      .all(userId, COMMENTS_CONFIG.notificationLimit) as unknown as NotificationRow[];

    const unread = db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
      .get(userId) as { count: number };

    return {
      items: rows.map(toNotification),
      unreadCount: Number(unread.count),
    };
  }

  function markNotificationsRead(params: {
    userId: string;
    id?: string | null;
    all?: boolean;
    now: number;
  }): CommentsRepoResult<{ updated: number; unreadCount: number }> {
    let updated: number;
    if (params.all) {
      const result = db
        .prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL')
        .run(params.now, params.userId);
      updated = Number(result.changes);
    } else if (params.id) {
      const result = db
        .prepare(
          'UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL'
        )
        .run(params.now, params.id, params.userId);
      updated = Number(result.changes);
    } else {
      return { ok: false, code: 'not_found' };
    }

    const unread = db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
      .get(params.userId) as { count: number };

    return { ok: true, data: { updated, unreadCount: Number(unread.count) } };
  }

  return {
    listComments,
    getMeta,
    countRecentByAuthor,
    createComment,
    deleteComment,
    setReaction,
    listNotifications,
    markNotificationsRead,
  };
}
