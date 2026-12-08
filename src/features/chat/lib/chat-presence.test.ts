import { describe, expect, it } from 'vitest';
import { CHAT_CONFIG } from '@/config/index.config';
import { parsePresenceStats, shouldOpenChat } from './chat-presence';

describe('shouldOpenChat', () => {
  it('stays closed with nobody or a single reader', () => {
    expect(shouldOpenChat(0)).toBe(false);
    expect(shouldOpenChat(1)).toBe(false);
  });

  it('opens exactly at the configured threshold', () => {
    expect(CHAT_CONFIG.presenceThreshold).toBe(2);
    expect(shouldOpenChat(2)).toBe(true);
  });

  it('stays open above the threshold', () => {
    expect(shouldOpenChat(3)).toBe(true);
    expect(shouldOpenChat(40)).toBe(true);
  });

  it('treats invalid counts as empty', () => {
    expect(shouldOpenChat(Number.NaN)).toBe(false);
    expect(shouldOpenChat(-1)).toBe(false);
  });
});

describe('parsePresenceStats', () => {
  it('reads the unique user count from a presenceStats reply', () => {
    expect(parsePresenceStats({ numUsers: 3, numClients: 5 })).toBe(3);
  });

  it('falls back to zero for a missing or malformed reply', () => {
    expect(parsePresenceStats(undefined)).toBe(0);
    expect(parsePresenceStats(null)).toBe(0);
    expect(parsePresenceStats({})).toBe(0);
    expect(parsePresenceStats({ numUsers: Number.NaN })).toBe(0);
  });
});
