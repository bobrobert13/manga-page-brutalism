import { describe, expect, it } from 'vitest';
import { decodeJwt } from 'jose';
import { issueNotificationToken } from './notification-token';

describe('issueNotificationToken', () => {
  it('signs a channel-scoped token for the user', async () => {
    const result = await issueNotificationToken({
      userId: 'user_42',
      secret: 'unit-test-secret',
      now: 1_700_000_000,
    });

    if (!result.ok) throw new Error('expected ok');
    expect(result.data.channel).toBe('notifications:user_42');
    expect(result.data.expiresAt).toBe(1_700_000_000 + 15 * 60);
    expect(result.data.token.split('.')).toHaveLength(3);

    const claims = decodeJwt(result.data.token);
    expect(claims.sub).toBe('user_42');
    expect(claims.channel).toBe('notifications:user_42');
    expect(claims.exp).toBe(result.data.expiresAt);
  });

  it('fails cleanly when the signing secret is missing', async () => {
    const result = await issueNotificationToken({
      userId: 'user_42',
      secret: '   ',
      now: 1_700_000_000,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('unavailable');
      expect(result.error.message).not.toContain('unit-test-secret');
    }
  });
});
