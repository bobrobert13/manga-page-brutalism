import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { CommentNotification } from '@/types/comments';

const state = vi.hoisted(() => ({
  items: null as unknown,
  unreadCount: null as unknown,
  open: null as unknown,
  loading: null as unknown,
  error: null as unknown,
  markRead: null as unknown,
  markAllRead: null as unknown,
  togglePanel: null as unknown,
  closePanel: null as unknown,
}));

vi.mock('../composables/useNotificationCenter', () => ({
  useNotificationCenter: () => ({
    items: state.items,
    unreadCount: state.unreadCount,
    open: state.open,
    loading: state.loading,
    error: state.error,
    connected: ref(false),
    markRead: state.markRead,
    markAllRead: state.markAllRead,
    togglePanel: state.togglePanel,
    closePanel: state.closePanel,
    load: vi.fn(),
  }),
}));

import NotificationsBell from './NotificationsBell.vue';

const ITEM: CommentNotification = {
  id: 'n1',
  type: 'reply',
  actorName: 'Casca',
  actorAvatarUrl: null,
  mangaSlug: 'berserk',
  commentId: 'c9',
  reaction: null,
  excerpt: 'Coincido con vos',
  createdAt: '2026-12-14T11:30:00.000Z',
  read: false,
};

function mountBell() {
  return mount(NotificationsBell, {
    attachTo: document.body,
    props: { userId: 'user_1' },
  });
}

beforeEach(() => {
  state.items = ref([ITEM]);
  state.unreadCount = ref(1);
  state.open = ref(false);
  state.loading = ref(false);
  state.error = ref('');
  state.markRead = vi.fn().mockResolvedValue(undefined);
  state.markAllRead = vi.fn().mockResolvedValue(undefined);
  state.togglePanel = vi.fn();
  state.closePanel = vi.fn();
});

describe('NotificationsBell', () => {
  it('shows the trigger label and counts unread notifications in the badge', async () => {
    const wrapper = mountBell();
    expect(wrapper.get('[data-notifications-trigger]').attributes('aria-label')).toBe(
      'Notificaciones (1 sin leer)'
    );
    expect(wrapper.get('[data-unread-badge]').text()).toBe('1');

    (state.unreadCount as { value: number }).value = 12;
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-unread-badge]').text()).toBe('9+');

    (state.unreadCount as { value: number }).value = 0;
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-unread-badge]').exists()).toBe(false);
    expect(wrapper.get('[data-notifications-trigger]').attributes('aria-label')).toBe(
      'Notificaciones'
    );
    wrapper.unmount();
  });

  it('toggles the panel and renders unread notifications linking to the comment', async () => {
    const wrapper = mountBell();
    await wrapper.get('[data-notifications-trigger]').trigger('click');
    expect(state.togglePanel).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-notifications-panel]').exists()).toBe(false);

    (state.open as { value: boolean }).value = true;
    await wrapper.vm.$nextTick();
    await flushPromises();

    const panel = wrapper.get('[data-notifications-panel]');
    expect(panel.text()).toContain('Casca respondió a tu comentario');
    expect(panel.text()).toContain('Sin leer');
    expect(panel.text()).toContain('“Coincido con vos”');

    const link = panel.get('[data-notification-id="n1"]');
    expect(link.attributes('href')).toBe('/titulo/berserk?comment=c9');
    await link.trigger('click', { button: 0 });
    await flushPromises();
    expect(state.markRead).toHaveBeenCalledWith(ITEM);
    wrapper.unmount();
  });

  it('keeps default anchor navigation for modified clicks while marking read', async () => {
    (state.open as { value: boolean }).value = true;
    const wrapper = mountBell();
    await flushPromises();
    const link = wrapper.get('[data-notification-id="n1"]');
    await link.trigger('click', { ctrlKey: true, button: 0 });
    expect(state.markRead).toHaveBeenCalledWith(ITEM);
    wrapper.unmount();
  });

  it('marks all as read, closes with the button, Escape and outside clicks', async () => {
    (state.unreadCount as { value: number }).value = 2;
    (state.open as { value: boolean }).value = true;
    const wrapper = mountBell();
    await flushPromises();

    await wrapper.get('[data-mark-all]').trigger('click');
    expect(state.markAllRead).toHaveBeenCalledTimes(1);

    await wrapper.get('[data-notifications-close]').trigger('click');
    expect(state.closePanel).toHaveBeenCalledTimes(1);

    (state.open as { value: boolean }).value = false;
    await wrapper.vm.$nextTick();
    (state.open as { value: boolean }).value = true;
    await wrapper.vm.$nextTick();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(state.closePanel).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(wrapper.get('[data-notifications-trigger]').element);

    (state.open as { value: boolean }).value = false;
    await wrapper.vm.$nextTick();
    (state.open as { value: boolean }).value = true;
    await wrapper.vm.$nextTick();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(state.closePanel).toHaveBeenCalledTimes(3);
    wrapper.unmount();
  });

  it('disables mark-all when clean and shows loading, empty and error states', async () => {
    (state.unreadCount as { value: number }).value = 0;
    (state.open as { value: boolean }).value = true;
    (state.items as { value: CommentNotification[] }).value = [];
    (state.loading as { value: boolean }).value = true;
    const wrapper = mountBell();
    await flushPromises();

    expect(wrapper.get('[data-mark-all]').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Cargando avisos…');

    (state.loading as { value: boolean }).value = false;
    (state.error as { value: string }).value = 'No pudimos cargar.';
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('No pudimos cargar.');
    expect(wrapper.text()).toContain('No tenés avisos por ahora.');
    wrapper.unmount();
  });

  it('ignores unrelated keys and inside clicks while open', async () => {
    (state.open as { value: boolean }).value = true;
    const wrapper = mountBell();
    await flushPromises();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    wrapper
      .get('[data-notifications-panel]')
      .element.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(state.closePanel).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
