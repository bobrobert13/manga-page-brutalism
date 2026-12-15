import { describe, expect, it } from 'vitest';
import { authorFromProfile } from './author';

function profile(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user_1',
    username: 'Guts_01',
    firstName: 'Guts',
    lastName: 'Black',
    primaryEmail: null,
    imageUrl: 'https://images.test/guts.png',
    createdAt: 0,
    ...overrides,
  };
}

describe('authorFromProfile', () => {
  it('normalizes the handle and falls back to it when there is no full name', () => {
    expect(authorFromProfile(profile())).toEqual({
      id: 'user_1',
      handle: 'guts_01',
      name: 'Guts Black',
      avatarUrl: 'https://images.test/guts.png',
    });
    expect(authorFromProfile(profile({ firstName: null, lastName: null, imageUrl: ' ' }))).toEqual({
      id: 'user_1',
      handle: 'guts_01',
      name: 'guts_01',
      avatarUrl: null,
    });
  });

  it('returns null when Clerk has no usable username', () => {
    expect(authorFromProfile(profile({ username: null }))).toBeNull();
    expect(authorFromProfile(profile({ username: 'no permitido' }))).toBeNull();
  });
});
