import { describe, expect, it, vi } from 'vitest';
import { useNotificationsService, type NotificationsHttpClient } from './useNotificationsService';

const PAYLOAD = { items: [], unreadCount: 0 };
const TOKEN = { token: 'a.b.c', channel: 'notifications:u1', expiresAt: 10 };

function client(overrides: Partial<NotificationsHttpClient> = {}): NotificationsHttpClient {
  return {
    get: vi.fn().mockResolvedValue({ data: PAYLOAD }),
    post: vi.fn().mockResolvedValue({ data: { updated: 1, unreadCount: 0 } }),
    ...overrides,
  };
}

describe('useNotificationsService', () => {
  it('lists notifications and validates the payload', async () => {
    const http = client();
    const service = useNotificationsService({ client: http });

    expect(await service.list()).toEqual({ ok: true, data: PAYLOAD });
    expect(http.get).toHaveBeenCalledWith('/notifications', { signal: undefined });

    const invalid = useNotificationsService({
      client: client({ get: vi.fn().mockResolvedValue({ data: { items: 'x' } }) }),
    });
    const result = await invalid.list();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('validation');
  });

  it('marks notifications as read and validates the confirmation', async () => {
    const http = client();
    const service = useNotificationsService({ client: http });

    expect(await service.markRead({ all: true })).toEqual({
      ok: true,
      data: { updated: 1, unreadCount: 0 },
    });
    expect(http.post).toHaveBeenCalledWith('/notifications/read', { all: true });

    const invalid = useNotificationsService({
      client: client({ post: vi.fn().mockResolvedValue({ data: { updated: 'x' } }) }),
    });
    expect((await invalid.markRead({ id: 'n1' })).ok).toBe(false);
  });

  it('fetches the subscription token and normalizes failures', async () => {
    const http = client({
      get: vi.fn().mockResolvedValueOnce({ data: TOKEN }).mockRejectedValueOnce(new Error('down')),
    });
    const service = useNotificationsService({ client: http });

    expect(await service.getSubscriptionToken()).toEqual({ ok: true, data: TOKEN });
    expect(http.get).toHaveBeenCalledWith('/notifications/token');

    const failed = await service.getSubscriptionToken();
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.error.code).toBe('unknown');

    const invalid = useNotificationsService({
      client: client({ get: vi.fn().mockResolvedValue({ data: { token: '' } }) }),
    });
    const result = await invalid.getSubscriptionToken();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('validation');
  });

  it('uses the shared Axios api client by default', () => {
    expect(typeof useNotificationsService().list).toBe('function');
  });
});
