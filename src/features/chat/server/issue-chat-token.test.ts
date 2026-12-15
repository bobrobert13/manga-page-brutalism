import { describe, expect, it } from 'vitest';
import { jwtVerify } from 'jose';
import { CHAT_CONFIG } from '@/config/index.config';
import { buildChatClaims, issueConnectionToken } from './issue-chat-token';

const SECRET = 'test-secret-value-for-chat-tokens';
const encoder = new TextEncoder();

function keyOf(secret = SECRET): Uint8Array {
  return encoder.encode(secret);
}

const profile = {
  id: 'user_123',
  username: 'alicia',
  firstName: 'Alicia',
  lastName: 'Pérez',
  primaryEmail: null,
  imageUrl: 'https://img.test/a.png',
  createdAt: 0,
};

describe('buildChatClaims', () => {
  it('uses the Clerk id as subject and the full name as display name', () => {
    const claims = buildChatClaims(profile, 1_000_000);

    expect(claims.sub).toBe('user_123');
    expect(claims.info).toEqual({ name: 'Alicia Pérez', avatar: 'https://img.test/a.png' });
  });

  it('falls back to a neutral name when the profile has no name parts', () => {
    const claims = buildChatClaims(
      { ...profile, firstName: null, lastName: null, imageUrl: '' },
      1_000_000
    );

    expect(claims.info.name).toBe('Lector');
    expect(claims.info.avatar).toBeUndefined();
  });

  it('expires the token at the configured TTL', () => {
    const now = 1_000_000;
    const claims = buildChatClaims(profile, now);

    expect(claims.exp).toBe(now + CHAT_CONFIG.tokenTtlMinutes * 60);
  });
});

describe('issueConnectionToken', () => {
  it('returns a verifiable HS256 token with the expected claims', async () => {
    const now = Math.floor(Date.now() / 1000);
    const result = await issueConnectionToken({
      profile,
      secret: SECRET,
      now,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { payload, protectedHeader } = await jwtVerify(result.data.token, keyOf());
    expect(protectedHeader.alg).toBe('HS256');
    expect(payload.sub).toBe('user_123');
    expect(payload.info).toMatchObject({ name: 'Alicia Pérez' });
  });

  it('rejects an empty secret instead of signing with it', async () => {
    const result = await issueConnectionToken({ profile, secret: '', now: 1_000_000 });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('unavailable');
    expect(result.error.message).not.toContain(SECRET);
  });

  it('rejects a whitespace-only secret', async () => {
    const result = await issueConnectionToken({ profile, secret: '   ', now: 1_000_000 });

    expect(result.ok).toBe(false);
  });

  it('does not leak the secret in the failure payload', async () => {
    const result = await issueConnectionToken({ profile, secret: '', now: 0 });

    expect(JSON.stringify(result)).not.toContain('test-secret-value');
  });
});
