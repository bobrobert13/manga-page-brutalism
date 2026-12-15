import { describe, expect, it, vi } from 'vitest';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import type { CommentsService } from '@/composables/services/comments/useCommentsService';
import type { Comment, CommentsPage } from '@/types/comments';
import { useComments } from './useComments';

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 'c1',
    mangaSlug: 'berserk',
    parentId: null,
    author: { id: 'u1', name: 'Guts', avatarUrl: null },
    body: 'hola',
    deleted: false,
    favoriteChapter: '1',
    createdAt: '2026-01-01T00:00:00.000Z',
    reactions: [],
    myReaction: null,
    replies: [],
    ...overrides,
  };
}

function page(overrides: Partial<CommentsPage> = {}): CommentsPage {
  return {
    comments: [comment()],
    total: 1,
    page: 1,
    pageSize: 10,
    hasMore: false,
    ranking: [{ chapter: '1', count: 1, percentage: 100 }],
    focusedRootId: null,
    ...overrides,
  };
}

function service(overrides: Partial<CommentsService> = {}): CommentsService {
  return {
    listComments: vi.fn().mockResolvedValue({ ok: true, data: page() }),
    createComment: vi.fn().mockResolvedValue({ ok: true, data: comment({ id: 'new' }) }),
    deleteComment: vi.fn().mockResolvedValue({ ok: true, data: { id: 'c1' } }),
    setReaction: vi.fn().mockResolvedValue({
      ok: true,
      data: { commentId: 'c1', reactions: [{ type: 'like', count: 1 }], myReaction: 'like' },
    }),
    ...overrides,
  };
}

function mount(serviceMock = service(), viewerId: string | null = 'u1') {
  return mountComposable(() =>
    useComments({
      slug: 'berserk',
      chapterNumbers: ['1', '2'],
      viewerId,
      focusCommentId: 'r1',
      initialPage: page(),
      service: serviceMock,
    })
  );
}

describe('useComments', () => {
  it('builds a login URL that returns to the focused comment', () => {
    const { result } = mount();
    expect(result.loginUrl.value).toBe(
      `/login?redirect_url=${encodeURIComponent('/titulo/berserk?comment=r1')}`
    );
    expect(result.sort.value).toBe('top');
    expect(result.total.value).toBe(1);
  });

  it('changes sort and appends the next page without duplicating roots', async () => {
    const nextPage = page({
      comments: [comment({ id: 'c2' }), comment({ id: 'c3' })],
      page: 2,
      hasMore: false,
      total: 3,
    });
    const listComments = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: page({ hasMore: true }) })
      .mockResolvedValueOnce({ ok: true, data: nextPage });
    const { result } = mount(service({ listComments }));
    result.hasMore.value = true;

    await result.changeSort('recent');
    expect(result.hasMore.value).toBe(true);
    expect(result.sort.value).toBe('recent');
    expect(listComments).toHaveBeenCalledWith({
      slug: 'berserk',
      sort: 'recent',
      page: 1,
      commentId: 'r1',
    });

    result.hasMore.value = true;
    result.comments.value = [comment({ id: 'c2' })];
    await result.loadMore();

    expect(listComments).toHaveBeenLastCalledWith({
      slug: 'berserk',
      sort: 'recent',
      page: 2,
      commentId: 'r1',
    });
    expect(result.comments.value.map((entry) => entry.id)).toEqual(['c2', 'c3']);
    expect(result.total.value).toBe(3);
    expect(result.hasMore.value).toBe(false);
  });

  it('ignores same-sort changes, skips loadMore without more pages and records errors', async () => {
    const listComments = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { message: 'Falló la red.' } });
    const { result } = mount(service({ listComments }));

    await result.changeSort('top');
    expect(listComments).not.toHaveBeenCalled();

    await result.loadMore();
    expect(listComments).not.toHaveBeenCalled();

    await result.refresh();
    expect(result.error.value).toBe('Falló la red.');
    expect(result.loading.value).toBe(false);
  });

  it('drops a stale response when another refresh starts later', async () => {
    const first = Promise.withResolvers<unknown>();
    const listComments = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ ok: true, data: page({ comments: [comment({ id: 'fresh' })] }) });
    const { result } = mount(service({ listComments }));

    const pending = result.refresh();
    await result.refresh();
    first.resolve({ ok: true, data: page({ comments: [comment({ id: 'stale' })] }) });
    await pending;

    expect(result.comments.value[0].id).toBe('fresh');
  });

  it('requires login for writes and validates drafts before calling the API', async () => {
    const guest = mount(service(), null);
    expect(await guest.result.submitDraft({ body: 'hola' })).toEqual({
      ok: false,
      message: 'Iniciá sesión para participar.',
    });
    expect(await guest.result.deleteComment('c1')).toMatchObject({ ok: false });
    expect(await guest.result.toggleReaction('c1', 'like')).toMatchObject({ ok: false });

    const { result } = mount();
    expect(await result.submitDraft({ body: '   ' })).toEqual({
      ok: false,
      message: 'Escribí un comentario antes de enviarlo.',
    });
    expect(await result.deleteComment('missing')).toEqual({
      ok: false,
      message: 'Ese comentario ya no existe.',
    });
    expect(await result.toggleReaction('missing', 'like')).toEqual({
      ok: false,
      message: 'Ese comentario ya no existe.',
    });
  });

  it('creates a root comment, updates count and favourite ranking', async () => {
    const createComment = vi.fn().mockResolvedValue({
      ok: true,
      data: comment({ id: 'new', favoriteChapter: '2' }),
    });
    const { result } = mount(service({ createComment }));

    const outcome = await result.submitDraft({ body: '  nuevo  ', favoriteChapter: '2' });

    expect(outcome.ok).toBe(true);
    expect(createComment).toHaveBeenCalledWith({
      slug: 'berserk',
      body: 'nuevo',
      favoriteChapter: '2',
      parentId: null,
    });
    expect(result.comments.value[0].id).toBe('new');
    expect(result.total.value).toBe(2);
    expect(result.ranking.value.map((entry) => entry.chapter)).toEqual(['1', '2']);
    expect(result.submitting.value).toBe(false);
  });

  it('creates a reply inside its root and skips favourite chapter for replies', async () => {
    const reply = comment({ id: 'r2', parentId: 'c1', favoriteChapter: null });
    const createComment = vi.fn().mockResolvedValue({ ok: true, data: reply });
    const { result } = mount(service({ createComment }));

    const outcome = await result.submitDraft({ body: 'respuesta', parentId: 'c1' });

    expect(outcome.ok).toBe(true);
    expect(createComment).toHaveBeenCalledWith({
      slug: 'berserk',
      body: 'respuesta',
      favoriteChapter: null,
      parentId: 'c1',
    });
    expect(result.comments.value[0].replies).toHaveLength(1);
    expect(result.total.value).toBe(2);
  });

  it('surfaces API create errors in actionError', async () => {
    const createComment = vi
      .fn()
      .mockResolvedValue({ ok: false, error: { message: 'Demasiados comentarios seguidos.' } });
    const { result } = mount(service({ createComment }));

    expect(await result.submitDraft({ body: 'hola' })).toEqual({
      ok: false,
      message: 'Demasiados comentarios seguidos.',
    });
    expect(result.actionError.value).toBe('Demasiados comentarios seguidos.');
  });

  it('soft-deletes an own root and decrements total plus ranking', async () => {
    const deleteComment = vi.fn().mockResolvedValue({ ok: true, data: { id: 'c1' } });
    const { result } = mount(service({ deleteComment }), 'u1');

    expect(await result.deleteComment('c1')).toEqual({ ok: true });
    expect(result.comments.value[0]).toMatchObject({ deleted: true, author: null, body: '' });
    expect(result.total.value).toBe(0);
    expect(result.ranking.value).toEqual([]);
  });

  it('reports delete failures and keeps the comment intact', async () => {
    const deleteComment = vi
      .fn()
      .mockResolvedValue({ ok: false, error: { message: 'Solo podés borrar tus comentarios.' } });
    const { result } = mount(service({ deleteComment }), 'u1');

    expect(await result.deleteComment('c1')).toEqual({
      ok: false,
      message: 'Solo podés borrar tus comentarios.',
    });
    expect(result.comments.value[0].deleted).toBe(false);
  });

  it('toggles reactions, tracks pending state and supports un-reacting', async () => {
    const reaction = Promise.withResolvers<unknown>();
    const setReaction = vi
      .fn()
      .mockReturnValueOnce(reaction.promise)
      .mockResolvedValueOnce({
        ok: true,
        data: { commentId: 'c1', reactions: [], myReaction: null },
      });
    const { result } = mount(service({ setReaction }));

    const first = result.toggleReaction('c1', 'like');
    expect(result.isPending('c1')).toBe(true);
    expect(await result.toggleReaction('c1', 'like')).toMatchObject({ ok: false });
    reaction.resolve({
      ok: true,
      data: { commentId: 'c1', reactions: [{ type: 'like', count: 1 }], myReaction: 'like' },
    });
    expect(await first).toEqual({ ok: true });
    expect(result.isPending('c1')).toBe(false);
    expect(result.comments.value[0].myReaction).toBe('like');

    expect(await result.toggleReaction('c1', 'like')).toEqual({ ok: true });
    expect(setReaction).toHaveBeenLastCalledWith('c1', null);
    expect(result.comments.value[0].myReaction).toBeNull();
  });

  it('reports reaction failures and keeps previous state', async () => {
    const setReaction = vi
      .fn()
      .mockResolvedValue({ ok: false, error: { message: 'No se pudo guardar.' } });
    const { result } = mount(service({ setReaction }));

    expect(await result.toggleReaction('c1', 'heart')).toEqual({
      ok: false,
      message: 'No se pudo guardar.',
    });
    expect(result.actionError.value).toBe('No se pudo guardar.');
    expect(result.isPending('c1')).toBe(false);
  });
});
