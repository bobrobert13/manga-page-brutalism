import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest, localsFor } from '../../../../tests/fixtures/fragments';

const hoisted = vi.hoisted(() => ({
  setUsername: vi.fn(),
}));

vi.mock('@/composables/services/account/useAccountService', () => ({
  useAccountService: () => ({ setUsername: hoisted.setUsername }),
}));

import { PATCH } from './username';

function profileFor(userId: string, username: string) {
  return {
    ok: true,
    data: {
      id: userId,
      username,
      firstName: 'Guts',
      lastName: null,
      primaryEmail: null,
      imageUrl: '',
      createdAt: 0,
    },
  };
}

function patchRequest(body: unknown) {
  return { request: jsonRequest(body, 'PATCH'), locals: localsFor('user_1') } as never;
}

beforeEach(() => {
  hoisted.setUsername.mockReset();
  hoisted.setUsername.mockImplementation(async (userId: string, username: string) =>
    profileFor(userId, username.trim().toLowerCase())
  );
});

describe('PATCH /api/account/username', () => {
  it('requires a session and a string username body', async () => {
    expect(
      (
        await PATCH({
          request: jsonRequest({ username: 'guts' }, 'PATCH'),
          locals: localsFor(null),
        } as never)
      ).status
    ).toBe(401);
    expect((await PATCH(patchRequest('nope'))).status).toBe(400);
    expect((await PATCH(patchRequest({}))).status).toBe(400);
    expect(hoisted.setUsername).not.toHaveBeenCalled();
  });

  it('saves the username for the session user and returns the profile', async () => {
    const response = await PATCH(patchRequest({ username: '  Guts_01 ', extra: true }));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(hoisted.setUsername).toHaveBeenCalledWith('user_1', '  Guts_01 ');
    expect((await response.json()).profile).toMatchObject({
      id: 'user_1',
      username: 'guts_01',
    });
  });

  it('translates service errors to HTTP errors', async () => {
    hoisted.setUsername.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'username_taken',
        message: 'Ese nombre de usuario ya está en uso.',
        status: 409,
      },
    });
    const taken = await PATCH(patchRequest({ username: 'guts' }));
    expect(taken.status).toBe(409);
    expect(await taken.json()).toEqual({
      error: 'username_taken',
      message: 'Ese nombre de usuario ya está en uso.',
    });

    hoisted.setUsername.mockResolvedValueOnce({
      ok: false,
      error: { code: 'unavailable', message: 'No pudimos guardar tu nombre de usuario.' },
    });
    const unavailable = await PATCH(patchRequest({ username: 'guts' }));
    expect(unavailable.status).toBe(503);
  });
});
