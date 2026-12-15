import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Comment } from '@/types/comments';
import CommentCard from './CommentCard.vue';

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 'c1',
    mangaSlug: 'berserk',
    parentId: null,
    author: { id: 'user_guts', name: 'Guts Black', avatarUrl: null },
    body: 'El eclipse es otro nivel.',
    deleted: false,
    favoriteChapter: '3',
    createdAt: '2026-12-14T11:30:00.000Z',
    reactions: [
      { type: 'like', count: 2 },
      { type: 'heart', count: 1 },
    ],
    myReaction: 'like',
    replies: [],
    ...overrides,
  };
}

function mountCard(props: Record<string, unknown> = {}) {
  return mount(CommentCard, {
    attachTo: document.body,
    props: {
      comment: comment(),
      viewerId: 'user_guts',
      loginUrl: '/login?redirect_url=%2Ftitulo%2Fberserk',
      mangaTitle: 'Berserk',
      shareOrigin: 'https://ink.test',
      ...props,
    },
  });
}

function setNavigator(key: 'clipboard' | 'share', value: unknown): void {
  Object.defineProperty(window.navigator, key, { configurable: true, value });
}

afterEach(() => {
  vi.useRealTimers();
  delete (window.navigator as unknown as Record<string, unknown>).clipboard;
  delete (window.navigator as unknown as Record<string, unknown>).share;
});

describe('CommentCard', () => {
  it('renders author, body, chapter and reaction counts', () => {
    const wrapper = mountCard();
    expect(wrapper.text()).toContain('Guts Black');
    expect(wrapper.text()).toContain('El eclipse es otro nivel.');
    expect(wrapper.get('[data-favorite-chapter]').text()).toContain('Cap. 3');
    expect(wrapper.get('[data-reaction="like"]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-reaction="heart"]').attributes('aria-pressed')).toBe('false');
    expect(wrapper.get('[data-reaction="like"]').text()).toContain('2');
    wrapper.unmount();
  });

  it('emits reactions with the comment id and disables while pending', async () => {
    const wrapper = mountCard();
    await wrapper.get('[data-reaction="heart"]').trigger('click');
    expect(wrapper.emitted('react')).toEqual([[{ id: 'c1', type: 'heart' }]]);

    await wrapper.setProps({ pendingIds: ['c1'] });
    expect(wrapper.get('[data-reaction="like"]').attributes('disabled')).toBeDefined();
    wrapper.unmount();
  });

  it('renders login links for guests instead of reaction buttons', () => {
    const wrapper = mountCard({ viewerId: null });
    expect(wrapper.find('button[data-reaction]').exists()).toBe(false);
    expect(wrapper.get('a[data-reaction="like"]').attributes('href')).toBe(
      '/login?redirect_url=%2Ftitulo%2Fberserk'
    );
    expect(wrapper.find('[data-delete-toggle]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('renders deleted placeholders without actions and keeps replies visible', () => {
    const wrapper = mountCard({
      comment: comment({
        deleted: true,
        author: null,
        body: '',
        favoriteChapter: null,
        replies: [comment({ id: 'r1', parentId: 'c1', body: 'sigue visible' })],
      }),
    });
    expect(wrapper.get('[data-deleted-placeholder]').text()).toBe('[comentario eliminado]');
    expect(
      wrapper.find('#comment-c1 > [data-comment-content] [data-reaction="like"]').exists()
    ).toBe(false);
    expect(wrapper.find('#comment-c1 > [data-comment-content] [data-share-toggle]').exists()).toBe(
      false
    );
    expect(wrapper.find('#comment-c1 > [data-comment-content] [data-reply-toggle]').exists()).toBe(
      false
    );
    expect(wrapper.text()).toContain('sigue visible');
    wrapper.unmount();
  });

  it('opens a reply composer and bubbles submit-reply with parent id', async () => {
    const wrapper = mountCard({ replyToId: 'c1', replyError: 'Falló.' });
    expect(wrapper.find('[data-reply-form]').exists()).toBe(true);
    expect(wrapper.get('[data-reply-form] textarea').element).toBe(document.activeElement);

    await wrapper.get('[data-reply-form] textarea').setValue('respuesta');
    await wrapper.get('[data-reply-form] form').trigger('submit');
    expect(wrapper.emitted('submit-reply')).toEqual([[{ parentId: 'c1', body: 'respuesta' }]]);

    await wrapper
      .findAll('[data-reply-form] button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');
    expect(wrapper.emitted('close-reply')).toHaveLength(1);
    expect(wrapper.get('[data-reply-toggle]').attributes('aria-expanded')).toBe('true');
    wrapper.unmount();
  });

  it('toggles the reply composer from the action button', async () => {
    const wrapper = mountCard();
    await wrapper.get('[data-reply-toggle]').trigger('click');
    expect(wrapper.emitted('open-reply')).toEqual([['c1']]);
    expect(wrapper.find('[data-reply-form]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shares through social links, native share and clipboard with feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator('clipboard', { writeText });
    setNavigator('share', share);

    vi.useFakeTimers();
    const wrapper = mountCard();
    await flushPromises();
    await wrapper.get('[data-share-toggle]').trigger('click');

    const panel = wrapper.get('[data-share-panel]');
    const href = panel.get('[data-share-target="x"]').attributes('href');
    expect(href).toContain('twitter.com/intent/tweet');
    expect(decodeURIComponent(href ?? '')).toContain('https://ink.test/titulo/berserk?comment=c1');
    expect(panel.get('[data-share-target="whatsapp"]').attributes('target')).toBe('_blank');

    await panel.get('[data-copy-link]').trigger('click');
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith('https://ink.test/titulo/berserk?comment=c1');
    expect(wrapper.get('[data-share-feedback]').text()).toBe('Enlace copiado');

    await panel.get('[data-native-share]').trigger('click');
    expect(share).toHaveBeenCalledWith({
      title: 'Berserk — Guts Black',
      text: '"El eclipse es otro nivel." — Guts Black en Berserk',
      url: 'https://ink.test/titulo/berserk?comment=c1',
    });

    vi.advanceTimersByTime(2100);
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-share-feedback]').text()).toBe('');
    wrapper.unmount();
  });

  it('reports clipboard failure without throwing', async () => {
    setNavigator('clipboard', { writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    const wrapper = mountCard();
    await wrapper.get('[data-share-toggle]').trigger('click');
    await wrapper.get('[data-copy-link]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-share-feedback]').text()).toBe('No se pudo copiar');
    wrapper.unmount();
  });

  it('asks for confirmation before emitting delete and allows cancelling', async () => {
    const wrapper = mountCard();
    await wrapper.get('[data-delete-toggle]').trigger('click');
    expect(wrapper.find('[data-delete-confirm]').exists()).toBe(true);

    await wrapper.get('[data-delete-confirm-no]').trigger('click');
    expect(wrapper.find('[data-delete-confirm]').exists()).toBe(false);
    expect(wrapper.emitted('delete')).toBeUndefined();

    await wrapper.get('[data-delete-toggle]').trigger('click');
    await wrapper.get('[data-delete-confirm-yes]').trigger('click');
    expect(wrapper.emitted('delete')).toEqual([['c1']]);
    wrapper.unmount();
  });

  it('renders nested replies without nested card chrome and re-emits their events', async () => {
    const reply = comment({
      id: 'r1',
      parentId: 'c1',
      author: { id: 'user_casca', name: 'Casca', avatarUrl: 'https://img.test/c.png' },
      body: 'Coincido.',
      favoriteChapter: null,
    });
    const wrapper = mountCard({ comment: comment({ replies: [reply] }) });

    expect(wrapper.get('[data-replies]').text()).toContain('Coincido.');
    expect(wrapper.get('[data-replies]').attributes('aria-label')).toBe('Respuestas');
    expect(wrapper.get('[data-replies] img').attributes('src')).toBe('https://img.test/c.png');
    expect(wrapper.get('[data-comment-id="c1"]').attributes('data-comment-variant')).toBe('root');
    const replyCard = wrapper.get('[data-comment-id="r1"]');
    expect(replyCard.attributes('data-comment-variant')).toBe('reply');
    expect(replyCard.classes()).not.toContain('brutal-border');

    await replyCard.get('[data-reaction="heart"]').trigger('click');
    expect(wrapper.emitted('react')?.[0]).toEqual([{ id: 'r1', type: 'heart' }]);
    expect(replyCard.find('[data-reply-toggle]').exists()).toBe(false);
    wrapper.unmount();
  });
});
