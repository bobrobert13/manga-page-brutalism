import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Comment, CommentsPage } from '@/types/comments';
import type { CommentsService } from '@/composables/services/comments/useCommentsService';

const hoisted = vi.hoisted(() => ({ service: null as CommentsService | null }));
vi.mock('@/composables/services/comments/useCommentsService', () => ({
  useCommentsService: () => hoisted.service,
}));

import CommentsSection from './CommentsSection.vue';

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 'c1',
    mangaSlug: 'berserk',
    parentId: null,
    author: { id: 'user_guts', name: 'Guts', avatarUrl: null },
    body: 'El eclipse es otro nivel.',
    deleted: false,
    favoriteChapter: '3',
    createdAt: '2026-12-14T11:30:00.000Z',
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
    ranking: [{ chapter: '3', count: 1, percentage: 100 }],
    focusedRootId: null,
    ...overrides,
  };
}

function service(overrides: Partial<CommentsService> = {}): CommentsService {
  return {
    listComments: vi.fn().mockResolvedValue({ ok: true, data: page() }),
    createComment: vi.fn().mockImplementation(async (input) => ({
      ok: true,
      data: comment({
        id: input.parentId ? 'r1' : 'new',
        parentId: input.parentId ?? null,
        body: input.body,
      }),
    })),
    deleteComment: vi.fn().mockResolvedValue({ ok: true, data: { id: 'c1' } }),
    setReaction: vi.fn().mockResolvedValue({
      ok: true,
      data: { commentId: 'c1', reactions: [{ type: 'like', count: 1 }], myReaction: 'like' },
    }),
    ...overrides,
  };
}

function mountSection(props: Record<string, unknown> = {}, api = service()) {
  hoisted.service = api;
  return mount(CommentsSection, {
    attachTo: document.body,
    props: {
      slug: 'berserk',
      mangaTitle: 'Berserk',
      chapterNumbers: ['1', '2', '3'],
      viewerId: 'user_guts',
      loginUrl: '/login?redirect_url=%2Ftitulo%2Fberserk',
      shareOrigin: 'https://ink.test',
      initialPage: page(),
      focusCommentId: null,
      ...props,
    },
  });
}

beforeEach(() => {
  hoisted.service = null;
});

describe('CommentsSection', () => {
  it('renders header count, comments and the favourite-chapter bars', () => {
    const wrapper = mountSection();
    expect(wrapper.get('[data-comments-count]').text()).toBe('1 comentario');
    expect(wrapper.find('[data-comments-list]').text()).toContain('El eclipse es otro nivel.');
    expect(wrapper.get('[data-ranking-chapter="3"]').text()).toContain('1 votos · 100%');
    expect(wrapper.get('[data-sort-top]').attributes('aria-pressed')).toBe('true');
    wrapper.unmount();
  });

  it('proposes being the first commenter to guests and links to login', () => {
    const wrapper = mountSection({
      viewerId: null,
      initialPage: page({ comments: [], total: 0, ranking: [] }),
    });
    expect(wrapper.get('[data-empty-state]').text()).toContain('Sé el primero en comentar');
    expect(wrapper.get('[data-first-comment-cta]').attributes('href')).toBe(
      '/login?redirect_url=%2Ftitulo%2Fberserk'
    );
    expect(wrapper.find('[data-comment-composer]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shows the composer and empty proposal to signed-in readers, and a login prompt to guests with comments', () => {
    const signed = mountSection({
      initialPage: page({ comments: [], total: 0, ranking: [] }),
    });
    expect(signed.find('[data-empty-state]').exists()).toBe(true);
    expect(signed.find('[data-comment-composer]').exists()).toBe(true);
    signed.unmount();

    const guest = mountSection({ viewerId: null });
    expect(guest.find('[data-empty-state]').exists()).toBe(false);
    expect(guest.find('[data-comment-composer]').exists()).toBe(false);
    expect(guest.text()).toContain('Iniciá sesión');
    guest.unmount();
  });

  it('publishes a root comment, clears the draft and updates count plus ranking', async () => {
    const wrapper = mountSection({
      initialPage: page({ comments: [], total: 0, ranking: [] }),
    });
    await wrapper.get('[data-comment-composer] textarea').setValue('  Gran final  ');
    await wrapper.get('[data-chapter-select]').setValue('2');
    await wrapper.get('[data-comment-composer]').trigger('submit');
    await flushPromises();

    expect(hoisted.service?.createComment).toHaveBeenCalledWith({
      slug: 'berserk',
      body: 'Gran final',
      favoriteChapter: '2',
      parentId: null,
    });
    expect(wrapper.get('[data-comments-count]').text()).toBe('1 comentario');
    expect(wrapper.find('[data-empty-state]').exists()).toBe(false);
    expect(
      (wrapper.get('[data-comment-composer] textarea').element as HTMLTextAreaElement).value
    ).toBe('');
    expect(wrapper.find('[data-favorite-ranking]').exists()).toBe(true);
    wrapper.unmount();
  });

  it('keeps the draft and shows the API error inside the composer', async () => {
    const wrapper = mountSection(
      {},
      service({
        createComment: vi
          .fn()
          .mockResolvedValue({ ok: false, error: { message: 'Demasiados comentarios seguidos.' } }),
      })
    );
    await wrapper.get('[data-comment-composer] textarea').setValue('hola');
    await wrapper.get('[data-comment-composer]').trigger('submit');
    await flushPromises();

    expect(wrapper.get('[data-composer-error]').text()).toBe('Demasiados comentarios seguidos.');
    expect(
      (wrapper.get('[data-comment-composer] textarea').element as HTMLTextAreaElement).value
    ).toBe('hola');
    wrapper.unmount();
  });

  it('sorts and loads more pages', async () => {
    const recent = page({
      comments: [comment({ id: 'c2', body: 'Más reciente' })],
      total: 2,
      hasMore: true,
    });
    const second = page({
      comments: [comment({ id: 'c3', body: 'Viejo' })],
      page: 2,
      total: 2,
      hasMore: false,
    });
    const listComments = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: recent })
      .mockResolvedValueOnce({ ok: true, data: second });
    const wrapper = mountSection(
      { initialPage: page({ hasMore: true, total: 2 }) },
      service({ listComments })
    );

    await wrapper.get('[data-sort-recent]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-sort-recent]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-comments-list]').text()).toContain('Más reciente');

    await wrapper.get('[data-load-more]').trigger('click');
    await flushPromises();
    expect(listComments).toHaveBeenLastCalledWith({
      slug: 'berserk',
      sort: 'recent',
      page: 2,
      commentId: null,
    });
    expect(wrapper.get('[data-comments-list]').text()).toContain('Viejo');
    expect(wrapper.find('[data-load-more]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shows load errors with a retry action', async () => {
    const listComments = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { message: 'Falló la red.' } })
      .mockResolvedValueOnce({ ok: true, data: page() });
    const wrapper = mountSection({}, service({ listComments }));
    await wrapper.get('[data-sort-recent]').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Falló la red.');

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Reintentar')!
      .trigger('click');
    await flushPromises();
    expect(wrapper.text()).not.toContain('Falló la red.');
    wrapper.unmount();
  });

  it('updates a reaction in place and surfaces reaction errors with dismiss', async () => {
    const wrapper = mountSection();
    await wrapper.get('[data-reaction="like"]').trigger('click');
    await flushPromises();
    expect(hoisted.service?.setReaction).toHaveBeenCalledWith('c1', 'like');
    expect(wrapper.get('[data-reaction="like"]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-reaction="like"]').text()).toContain('1');
    wrapper.unmount();

    const failing = mountSection(
      {},
      service({
        setReaction: vi
          .fn()
          .mockResolvedValue({ ok: false, error: { message: 'No se pudo guardar.' } }),
      })
    );
    await failing.get('[data-reaction="like"]').trigger('click');
    await flushPromises();
    expect(failing.get('[data-action-error]').text()).toContain('No se pudo guardar.');
    await failing
      .findAll('button')
      .find((button) => button.text() === 'Cerrar')!
      .trigger('click');
    expect(failing.find('[data-action-error]').exists()).toBe(false);
    failing.unmount();
  });

  it('replies inline, closes the form and keeps the reply in the thread', async () => {
    const wrapper = mountSection();
    await wrapper.get('[data-reply-toggle]').trigger('click');
    expect(wrapper.find('[data-reply-form]').exists()).toBe(true);

    await wrapper.get('[data-reply-form] textarea').setValue('Coincido');
    await wrapper.get('[data-reply-form] form').trigger('submit');
    await flushPromises();

    expect(hoisted.service?.createComment).toHaveBeenCalledWith({
      slug: 'berserk',
      body: 'Coincido',
      favoriteChapter: null,
      parentId: 'c1',
    });
    expect(wrapper.find('[data-reply-form]').exists()).toBe(false);
    expect(wrapper.get('[data-replies]').text()).toContain('Coincido');
    expect(wrapper.get('[data-comments-count]').text()).toBe('2 comentarios');
    wrapper.unmount();
  });

  it('keeps the reply form open with the error when reply submission fails', async () => {
    const wrapper = mountSection(
      {},
      service({
        createComment: vi
          .fn()
          .mockResolvedValue({ ok: false, error: { message: 'No pudimos publicar.' } }),
      })
    );
    await wrapper.get('[data-reply-toggle]').trigger('click');
    await wrapper.get('[data-reply-form] textarea').setValue('Coincido');
    await wrapper.get('[data-reply-form] form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[data-reply-form]').exists()).toBe(true);
    expect(wrapper.get('[data-reply-form]').text()).toContain('No pudimos publicar.');
    wrapper.unmount();
  });

  it('soft-deletes an own comment and decrements the count', async () => {
    const wrapper = mountSection();
    await wrapper.get('[data-delete-toggle]').trigger('click');
    await wrapper.get('[data-delete-confirm-yes]').trigger('click');
    await flushPromises();

    expect(hoisted.service?.deleteComment).toHaveBeenCalledWith('c1');
    expect(wrapper.get('[data-deleted-placeholder]').text()).toBe('[comentario eliminado]');
    expect(wrapper.get('[data-comments-count]').text()).toBe('0 comentarios');
    wrapper.unmount();
  });

  it('highlights and focuses the focused comment from the permalink', async () => {
    const wrapper = mountSection({ focusCommentId: 'c1' });
    const target = document.getElementById('comment-c1');
    expect(target?.classList.contains('comment-highlight')).toBe(true);
    expect(document.activeElement).toBe(target);
    wrapper.unmount();
  });
});
