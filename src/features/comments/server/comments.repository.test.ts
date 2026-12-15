import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { COMMENTS_CONFIG } from '@/config/index.config';
import { openCommentsDatabase } from './comments-db';
import {
  createCommentsRepository,
  type CommentActor,
  type CommentsRepository,
} from './comments.repository';

const GUTS: CommentActor = { id: 'user_guts', name: 'Guts', avatarUrl: 'https://img.test/g.png' };
const CASCA: CommentActor = { id: 'user_casca', name: 'Casca', avatarUrl: null };
const BASE = 1_700_000_000_000;

let db: DatabaseSync;
let repo: CommentsRepository;

beforeEach(() => {
  db = openCommentsDatabase(':memory:');
  repo = createCommentsRepository(db);
});

afterEach(() => {
  db.close();
});

function createRoot(body = 'comentario', at = BASE, favoriteChapter: string | null = null) {
  const result = repo.createComment({
    slug: 'berserk',
    actor: GUTS,
    body,
    favoriteChapter,
    parentId: null,
    now: at,
  });
  if (!result.ok) throw new Error(`unexpected ${result.code}`);
  return result.data.comment;
}

function createReply(parentId: string, actor = CASCA, body = 'respuesta', at = BASE + 1000) {
  const result = repo.createComment({
    slug: 'berserk',
    actor,
    body,
    favoriteChapter: null,
    parentId,
    now: at,
  });
  if (!result.ok) throw new Error(`unexpected ${result.code}`);
  return result.data;
}

describe('comments repository listing', () => {
  it('returns an empty page for a manga without comments', () => {
    const page = repo.listComments({
      slug: 'berserk',
      sort: 'recent',
      page: 1,
      viewerId: null,
    });

    expect(page).toEqual({
      comments: [],
      total: 0,
      page: 1,
      pageSize: COMMENTS_CONFIG.pageSize,
      hasMore: false,
      ranking: [],
      focusedRootId: null,
    });
  });

  it('builds the favourite-chapter ranking with rounded percentages', () => {
    createRoot('uno', BASE, '1');
    createRoot('dos', BASE + 1, '1');
    createRoot('tres', BASE + 2, '3');
    createRoot('sin cap', BASE + 3, null);

    const page = repo.listComments({ slug: 'berserk', sort: 'recent', page: 1, viewerId: null });

    expect(page.ranking).toEqual([
      { chapter: '1', count: 2, percentage: 67 },
      { chapter: '3', count: 1, percentage: 33 },
    ]);
  });

  it('paginates roots and keeps replies inline', () => {
    const step = COMMENTS_CONFIG.rateLimitWindowMs + 1;
    const oldest = createRoot('root 0', BASE);
    for (let index = 1; index < 12; index += 1) {
      createRoot(`root ${index}`, BASE + index * step);
    }
    createReply(oldest.id, CASCA, 'hola', BASE + 14 * step);

    const first = repo.listComments({ slug: 'berserk', sort: 'recent', page: 1, viewerId: null });
    const second = repo.listComments({ slug: 'berserk', sort: 'recent', page: 2, viewerId: null });

    expect(first.comments).toHaveLength(10);
    expect(first.hasMore).toBe(true);
    expect(second.comments).toHaveLength(2);
    expect(second.hasMore).toBe(false);
    expect(first.total).toBe(13);
    expect(second.comments[1].replies[0].body).toBe('hola');
  });

  it('orders top by reaction count and recent by creation date', () => {
    const older = createRoot('viejo', BASE);
    const newer = createRoot('nuevo', BASE + 100);
    repo.setReaction({
      commentId: older.id,
      actor: CASCA,
      type: 'heart',
      now: BASE + 200,
    });

    const top = repo.listComments({ slug: 'berserk', sort: 'top', page: 1, viewerId: null });
    const recent = repo.listComments({
      slug: 'berserk',
      sort: 'recent',
      page: 1,
      viewerId: null,
    });

    expect(top.comments.map((entry) => entry.id)).toEqual([older.id, newer.id]);
    expect(recent.comments.map((entry) => entry.id)).toEqual([newer.id, older.id]);
  });

  it('prepends the focused thread even when it is outside the page', () => {
    const step = COMMENTS_CONFIG.rateLimitWindowMs + 1;
    const oldest = createRoot('el primero', BASE);
    for (let index = 1; index <= 10; index += 1) {
      createRoot(`root ${index}`, BASE + index * step);
    }
    const reply = createReply(oldest.id, CASCA, 'respuesta enfocada', BASE + step * 12);

    const page = repo.listComments({
      slug: 'berserk',
      sort: 'recent',
      page: 1,
      viewerId: null,
      focusCommentId: reply.comment.id,
    });

    expect(page.focusedRootId).toBe(oldest.id);
    expect(page.comments[0].id).toBe(oldest.id);
    expect(page.comments[0].replies).toHaveLength(1);
    expect(page.comments).toHaveLength(11);
  });

  it('ignores a focus id from another manga or missing', () => {
    createRoot('uno');
    const other = repo.createComment({
      slug: 'monster',
      actor: GUTS,
      body: 'otro',
      favoriteChapter: null,
      parentId: null,
      now: BASE,
    });
    if (!other.ok) throw new Error('expected ok');

    const page = repo.listComments({
      slug: 'berserk',
      sort: 'top',
      page: 1,
      viewerId: null,
      focusCommentId: other.data.comment.id,
    });

    expect(page.focusedRootId).toBeNull();
    expect(page.comments).toHaveLength(1);
  });

  it('returns my reaction only for the signed-in viewer', () => {
    const root = createRoot();
    repo.setReaction({ commentId: root.id, actor: GUTS, type: 'like', now: BASE + 1 });

    const mine = repo.listComments({
      slug: 'berserk',
      sort: 'top',
      page: 1,
      viewerId: GUTS.id,
    });
    const guest = repo.listComments({
      slug: 'berserk',
      sort: 'top',
      page: 1,
      viewerId: null,
    });

    expect(mine.comments[0].myReaction).toBe('like');
    expect(mine.comments[0].reactions).toEqual([{ type: 'like', count: 1 }]);
    expect(guest.comments[0].myReaction).toBeNull();
  });
});

describe('comments repository writing', () => {
  it('rejects replies to missing, deleted or nested parents', () => {
    const missing = repo.createComment({
      slug: 'berserk',
      actor: CASCA,
      body: 'x',
      favoriteChapter: null,
      parentId: 'missing',
      now: BASE,
    });
    expect(missing).toEqual({ ok: false, code: 'parent_not_found' });

    const root = createRoot();
    const reply = createReply(root.id);
    const nested = repo.createComment({
      slug: 'berserk',
      actor: GUTS,
      body: 'x',
      favoriteChapter: null,
      parentId: reply.comment.id,
      now: BASE + 2000,
    });
    expect(nested).toEqual({ ok: false, code: 'parent_not_root' });

    repo.deleteComment({ id: root.id, actorId: GUTS.id, now: BASE + 3000 });
    const deletedParent = repo.createComment({
      slug: 'berserk',
      actor: GUTS,
      body: 'x',
      favoriteChapter: null,
      parentId: root.id,
      now: BASE + 4000,
    });
    expect(deletedParent).toEqual({ ok: false, code: 'parent_deleted' });
  });

  it('rate limits writes per author window', () => {
    for (let index = 0; index < COMMENTS_CONFIG.rateLimitMax; index += 1) {
      createRoot(`root ${index}`, BASE + index);
    }

    const blocked = repo.createComment({
      slug: 'berserk',
      actor: GUTS,
      body: 'uno más',
      favoriteChapter: null,
      parentId: null,
      now: BASE + 100,
    });
    expect(blocked).toEqual({ ok: false, code: 'rate_limited' });
    expect(repo.countRecentByAuthor(GUTS.id, BASE)).toBe(COMMENTS_CONFIG.rateLimitMax);

    const afterWindow = repo.createComment({
      slug: 'berserk',
      actor: GUTS,
      body: 'después',
      favoriteChapter: null,
      parentId: null,
      now: BASE + COMMENTS_CONFIG.rateLimitWindowMs + 1,
    });
    expect(afterWindow.ok).toBe(true);
  });

  it('notifies the parent author on a reply but not on self replies', () => {
    const root = createRoot();
    const reply = createReply(root.id, CASCA, 'te respondo');

    expect(reply.notification).toEqual({
      userId: GUTS.id,
      commentId: reply.comment.id,
      type: 'reply',
    });

    const self = createReply(root.id, GUTS, 'me respondo', BASE + 5000);
    expect(self.notification).toBeNull();

    const notifications = repo.listNotifications(GUTS.id);
    expect(notifications.unreadCount).toBe(1);
    expect(notifications.items[0]).toMatchObject({
      type: 'reply',
      actorName: 'Casca',
      commentId: reply.comment.id,
      excerpt: 'te respondo',
      read: false,
    });
  });

  it('toggles and alternates reactions, updating one notification per actor', () => {
    const root = createRoot();
    const first = repo.setReaction({
      commentId: root.id,
      actor: CASCA,
      type: 'like',
      now: BASE + 1,
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.data.reaction).toEqual({
        commentId: root.id,
        reactions: [{ type: 'like', count: 1 }],
        myReaction: 'like',
      });
      expect(first.data.notification?.type).toBe('reaction');
    }

    const changed = repo.setReaction({
      commentId: root.id,
      actor: CASCA,
      type: 'heart',
      now: BASE + 2,
    });
    expect(changed.ok && changed.data.reaction.reactions).toEqual([{ type: 'heart', count: 1 }]);
    expect(repo.listNotifications(GUTS.id).items).toHaveLength(1);
    expect(repo.listNotifications(GUTS.id).items[0].reaction).toBe('heart');

    const removed = repo.setReaction({
      commentId: root.id,
      actor: CASCA,
      type: null,
      now: BASE + 3,
    });
    expect(removed.ok && removed.data.reaction.reactions).toEqual([]);
    expect(removed.ok && removed.data.notification).toBeNull();
    expect(repo.listNotifications(GUTS.id).items).toHaveLength(0);
  });

  it('does not notify authors about their own reaction and rejects deleted comments', () => {
    const root = createRoot();
    const self = repo.setReaction({ commentId: root.id, actor: GUTS, type: 'like', now: BASE + 1 });
    expect(self.ok && self.data.notification).toBeNull();
    expect(repo.listNotifications(GUTS.id).items).toHaveLength(0);

    expect(
      repo.setReaction({ commentId: 'missing', actor: CASCA, type: 'like', now: BASE + 2 })
    ).toEqual({ ok: false, code: 'not_found' });

    repo.deleteComment({ id: root.id, actorId: GUTS.id, now: BASE + 3 });
    const onDeleted = repo.setReaction({
      commentId: root.id,
      actor: CASCA,
      type: 'like',
      now: BASE + 4,
    });
    expect(onDeleted).toEqual({ ok: false, code: 'comment_deleted' });
  });

  it('soft-deletes own comments, keeps replies, and removes related notifications', () => {
    const root = createRoot('original');
    const reply = createReply(root.id, CASCA, 'respuesta');
    expect(repo.deleteComment({ id: root.id, actorId: CASCA.id, now: BASE + 2000 })).toEqual({
      ok: false,
      code: 'forbidden',
    });
    expect(repo.deleteComment({ id: 'missing', actorId: GUTS.id, now: BASE + 2000 })).toEqual({
      ok: false,
      code: 'not_found',
    });

    expect(repo.deleteComment({ id: root.id, actorId: GUTS.id, now: BASE + 3000 })).toEqual({
      ok: true,
      data: { id: root.id },
    });
    expect(repo.listNotifications(GUTS.id).items).toHaveLength(1);
    expect(repo.listNotifications(GUTS.id).items[0].type).toBe('reply');

    const page = repo.listComments({ slug: 'berserk', sort: 'top', page: 1, viewerId: GUTS.id });
    expect(page.comments[0]).toMatchObject({
      id: root.id,
      deleted: true,
      author: null,
      body: '',
      favoriteChapter: null,
    });
    expect(page.comments[0].replies[0].id).toBe(reply.comment.id);
    expect(page.total).toBe(1);

    repo.deleteComment({ id: reply.comment.id, actorId: CASCA.id, now: BASE + 4000 });
    expect(repo.listNotifications(GUTS.id).items).toHaveLength(0);
    const afterReplyDelete = repo.listComments({
      slug: 'berserk',
      sort: 'top',
      page: 1,
      viewerId: null,
    });
    expect(afterReplyDelete.comments).toHaveLength(0);
    expect(afterReplyDelete.total).toBe(0);
  });

  it('returns comment metadata and hides deleted content', () => {
    const root = createRoot('texto con <script>', BASE, '2');
    expect(repo.getMeta(root.id)).toMatchObject({
      authorName: 'Guts',
      body: 'texto con <script>',
      favoriteChapter: '2',
      deleted: false,
    });
    expect(repo.getMeta(root.id, 'monster')).toBeNull();
    expect(repo.getMeta('missing')).toBeNull();

    repo.deleteComment({ id: root.id, actorId: GUTS.id, now: BASE + 5 });
    expect(repo.getMeta(root.id)).toMatchObject({ authorName: '', body: '', deleted: true });
  });
});

describe('notifications repository', () => {
  it('marks single and all notifications as read scoped to the owner', () => {
    const firstRoot = createRoot('uno');
    const secondRoot = createRoot('dos', BASE + 10);
    createReply(firstRoot.id, CASCA, 'r1', BASE + 100);
    createReply(secondRoot.id, CASCA, 'r2', BASE + 200);
    const items = repo.listNotifications(GUTS.id).items;
    expect(items).toHaveLength(2);

    const foreign = repo.markNotificationsRead({
      userId: CASCA.id,
      id: items[0].id,
      now: BASE + 300,
    });
    expect(foreign).toEqual({ ok: true, data: { updated: 0, unreadCount: 0 } });

    const one = repo.markNotificationsRead({
      userId: GUTS.id,
      id: items[0].id,
      now: BASE + 300,
    });
    expect(one).toEqual({ ok: true, data: { updated: 1, unreadCount: 1 } });

    const all = repo.markNotificationsRead({ userId: GUTS.id, all: true, now: BASE + 400 });
    expect(all).toEqual({ ok: true, data: { updated: 1, unreadCount: 0 } });
  });

  it('rejects a read request with neither id nor all', () => {
    expect(repo.markNotificationsRead({ userId: GUTS.id, now: BASE })).toEqual({
      ok: false,
      code: 'not_found',
    });
  });
});
