import { describe, expect, it, vi, beforeEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import type * as ConfigModule from '@/config/index.config';
import type { ChatChannel } from '../composables/useChatChannel';

const channelMock = {
  channel: 'manga:berserk',
  state: ref('connected'),
  messages: ref([]),
  readerCount: ref(1),
  isActive: ref(false),
  send: vi.fn(),
} as unknown as ChatChannel;

const useChatChannelMock = vi.fn(() => channelMock);

vi.mock('../composables/useChatChannel', () => ({
  useChatChannel: (...args: unknown[]) => useChatChannelMock(...(args as [])),
}));

vi.mock('@/composables/services/chat/useChatTokenService', () => ({
  useChatTokenService: () => ({ getToken: vi.fn() }),
}));

vi.mock('@/config/index.config', async () => {
  const actual = await vi.importActual<typeof ConfigModule>('@/config/index.config');
  return {
    ...actual,
    readChatUrl: () => globalThis.__CHAT_URL__ ?? '',
  };
});

const { default: ChatDock } = await import('./ChatDock.vue');

declare global {
  var __CHAT_URL__: string | undefined;
}

function resetChannel(overrides: Partial<Record<keyof ChatChannel, unknown>> = {}): void {
  Object.assign(channelMock as unknown as Record<string, unknown>, {
    state: ref('connected'),
    messages: ref([]),
    readerCount: ref(1),
    isActive: ref(false),
    ...overrides,
  });
}

describe('ChatDock', () => {
  beforeEach(() => {
    useChatChannelMock.mockClear();
    globalThis.__CHAT_URL__ = 'ws://test';
    resetChannel();
  });

  it('renders nothing when the chat URL is not configured', () => {
    globalThis.__CHAT_URL__ = '';

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    expect(wrapper.find('[data-chat-dock]').exists()).toBe(false);
    expect(useChatChannelMock).not.toHaveBeenCalled();
  });

  it('shows the reader count and why the room is closed with a single reader', () => {
    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    expect(wrapper.text()).toContain('1');
    expect(wrapper.text().toLowerCase()).toContain('falta 1');
    expect(wrapper.get('[data-chat-toggle]').attributes('title')).toContain('dos lectores');
  });

  it('announces when the room becomes available', async () => {
    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    expect(wrapper.get('[role="status"]').text()).toBe('');

    channelMock.isActive.value = true;
    channelMock.readerCount.value = 2;
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="status"]').text()).toContain('disponible');
  });

  it('keeps the conversation closed with one reader', () => {
    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    const toggle = wrapper.find('[data-chat-toggle]');
    expect(toggle.attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-chat-panel]').exists()).toBe(false);
  });

  it('opens the conversation once two readers are present', async () => {
    resetChannel({ readerCount: ref(2), isActive: ref(true) });

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    const toggle = wrapper.find('[data-chat-toggle]');
    expect(toggle.attributes('disabled')).toBeUndefined();

    await toggle.trigger('click');

    expect(wrapper.find('[data-chat-panel]').exists()).toBe(true);
    expect(toggle.attributes('aria-expanded')).toBe('true');
  });

  it('renders message text escaped, never as HTML', async () => {
    resetChannel({
      readerCount: ref(2),
      isActive: ref(true),
      messages: ref([
        {
          offset: 1,
          text: '<img src=x onerror=alert(1)>',
          author: { id: 'a', name: 'Alicia' },
          receivedAt: 0,
        },
      ]),
    });

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });
    await wrapper.find('[data-chat-toggle]').trigger('click');

    expect(wrapper.html()).toContain('&lt;img');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  it('sends on Enter and not on Shift+Enter', async () => {
    resetChannel({ readerCount: ref(2), isActive: ref(true) });
    const send = vi.fn().mockResolvedValue('sent');
    (channelMock as unknown as { send: typeof send }).send = send;

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });
    await wrapper.find('[data-chat-toggle]').trigger('click');

    const input = wrapper.find('[data-chat-input]');
    await input.setValue('hola');

    await input.trigger('keydown', { key: 'Enter', shiftKey: true });
    expect(send).not.toHaveBeenCalled();

    await input.trigger('keydown', { key: 'Enter' });
    expect(send).toHaveBeenCalledWith('hola');
  });

  it('disables input while the text exceeds the configured limit', async () => {
    resetChannel({ readerCount: ref(2), isActive: ref(true) });

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });
    await wrapper.find('[data-chat-toggle]').trigger('click');

    const input = wrapper.find('[data-chat-input]');
    await input.setValue('a'.repeat(600));

    expect(wrapper.find('[data-chat-send]').attributes('disabled')).toBeDefined();
  });

  it('disables sending while the channel is reconnecting', async () => {
    resetChannel({ readerCount: ref(2), isActive: ref(true), state: ref('reconnecting') });

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });
    await wrapper.find('[data-chat-toggle]').trigger('click');
    await wrapper.find('[data-chat-input]').setValue('hola');

    expect(wrapper.find('[data-chat-send]').attributes('disabled')).toBeDefined();
    expect(wrapper.text().toLowerCase()).toContain('reconectando');
  });

  it('shows feedback when a send fails', async () => {
    resetChannel({ readerCount: ref(2), isActive: ref(true) });
    const send = vi.fn().mockResolvedValue('failed');
    (channelMock as unknown as { send: typeof send }).send = send;

    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });
    await wrapper.find('[data-chat-toggle]').trigger('click');
    await wrapper.find('[data-chat-input]').setValue('hola');
    await wrapper.find('[data-chat-input]').trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(wrapper.text().toLowerCase()).toContain('no se envió');
    expect(wrapper.find<HTMLTextAreaElement>('[data-chat-input]').element.value).toBe('hola');
  });
});
