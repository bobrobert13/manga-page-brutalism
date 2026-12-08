import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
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

  it('shows the reader count even with a single reader', () => {
    const wrapper = mount(ChatDock, {
      props: { mangaSlug: 'berserk', mangaTitle: 'Berserk' },
    });

    expect(wrapper.text()).toContain('1');
    expect(wrapper.text().toLowerCase()).toContain('leyendo');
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
    const send = vi.fn().mockResolvedValue(true);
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
});
