import { describe, expect, it, vi, beforeEach } from 'vitest';

const getProfile = vi.fn();

vi.mock('@/composables/services/account/useAccountService', () => ({
  useAccountService: () => ({ getProfile }),
}));

vi.mock('astro:env/server', () => ({
  get CENTRIFUGO_TOKEN_SECRET() {
    return process.env.TEST_CENTRIFUGO_SECRET ?? '';
  },
}));

const { GET } = await import('./token');

const PROFILE = {
  id: 'user_42',
  firstName: 'Bruno',
  lastName: 'Díaz',
  primaryEmail: null,
  imageUrl: '',
  createdAt: 0,
};

type Handler = typeof GET;

function call(userId: string | null, overrides: Record<string, unknown> = {}) {
  const locals = {
    auth: () => ({ userId }),
    ...overrides,
  };

  return (GET as Handler)({ locals } as never);
}

describe('GET /api/chat/token', () => {
  beforeEach(() => {
    getProfile.mockReset();
    process.env.TEST_CENTRIFUGO_SECRET = 'unit-test-secret';
  });

  it('rejects a request without session', async () => {
    const response = await call(null);

    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('returns a token with no-store caching for a signed-in reader', async () => {
    getProfile.mockResolvedValue({ ok: true, data: PROFILE });

    const response = await call('user_42');
    const body = (await response.json()) as { token: string; expiresAt: number };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(typeof body.token).toBe('string');
    expect(body.token.split('.')).toHaveLength(3);
  });

  it('degrades to an anonymous name when the Clerk profile fails', async () => {
    getProfile.mockResolvedValue({ ok: false, error: { code: 'unavailable' } });

    const response = await call('user_42');

    expect(response.status).toBe(200);
  });

  it('answers 503 without leaking the secret when the secret is missing', async () => {
    process.env.TEST_CENTRIFUGO_SECRET = '';
    getProfile.mockResolvedValue({ ok: true, data: PROFILE });

    const response = await call('user_42');
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(text).not.toContain('unit-test-secret');
  });
});
