import { describe, expect, it, vi } from 'vitest';
import { isAccountProfile, isAccountProfileResponse } from './account.mapper';
import { useAccountHttpService, type AccountHttpClient } from './useAccountHttpService';

const PROFILE = {
  id: 'user_123',
  username: 'guts_01',
  firstName: 'Guts',
  lastName: null,
  primaryEmail: 'guts@example.test',
  imageUrl: 'https://images.test/user.png',
  createdAt: 1_700_000_000_000,
};

function client(overrides: Partial<AccountHttpClient> = {}): AccountHttpClient {
  return {
    patch: vi.fn().mockResolvedValue({ data: { profile: PROFILE } }),
    ...overrides,
  };
}

describe('account mapper', () => {
  it('accepts valid profiles and rejects broken shapes', () => {
    expect(isAccountProfile(PROFILE)).toBe(true);
    expect(isAccountProfile({ ...PROFILE, username: null })).toBe(true);
    expect(isAccountProfile(null)).toBe(false);
    expect(isAccountProfile({ ...PROFILE, id: 1 })).toBe(false);
    expect(isAccountProfile({ ...PROFILE, firstName: 2 })).toBe(false);
    expect(isAccountProfile({ ...PROFILE, imageUrl: null })).toBe(false);
    expect(isAccountProfile({ ...PROFILE, createdAt: 'today' })).toBe(false);
    expect(isAccountProfileResponse({ profile: PROFILE })).toBe(true);
    expect(isAccountProfileResponse({ profile: null })).toBe(false);
    expect(isAccountProfileResponse('nope')).toBe(false);
  });
});

describe('useAccountHttpService', () => {
  it('patches the username endpoint with a signal and maps the profile', async () => {
    const http = client();
    const service = useAccountHttpService({ client: http });
    const signal = new AbortController().signal;

    expect(await service.setUsername('guts_01', { signal })).toEqual({
      ok: true,
      data: PROFILE,
    });
    expect(http.patch).toHaveBeenCalledWith(
      '/account/username',
      { username: 'guts_01' },
      { signal }
    );
  });

  it('maps invalid payloads and transport failures to ServiceError', async () => {
    const invalid = useAccountHttpService({
      client: client({ patch: vi.fn().mockResolvedValue({ data: { profile: null } }) }),
    });
    const invalidResult = await invalid.setUsername('guts');
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.error.code).toBe('validation');
      expect(invalidResult.error.message).toBe('El servidor no confirmó tu nombre de usuario.');
    }

    const offline = useAccountHttpService({
      client: client({ patch: vi.fn().mockRejectedValue(new Error('offline')) }),
    });
    const offlineResult = await offline.setUsername('guts');
    expect(offlineResult.ok).toBe(false);
    if (!offlineResult.ok) expect(offlineResult.error.code).toBe('unknown');
  });

  it('uses the shared Axios api client by default', () => {
    expect(typeof useAccountHttpService().setUsername).toBe('function');
  });
});
