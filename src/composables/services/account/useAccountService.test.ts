import type { APIContext } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import { useAccountService, type AccountServiceOptions } from './useAccountService';

const context = {} as APIContext;

function user(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user_123',
    username: 'guts_reader',
    firstName: 'Guts',
    lastName: 'Reader',
    primaryEmailAddressId: 'email_primary',
    emailAddresses: [
      { id: 'email_secondary', emailAddress: 'secondary@example.test' },
      { id: 'email_primary', emailAddress: 'primary@example.test' },
    ],
    imageUrl: 'https://images.test/user.png',
    createdAt: 1_700_000_000_000,
    ...overrides,
  };
}

function setup(
  getUser: NonNullable<AccountServiceOptions['getUser']>,
  updateUser?: NonNullable<AccountServiceOptions['updateUser']>
) {
  return useAccountService(context, { getUser, updateUser });
}

describe('useAccountService', () => {
  it('loads and maps the requested profile', async () => {
    const getUser = vi.fn().mockResolvedValue(user());

    const result = await setup(getUser).getProfile('user_123');

    expect(getUser).toHaveBeenCalledWith('user_123');
    expect(result).toEqual({
      ok: true,
      data: {
        id: 'user_123',
        username: 'guts_reader',
        firstName: 'Guts',
        lastName: 'Reader',
        primaryEmail: 'primary@example.test',
        imageUrl: 'https://images.test/user.png',
        createdAt: 1_700_000_000_000,
      },
    });
  });

  it('falls back to the first email when the primary id is unavailable', async () => {
    const getUser = vi.fn().mockResolvedValue(user({ primaryEmailAddressId: 'missing' }));

    const result = await setup(getUser).getProfile('user_123');

    expect(result.ok && result.data.primaryEmail).toBe('secondary@example.test');
  });

  it('returns a null email for a user without addresses', async () => {
    const getUser = vi
      .fn()
      .mockResolvedValue(user({ primaryEmailAddressId: null, emailAddresses: [] }));

    const result = await setup(getUser).getProfile('user_123');

    expect(result.ok && result.data.primaryEmail).toBeNull();
  });

  it('normalizes provider failures without leaking their details', async () => {
    const getUser = vi.fn().mockRejectedValue(new Error('private Clerk failure'));

    const result = await setup(getUser).getProfile('user_123');

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'unavailable',
        message: 'No pudimos cargar tu perfil.',
        status: undefined,
        retryable: true,
      },
    });
  });

  it('normalizes and saves a username through Clerk', async () => {
    const getUser = vi.fn();
    const updateUser = vi.fn().mockResolvedValue(user({ username: 'guts_01' }));

    const result = await setup(getUser, updateUser).setUsername('user_123', '  Guts_01 ');

    expect(updateUser).toHaveBeenCalledWith('user_123', { username: 'guts_01' });
    expect(getUser).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: true,
      data: {
        id: 'user_123',
        username: 'guts_01',
        firstName: 'Guts',
        lastName: 'Reader',
        primaryEmail: 'primary@example.test',
        imageUrl: 'https://images.test/user.png',
        createdAt: 1_700_000_000_000,
      },
    });
  });

  it.each([undefined, 42, '', '   ', 'con espacios', '-inicio'])(
    'rejects invalid username input %p before calling Clerk',
    async (raw) => {
      const updateUser = vi.fn();
      const result = await setup(vi.fn(), updateUser).setUsername('user_123', raw);

      expect(updateUser).not.toHaveBeenCalled();
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('invalid_username');
        expect(result.error.status).toBe(400);
      }
    }
  );

  it('reports empty username with a specific message', async () => {
    const result = await setup(vi.fn(), vi.fn()).setUsername('user_123', '   ');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain('Escribí');
  });

  it('maps Clerk username errors to domain errors', async () => {
    const taken = vi.fn().mockRejectedValue({
      status: 422,
      errors: [{ code: 'form_identifier_exists__username', message: 'taken' }],
    });
    const takenResult = await setup(vi.fn(), taken).setUsername('user_123', 'guts');
    expect(takenResult.ok).toBe(false);
    if (!takenResult.ok) {
      expect(takenResult.error.code).toBe('username_taken');
      expect(takenResult.error.status).toBe(409);
      expect(takenResult.error.message).toBe('Ese nombre de usuario ya está en uso.');
    }

    const invalid = vi.fn().mockRejectedValue({ code: 'form_username_invalid_length' });
    const invalidResult = await setup(vi.fn(), invalid).setUsername('user_123', 'guts');
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.error.code).toBe('invalid_username');
      expect(invalidResult.error.status).toBe(400);
    }

    const rateLimited = vi.fn().mockRejectedValue({ status: 429 });
    const rateResult = await setup(vi.fn(), rateLimited).setUsername('user_123', 'guts');
    expect(rateResult.ok).toBe(false);
    if (!rateResult.ok) {
      expect(rateResult.error.code).toBe('unavailable');
      expect(rateResult.error.status).toBe(429);
      expect(rateResult.error.retryable).toBe(true);
    }

    const failure = vi.fn().mockRejectedValue(new Error('private Clerk failure'));
    const failed = await setup(vi.fn(), failure).setUsername('user_123', 'guts');
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.error.code).toBe('unavailable');
      expect(failed.error.message).toBe('No pudimos guardar tu nombre de usuario.');
      expect(failed.error.retryable).toBe(true);
    }
  });
});
