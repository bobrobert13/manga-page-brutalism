import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import type { NotificationsService } from '@/composables/services/comments/useNotificationsService';
import type { CommentNotification } from '@/types/comments';
import {
  useNotificationCenter,
  type NotificationClientPort,
  type NotificationSubscriptionPort,
} from './useNotificationCenter';

const NOTIFICATION: CommentNotification = {
  id: 'n1',
  type: 'reply',
  actorName: 'Casca',
  actorAvatarUrl: null,
  mangaSlug: 'berserk',
  commentId: 'c1',
  reaction: null,
  excerpt: 'respuesta',
  createdAt: '2026-01-01T00:00:00.000Z',
  read: false,
};

const centrifugeState = vi.hoisted(() => ({
  instances: [] as { url: string; options: Record<string, unknown>; client: unknown }[],
}));

vi.mock('centrifuge', () => ({
  Centrifuge: class FakeCentrifuge {
    sub = { on: vi.fn(), subscribe: vi.fn(), unsubscribe: vi.fn() };
    newSubscription = vi.fn().mockReturnValue(this.sub);
    connect = vi.fn();
    disconnect = vi.fn();
    removeSubscription = vi.fn();
    constructor(url: string, options: Record<string, unknown>) {
      centrifugeState.instances.push({ url, options, client: this });
    }
  },
}));

function service(overrides: Partial<NotificationsService> = {}): NotificationsService {
  return {
    list: vi.fn().mockResolvedValue({ ok: true, data: { items: [NOTIFICATION], unreadCount: 1 } }),
    markRead: vi.fn().mockResolvedValue({ ok: true, data: { updated: 1, unreadCount: 0 } }),
    getSubscriptionToken: vi.fn().mockResolvedValue({
      ok: true,
      data: { token: 'sub.jwt', channel: 'notifications:u1', expiresAt: 10 },
    }),
    ...overrides,
  };
}

async function flush(): Promise<void> {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
  await nextTick();
}

function createSubscription() {
  const handlers = new Map<string, ((ctx: unknown) => void)[]>();
  const sub: NotificationSubscriptionPort = {
    on: (event, handler) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
    },
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  };
  const emit = (event: string) => {
    for (const handler of handlers.get(event) ?? []) handler({});
  };
  return { sub, emit };
}

function createClient(sub: NotificationSubscriptionPort): NotificationClientPort {
  return {
    connect: vi.fn(),
    disconnect: vi.fn(),
    newSubscription: vi.fn().mockReturnValue(sub),
    removeSubscription: vi.fn(),
  };
}

describe('useNotificationCenter', () => {
  it('loads notifications on mount and exposes errors', async () => {
    const okService = service();
    const mounted = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: okService })
    );
    await flush();

    expect(mounted.result.items.value).toHaveLength(1);
    expect(mounted.result.unreadCount.value).toBe(1);
    expect(mounted.result.loading.value).toBe(false);

    const failing = service({
      list: vi.fn().mockResolvedValue({ ok: false, error: { message: 'Sin conexión.' } }),
    });
    const failed = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: failing })
    );
    await flush();
    expect(failed.result.error.value).toBe('Sin conexión.');
  });

  it('marks one notification read optimistically and reconciles the count', async () => {
    const markRead = vi.fn().mockResolvedValue({ ok: true, data: { updated: 1, unreadCount: 0 } });
    const api = service({ markRead });
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();

    await result.markRead(result.items.value[0]);
    expect(markRead).toHaveBeenCalledWith({ id: 'n1' });
    expect(result.items.value[0].read).toBe(true);
    expect(result.unreadCount.value).toBe(0);

    await result.markRead(result.items.value[0]);
    expect(markRead).toHaveBeenCalledTimes(1);
  });

  it('reloads when marking read fails', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: { items: [{ ...NOTIFICATION }], unreadCount: 1 } })
      .mockResolvedValueOnce({ ok: true, data: { items: [{ ...NOTIFICATION }], unreadCount: 1 } });
    const api = service({
      list,
      markRead: vi.fn().mockResolvedValue({ ok: false, error: { message: 'Error al leer.' } }),
    });
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();

    await result.markRead(result.items.value[0]);
    expect(list).toHaveBeenCalledTimes(2);
    expect(result.error.value).toBe('Error al leer.');
    expect(result.items.value[0].read).toBe(false);
  });

  it('marks all as read and ignores repeated calls when clean', async () => {
    const markRead = vi.fn().mockResolvedValue({ ok: true, data: { updated: 1, unreadCount: 0 } });
    const api = service({ markRead });
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();

    await result.markAllRead();
    expect(markRead).toHaveBeenCalledWith({ all: true });
    expect(result.items.value[0].read).toBe(true);
    expect(result.unreadCount.value).toBe(0);

    await result.markAllRead();
    expect(markRead).toHaveBeenCalledTimes(1);
  });

  it('reports mark-all failures without clearing unread count', async () => {
    const api = service({
      markRead: vi.fn().mockResolvedValue({ ok: false, error: { message: 'No se pudo.' } }),
    });
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();

    await result.markAllRead();
    expect(result.error.value).toBe('No se pudo.');
    expect(result.unreadCount.value).toBe(1);
  });

  it('opens, refreshes and closes the panel', async () => {
    const list = vi.fn().mockResolvedValue({ ok: true, data: { items: [], unreadCount: 0 } });
    const api = service({ list });
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();
    expect(list).toHaveBeenCalledTimes(1);

    result.togglePanel();
    await flush();
    expect(result.open.value).toBe(true);
    expect(list).toHaveBeenCalledTimes(2);

    result.closePanel();
    expect(result.open.value).toBe(false);
  });

  it('connects to Centrifugo, refreshes on publication and cleans up on unmount', async () => {
    const created = createSubscription();
    const client = createClient(created.sub);
    const createClientMock = vi.fn().mockResolvedValue(client);
    const api = service();
    const getConnectionToken = vi.fn().mockResolvedValue({ ok: true, data: { token: 'conn.jwt' } });
    const { result, wrapper } = mountComposable(() =>
      useNotificationCenter({
        userId: 'u1',
        url: 'ws://centrifugo',
        service: api,
        getConnectionToken,
        createClient: createClientMock,
      })
    );
    await flush();
    await flush();

    expect(createClientMock).toHaveBeenCalledWith('ws://centrifugo', 'conn.jwt');
    expect(client.newSubscription).toHaveBeenCalledWith('notifications:u1', 'sub.jwt');
    expect(created.sub.subscribe).toHaveBeenCalled();
    expect(client.connect).toHaveBeenCalled();

    created.emit('subscribed');
    expect(result.connected.value).toBe(true);
    created.emit('unsubscribed');
    expect(result.connected.value).toBe(false);

    const callsBefore = (api.list as ReturnType<typeof vi.fn>).mock.calls.length;
    created.emit('publication');
    await flush();
    expect((api.list as ReturnType<typeof vi.fn>).mock.calls.length).toBe(callsBefore + 1);

    wrapper.unmount();
    expect(created.sub.unsubscribe).toHaveBeenCalled();
    expect(client.removeSubscription).toHaveBeenCalledWith(created.sub);
    expect(client.disconnect).toHaveBeenCalled();
  });

  it('uses the real Centrifuge adapter and refreshes its connection token', async () => {
    centrifugeState.instances = [];
    const getConnectionToken = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: { token: 'conn-1' } })
      .mockResolvedValueOnce({ ok: true, data: { token: 'conn-2' } })
      .mockResolvedValueOnce({ ok: false, error: { message: 'no' } });
    const { wrapper } = mountComposable(() =>
      useNotificationCenter({
        userId: 'u1',
        url: 'ws://centrifugo',
        service: service(),
        getConnectionToken,
      })
    );
    await flush();
    await vi.waitFor(() => {
      expect(centrifugeState.instances).toHaveLength(1);
    });

    const instance = centrifugeState.instances[0];
    expect(instance.url).toBe('ws://centrifugo');
    expect(instance.options.token).toBe('conn-1');
    const refresh = instance.options.getToken as () => Promise<string>;
    await expect(refresh()).resolves.toBe('conn-2');
    await expect(refresh()).rejects.toThrow('No se pudo renovar la sesión.');
    wrapper.unmount();
  });

  it('skips realtime when tokens fail, the client throws, or the URL is empty', async () => {
    const createClient = vi.fn();
    const noToken = service({
      getSubscriptionToken: vi.fn().mockResolvedValue({ ok: false, error: { message: 'no' } }),
    });
    mountComposable(() =>
      useNotificationCenter({
        userId: 'u1',
        url: 'ws://x',
        service: noToken,
        getConnectionToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't' } }),
        createClient,
      })
    );
    await flush();
    expect(createClient).not.toHaveBeenCalled();

    const noConnection = service();
    mountComposable(() =>
      useNotificationCenter({
        userId: 'u1',
        url: 'ws://x',
        service: noConnection,
        getConnectionToken: vi.fn().mockResolvedValue({ ok: false, error: { message: 'no' } }),
        createClient,
      })
    );
    await flush();
    expect(createClient).not.toHaveBeenCalled();

    mountComposable(() =>
      useNotificationCenter({
        userId: 'u1',
        url: 'ws://x',
        service: service(),
        getConnectionToken: vi.fn().mockResolvedValue({ ok: true, data: { token: 't' } }),
        createClient: vi.fn().mockRejectedValue(new Error('boom')),
      })
    );
    await flush();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('uses HTTP-only mode when the Centrifugo URL is empty', async () => {
    const api = service();
    const { result } = mountComposable(() =>
      useNotificationCenter({ userId: 'u1', url: '', service: api })
    );
    await flush();
    expect(result.items.value).toHaveLength(1);
    expect(result.connected.value).toBe(false);
  });
});
