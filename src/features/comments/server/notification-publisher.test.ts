import { describe, expect, it, vi } from 'vitest';
import { createNotificationPublisher } from './notification-publisher';

const delivery = { userId: 'user_42', commentId: 'c1', type: 'reply' as const };

describe('notification publisher', () => {
  it('publishes to the private user channel through the Centrifugo HTTP API', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    const publisher = createNotificationPublisher({
      apiUrl: 'http://centrifugo:8000',
      apiKey: 'secret-key',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await publisher.publish(delivery);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://centrifugo:8000/api');
    expect((init.headers as Record<string, string>)['X-API-Key']).toBe('secret-key');
    expect(JSON.parse(String(init.body))).toEqual({
      method: 'publish',
      params: { channel: 'notifications:user_42', data: { type: 'reply', commentId: 'c1' } },
    });
  });

  it('accepts an api URL that already ends in /api', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}'));
    const publisher = createNotificationPublisher({
      apiUrl: 'http://centrifugo:8000/api/',
      apiKey: 'key',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await publisher.publish(delivery);

    expect(fetchImpl.mock.calls[0][0]).toBe('http://centrifugo:8000/api');
  });

  it('does nothing when not configured and never throws on network failure', async () => {
    const unconfigured = vi.fn();
    await createNotificationPublisher({
      apiUrl: '',
      apiKey: '',
      fetchImpl: unconfigured as unknown as typeof fetch,
    }).publish(delivery);
    expect(unconfigured).not.toHaveBeenCalled();

    const failing = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(
      createNotificationPublisher({
        apiUrl: 'http://centrifugo:8000',
        apiKey: 'key',
        fetchImpl: failing as unknown as typeof fetch,
      }).publish(delivery)
    ).resolves.toBeUndefined();
  });
});
