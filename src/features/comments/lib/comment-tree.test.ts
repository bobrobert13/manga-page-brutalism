import { describe, expect, it } from 'vitest';
import type { Comment } from '@/types/comments';
import {
  appendReply,
  countThreads,
  findComment,
  markCommentDeleted,
  replaceComment,
} from './comment-tree';

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 'c1',
    mangaSlug: 'berserk',
    parentId: null,
    author: { id: 'u1', name: 'Guts', avatarUrl: null },
    body: 'hola',
    deleted: false,
    favoriteChapter: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    reactions: [],
    myReaction: null,
    replies: [],
    ...overrides,
  };
}

describe('comment tree', () => {
  const reply = comment({ id: 'r1', parentId: 'c1', body: 'respuesta' });
  const tree = [comment({ replies: [reply] }), comment({ id: 'c2' })];

  it('finds roots and replies', () => {
    expect(findComment(tree, 'c1')?.id).toBe('c1');
    expect(findComment(tree, 'r1')?.body).toBe('respuesta');
    expect(findComment(tree, 'missing')).toBeNull();
  });

  it('appends a reply only to its root', () => {
    const next = comment({ id: 'r2', parentId: 'c1' });
    const updated = appendReply(tree, 'c1', next);
    expect(updated[0].replies.map((entry) => entry.id)).toEqual(['r1', 'r2']);
    expect(updated[1].replies).toEqual([]);
  });

  it('replaces roots and replies', () => {
    expect(replaceComment(tree, comment({ id: 'c2', body: 'nuevo' }))[1].body).toBe('nuevo');
    expect(replaceComment(tree, comment({ id: 'r1', body: 'editado' }))[0].replies[0].body).toBe(
      'editado'
    );
    expect(replaceComment(tree, comment({ id: 'unknown' }))).toEqual(tree);
  });

  it('marks roots deleted while preserving replies', () => {
    const updated = markCommentDeleted(tree, 'c1');
    expect(updated[0]).toMatchObject({ deleted: true, author: null, body: '' });
    expect(updated[0].replies).toHaveLength(1);
    expect(updated[1].deleted).toBe(false);
  });

  it('marks replies deleted without touching siblings', () => {
    const updated = markCommentDeleted(tree, 'r1');
    expect(updated[0].replies[0]).toMatchObject({ deleted: true, author: null });
    expect(updated[0].deleted).toBe(false);
    expect(markCommentDeleted(tree, 'missing')).toEqual(tree);
  });

  it('counts roots plus replies', () => {
    expect(countThreads(tree)).toBe(3);
  });
});
