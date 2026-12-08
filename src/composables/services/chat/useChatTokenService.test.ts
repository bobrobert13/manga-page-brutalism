import { describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { useChatTokenService } from './useChatTokenService';

function clientReturning(data: unknown) {
  return { get: vi.fn().mockResolvedValue({ data }) };
}

describe('useChatTokenService', () => {
  it('requests the token endpoint and returns the token', async () => {
    const client = clientReturning({ token: 'abc.def.ghi', expiresAt: 123 });

    const result = await useChatTokenService({ client }).getToken();

    expect(client.get).toHaveBeenCalledWith(
      '/chat/token',
      expect.objectContaining({ signal: undefined, headers: {} })
    );
    expect(result).toEqual({ ok: true, data: { token: 'abc.def.ghi', expiresAt: 123 } });
  });

  it('rejects a payload without a usable token', async () => {
    const client = clientReturning({ token: '' });

    const result = await useChatTokenService({ client }).getToken();

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('validation');
  });

  it('normalizes transport failures into a ServiceError', async () => {
    const client = {
      get: vi
        .fn()
        .mockRejectedValue(Object.assign(new AxiosError('boom'), { code: 'ECONNABORTED' })),
    };

    const result = await useChatTokenService({ client }).getToken();

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('timeout');
    expect(result.error.retryable).toBe(true);
  });
});
