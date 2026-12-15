import { describe, expect, it } from 'vitest';
import { actorFromProfile, fallbackProfile } from './actor';

describe('comment actor helpers', () => {
  it('joins first and last name and keeps a non-empty avatar', () => {
    expect(
      actorFromProfile({
        id: 'user_1',
        username: 'guts',
        firstName: 'Guts',
        lastName: 'Black',
        primaryEmail: null,
        imageUrl: 'https://img.test/g.png',
        createdAt: 0,
      })
    ).toEqual({ id: 'user_1', name: 'Guts Black', avatarUrl: 'https://img.test/g.png' });
  });

  it('falls back to Lector without an avatar', () => {
    expect(actorFromProfile(fallbackProfile('user_2'))).toEqual({
      id: 'user_2',
      name: 'Lector',
      avatarUrl: null,
    });
  });
});
