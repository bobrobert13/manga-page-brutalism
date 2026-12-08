import { describe, expect, it, vi } from 'vitest';
import type { AccountServiceContext } from './useAccountService';
import { useAccountService, type AccountServiceOptions } from './useAccountService';

const context = {} as AccountServiceContext;

function user(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user_123',
    firstName: 'Guts',
    lastName: 'Reader',
    username: 'gutsslayer',
    primaryEmailAddressId: 'email_primary',
    emailAddresses: [
      { id: 'email_secondary', emailAddress: 'secondary@example.test' },
      { id: 'email_primary', emailAddress: 'primary@example.test' },
    ],
    imageUrl: 'https://images.test/user.png',
    hasImage: true,
    createdAt: 1_700_000_000_000,
    ...overrides,
  };
}

function setup(options: AccountServiceOptions) {
  return useAccountService(context, options);
}

/** Clerk devuelve un error con una lista de códigos estables. */
function clerkError(codes: string[]) {
  return Object.assign(new Error('Clerk rejected the request'), {
    errors: codes.map((code) => ({ code })),
  });
}

describe('useAccountService', () => {
  describe('getProfile', () => {
    it('loads and maps the requested profile', async () => {
      const getUser = vi.fn().mockResolvedValue(user());

      const result = await setup({ getUser }).getProfile('user_123');

      expect(getUser).toHaveBeenCalledWith('user_123');
      expect(result).toEqual({
        ok: true,
        data: {
          id: 'user_123',
          firstName: 'Guts',
          lastName: 'Reader',
          username: 'gutsslayer',
          primaryEmail: 'primary@example.test',
          imageUrl: 'https://images.test/user.png',
          hasImage: true,
          createdAt: 1_700_000_000_000,
        },
      });
    });

    it('reports when Clerk is rendering its generated avatar', async () => {
      const getUser = vi.fn().mockResolvedValue(user({ hasImage: false }));

      const result = await setup({ getUser }).getProfile('user_123');

      expect(result.ok && result.data.hasImage).toBe(false);
    });

    it('falls back to the first email when the primary id is unavailable', async () => {
      const getUser = vi.fn().mockResolvedValue(user({ primaryEmailAddressId: 'missing' }));

      const result = await setup({ getUser }).getProfile('user_123');

      expect(result.ok && result.data.primaryEmail).toBe('secondary@example.test');
    });

    it('returns a null email for a user without addresses', async () => {
      const getUser = vi
        .fn()
        .mockResolvedValue(user({ primaryEmailAddressId: null, emailAddresses: [] }));

      const result = await setup({ getUser }).getProfile('user_123');

      expect(result.ok && result.data.primaryEmail).toBeNull();
    });

    it('normalizes provider failures without leaking their details', async () => {
      const getUser = vi.fn().mockRejectedValue(new Error('private Clerk failure'));

      const result = await setup({ getUser }).getProfile('user_123');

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
  });

  describe('updateProfile', () => {
    it('forwards only the changed fields and returns the updated profile', async () => {
      const updateUser = vi.fn().mockResolvedValue(user({ firstName: 'Griffith' }));

      const result = await setup({ updateUser }).updateProfile('user_123', {
        firstName: 'Griffith',
      });

      expect(updateUser).toHaveBeenCalledWith('user_123', { firstName: 'Griffith' });
      expect(result.ok && result.data.firstName).toBe('Griffith');
    });

    it('explains a taken username without leaking provider details', async () => {
      const updateUser = vi.fn().mockRejectedValue(clerkError(['form_identifier_exists']));

      const result = await setup({ updateUser }).updateProfile('user_123', {
        username: 'taken',
      });

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'validation',
          message: 'Ese nombre de usuario ya está en uso.',
          status: 422,
          retryable: false,
        },
      });
    });

    it('treats any username rejection as a field problem', async () => {
      const updateUser = vi.fn().mockRejectedValue(clerkError(['form_param_format_invalid']));

      const result = await setup({ updateUser }).updateProfile('user_123', {
        username: 'NOPE!',
      });

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error.code).toBe('validation');
      expect(!result.ok && result.error.message).toBe('Clerk rechazó ese nombre de usuario.');
    });

    it('reports an unavailable service when the failure has no known code', async () => {
      const updateUser = vi.fn().mockRejectedValue(new Error('boom'));

      const result = await setup({ updateUser }).updateProfile('user_123', {
        firstName: 'Griffith',
      });

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'unavailable',
          message: 'No pudimos guardar los cambios.',
          status: undefined,
          retryable: true,
        },
      });
    });

    it('does not blame the username when only names were sent', async () => {
      const updateUser = vi.fn().mockRejectedValue(clerkError(['form_param_format_invalid']));

      const result = await setup({ updateUser }).updateProfile('user_123', {
        firstName: 'Griffith',
      });

      expect(!result.ok && result.error.code).toBe('unavailable');
    });
  });

  describe('updateAvatar', () => {
    const file = new File([new Uint8Array(4)], 'me.png', { type: 'image/png' });

    it('sends the file to Clerk and returns the refreshed profile', async () => {
      const updateUserProfileImage = vi
        .fn()
        .mockResolvedValue(user({ hasImage: true, imageUrl: 'https://images.test/new.png' }));

      const result = await setup({ updateUserProfileImage }).updateAvatar('user_123', file);

      expect(updateUserProfileImage).toHaveBeenCalledWith('user_123', file);
      expect(result.ok && result.data.imageUrl).toBe('https://images.test/new.png');
      expect(result.ok && result.data.hasImage).toBe(true);
    });

    it('normalizes a provider failure without leaking details', async () => {
      const updateUserProfileImage = vi.fn().mockRejectedValue(new Error('private Clerk failure'));

      const result = await setup({ updateUserProfileImage }).updateAvatar('user_123', file);

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'unavailable',
          message: 'No pudimos cambiar tu foto de perfil.',
          status: undefined,
          retryable: true,
        },
      });
    });
  });
});
