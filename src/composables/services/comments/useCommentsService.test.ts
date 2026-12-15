import { describe, expect, it, vi } from 'vitest';
import { useCommentsService, type CommentsHttpClient } from './useCommentsService';

const COMMENT = {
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
};

const PAGE = {
  comments: [COMMENT],
  total: 1,
  page: 1,
  pageSize: 10,
  hasMore: false,
  ranking: [],
  focusedRootId: null,
};

function client(overrides: Partial<CommentsHttpClient> = {}): CommentsHttpClient {
  return {
    get: vi.fn().mockResolvedValue({ data: PAGE }),
    post: vi.fn().mockResolvedValue({ data: { comment: COMMENT } }),
    put: vi.fn().mockResolvedValue({
      data: { reaction: { commentId: 'c1', reactions: [], myReaction: 'like' } },
    }),
    delete: vi.fn().mockResolvedValue({ data: { ok: true, id: 'c1' } }),
    ...overrides,
  };
}

describe('useCommentsService', () => {
  it('lists comments with query params including optional focus', async () => {
    const http = client();
    const service = useCommentsService({ client: http });

    const result = await service.listComments({
      slug: 'berserk',
      sort: 'recent',
      page: 2,
      commentId: 'r1',
    });

    expect(result).toEqual({ ok: true, data: PAGE });
    expect(http.get).toHaveBeenCalledWith('/comments', {
      params: { slug: 'berserk', sort: 'recent', page: 2, comment: 'r1' },
      signal: undefined,
    });
  });

  it('omits comment param when there is no focus and rejects invalid payloads', async () => {
    const http = client({ get: vi.fn().mockResolvedValue({ data: { nope: true } }) });
    const service = useCommentsService({ client: http });

    const result = await service.listComments({ slug: 'berserk', sort: 'top', page: 1 });

    expect(http.get).toHaveBeenCalledWith('/comments', {
      params: { slug: 'berserk', sort: 'top', page: 1 },
      signal: undefined,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('validation');
  });

  it('creates, deletes and reacts with encoded ids', async () => {
    const http = client();
    const service = useCommentsService({ client: http });

    expect(
      await service.createComment({ slug: 'berserk', body: 'hola', favoriteChapter: '2' })
    ).toEqual({ ok: true, data: COMMENT });
    expect(http.post).toHaveBeenCalledWith('/comments', {
      slug: 'berserk',
      body: 'hola',
      favoriteChapter: '2',
    });

    expect(await service.setReaction('c 1', 'heart')).toEqual({
      ok: true,
      data: { commentId: 'c1', reactions: [], myReaction: 'like' },
    });
    expect(http.put).toHaveBeenCalledWith('/comments/c%201/reaction', { type: 'heart' });

    expect(await service.deleteComment('c 1')).toEqual({ ok: true, data: { id: 'c 1' } });
    expect(http.delete).toHaveBeenCalledWith('/comments/c%201');
  });

  it('normalizes transport failures and invalid create/reaction payloads', async () => {
    const http = client({
      post: vi.fn().mockRejectedValue(new Error('offline')),
      put: vi.fn().mockResolvedValue({ data: { reaction: null } }),
      delete: vi.fn().mockRejectedValue(new Error('offline')),
    });
    const service = useCommentsService({ client: http });

    const created = await service.createComment({ slug: 'berserk', body: 'hola' });
    expect(created.ok).toBe(false);
    if (!created.ok) expect(created.error.code).toBe('unknown');

    const reacted = await service.setReaction('c1', 'like');
    expect(reacted.ok).toBe(false);
    if (!reacted.ok) expect(reacted.error.code).toBe('validation');

    const deleted = await service.deleteComment('c1');
    expect(deleted.ok).toBe(false);
  });

  it('uses the shared Axios api client by default', async () => {
    const service = useCommentsService();
    expect(typeof service.listComments).toBe('function');
  });
});
