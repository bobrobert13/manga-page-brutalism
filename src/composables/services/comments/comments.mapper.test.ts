import { describe, expect, it } from 'vitest';
import {
  isComment,
  isCommentsPage,
  isCreatedCommentResponse,
  isMarkReadResult,
  isNotificationToken,
  isNotificationsPayload,
  isReactionResponse,
} from './comments.mapper';

const COMMENT = {
  id: 'c1',
  mangaSlug: 'berserk',
  parentId: null,
  author: { id: 'u1', name: 'Guts', avatarUrl: null },
  body: 'hola',
  deleted: false,
  favoriteChapter: '1',
  createdAt: '2026-01-01T00:00:00.000Z',
  reactions: [{ type: 'like', count: 2 }],
  myReaction: null,
  replies: [],
};

const NOTIFICATION = {
  id: 'n1',
  type: 'reply',
  actorName: 'Casca',
  actorAvatarUrl: null,
  mangaSlug: 'berserk',
  commentId: 'c1',
  reaction: null,
  excerpt: 'hola',
  createdAt: '2026-01-01T00:00:00.000Z',
  read: false,
};

describe('comments mappers', () => {
  it('validates comments and pages', () => {
    expect(isComment(COMMENT)).toBe(true);
    expect(isComment({ ...COMMENT, deleted: 'no' })).toBe(false);
    expect(isComment({ ...COMMENT, author: { id: 1 } })).toBe(false);
    expect(isComment({ ...COMMENT, reactions: [{ type: 'angry', count: 1 }] })).toBe(false);

    const page = {
      comments: [COMMENT],
      total: 1,
      page: 1,
      pageSize: 10,
      hasMore: false,
      ranking: [{ chapter: '1', count: 1, percentage: 100 }],
      focusedRootId: null,
    };
    expect(isCommentsPage(page)).toBe(true);
    expect(isCommentsPage({ ...page, ranking: [{ chapter: 1 }] })).toBe(false);
  });

  it('validates created, reaction, notification and token payloads', () => {
    expect(isCreatedCommentResponse({ comment: COMMENT })).toBe(true);
    expect(isCreatedCommentResponse({})).toBe(false);

    expect(
      isReactionResponse({
        reaction: {
          commentId: 'c1',
          reactions: [{ type: 'heart', count: 1 }],
          myReaction: 'heart',
        },
      })
    ).toBe(true);
    expect(isReactionResponse({ reaction: { commentId: 'c1' } })).toBe(false);

    expect(isNotificationsPayload({ items: [NOTIFICATION], unreadCount: 1 })).toBe(true);
    expect(
      isNotificationsPayload({ items: [{ ...NOTIFICATION, type: 'other' }], unreadCount: 1 })
    ).toBe(false);

    expect(isNotificationToken({ token: 'a.b.c', channel: 'notifications:u', expiresAt: 1 })).toBe(
      true
    );
    expect(isNotificationToken({ token: '', channel: 'x', expiresAt: 1 })).toBe(false);
    expect(isMarkReadResult({ updated: 1, unreadCount: 0 })).toBe(true);
    expect(isMarkReadResult({ updated: 1 })).toBe(false);
  });
});
