import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { CHAT_CONFIG } from '@/config/index.config';
import { useChatChannel } from './useChatChannel';
import type { ChatClientPort, ChatSubscriptionPort } from './useChatChannel';

/** Subscription falsa: registra handlers y permite disparar eventos. */
function createSubscription() {
  const handlers = new Map<string, ((ctx: unknown) => void)[]>();

  const sub: ChatSubscriptionPort = {
    on(event, handler) {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
    },
    subscribe: vi.fn(),
    publish: vi.fn().mockResolvedValue(undefined),
    history: vi.fn().mockResolvedValue({ publications: [] }),
    presenceStats: vi.fn().mockResolvedValue({ numUsers: 1, numClients: 1 }),
  };

  function emit(event: string, ctx: unknown): void {
    for (const handler of handlers.get(event) ?? []) handler(ctx);
  }

  return { sub, emit, handlers };
}

function createClient(sub: ChatSubscriptionPort) {
  const client: ChatClientPort = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    getSubscription: vi.fn().mockReturnValue(null),
    newSubscription: vi.fn().mockReturnValue(sub),
    removeSubscription: vi.fn(),
  };

  return client;
}

function mountChannel(options: Parameters<typeof useChatChannel>[0]): {
  result: ReturnType<typeof useChatChannel>;
  unmount: () => void;
} {
  let result: ReturnType<typeof useChatChannel> | undefined;

  const wrapper = mount(
    defineComponent({
      setup() {
        result = useChatChannel(options);
        return () => h('div');
      },
    })
  );

  return {
    result: result!,
    unmount: () => wrapper.unmount(),
  };
}

async function flush(): Promise<void> {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
}

describe('useChatChannel', () => {
  let created: ReturnType<typeof createSubscription>;
  let client: ChatClientPort;

  beforeEach(() => {
    created = createSubscription();
    client = createClient(created.sub);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays disabled and never connects when the URL is empty', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: '',
      getToken: vi.fn(),
      createClient: () => client,
    });

    await flush();

    expect(result.state.value).toBe('disabled');
    expect(client.connect).not.toHaveBeenCalled();
  });

  it('subscribes once to the manga channel', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });

    await flush();

    expect(result.channel).toBe('manga:berserk');
    expect(client.newSubscription).toHaveBeenCalledTimes(1);
    expect(client.newSubscription).toHaveBeenCalledWith('manga:berserk');
    expect(created.sub.subscribe).toHaveBeenCalledTimes(1);
    expect(client.connect).toHaveBeenCalledTimes(1);
  });

  it('adds live publications and dedupes by offset', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.emit('publication', {
      offset: 2,
      data: { text: 'hola' },
      info: { user: 'alice', connInfo: { name: 'Alicia' } },
    });
    created.emit('publication', {
      offset: 2,
      data: { text: 'duplicado' },
      info: { user: 'alice', connInfo: { name: 'Alicia' } },
    });
    await flush();

    expect(result.messages.value).toHaveLength(1);
    expect(result.messages.value[0]).toMatchObject({ offset: 2, text: 'hola' });
  });

  it('loads history only when the subscription was not recovering', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.sub.history = vi.fn().mockResolvedValue({
      publications: [
        {
          offset: 1,
          data: { text: 'viejo' },
          info: { user: 'bob', connInfo: { name: 'Bruno' } },
        },
      ],
    });

    created.emit('subscribed', { wasRecovering: false, recovered: false });
    await flush();

    expect(created.sub.history).toHaveBeenCalledWith({
      limit: CHAT_CONFIG.historyLimit,
      reverse: true,
    });
    expect(result.messages.value).toHaveLength(1);
    expect(result.messages.value[0].text).toBe('viejo');
  });

  it('skips the history fetch when the subscription recovered', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.emit('subscribed', { wasRecovering: true, recovered: true });
    await flush();

    expect(created.sub.history).not.toHaveBeenCalled();
    expect(result.messages.value).toEqual([]);
  });

  it('tracks the reader count from presence and join/leave events', async () => {
    vi.useFakeTimers();
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.sub.presenceStats = vi.fn().mockResolvedValue({ numUsers: 2, numClients: 3 });
    created.emit('subscribed', { wasRecovering: false, recovered: false });
    await vi.advanceTimersByTimeAsync(CHAT_CONFIG.presenceRefreshMs + 10);

    expect(result.readerCount.value).toBe(2);
    expect(result.isActive.value).toBe(true);
  });

  it('keeps the conversation closed with a single reader in the room', async () => {
    vi.useFakeTimers();
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.sub.presenceStats = vi.fn().mockResolvedValue({ numUsers: 1, numClients: 1 });
    created.emit('subscribed', { wasRecovering: false, recovered: false });
    await vi.advanceTimersByTimeAsync(CHAT_CONFIG.presenceRefreshMs + 10);

    expect(result.readerCount.value).toBe(1);
    expect(result.isActive.value).toBe(false);
  });

  it('throttles a second send inside the window', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    const first = await result.send('hola');
    const second = await result.send('otra vez');

    expect(first).toBe('sent');
    expect(second).toBe('throttled');
    expect(created.sub.publish).toHaveBeenCalledTimes(1);
  });

  it('reports a failed publish instead of swallowing it', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    created.sub.publish = vi.fn().mockRejectedValue(new Error('offline'));

    expect(await result.send('hola')).toBe('failed');
  });

  it('refuses to send empty text', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    expect(await result.send('   ')).toBe('invalid');
    expect(created.sub.publish).not.toHaveBeenCalled();
  });

  it('disconnects and removes the subscription on unmount', async () => {
    const { unmount } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't', expiresAt: 0 } }),
      createClient: () => client,
    });
    await flush();

    unmount();

    expect(client.disconnect).toHaveBeenCalled();
    expect(client.removeSubscription).toHaveBeenCalledWith(created.sub);
  });

  it('reports an error state when the token cannot be obtained', async () => {
    const { result } = mountChannel({
      mangaSlug: 'berserk',
      url: 'ws://test',
      getToken: vi.fn().mockResolvedValue({ ok: false, error: { code: 'unauthorized' } }),
      createClient: () => client,
    });
    await flush();

    expect(result.state.value).toBe('error');
    expect(client.connect).not.toHaveBeenCalled();
  });
});
