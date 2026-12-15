import { describe, expect, it, vi } from 'vitest';
import { formatRelativeTime, prefersReducedMotion } from './format';

const NOW = Date.parse('2026-12-14T12:00:00.000Z');

describe('formatRelativeTime', () => {
  it('formats seconds, minutes, hours and days in Spanish', () => {
    expect(formatRelativeTime('2026-12-14T11:59:40.000Z', NOW)).toBe('recién');
    expect(formatRelativeTime('2026-12-14T11:45:00.000Z', NOW)).toBe('hace 15 min');
    expect(formatRelativeTime('2026-12-14T09:00:00.000Z', NOW)).toBe('hace 3 h');
    expect(formatRelativeTime('2026-12-11T12:00:00.000Z', NOW)).toBe('hace 3 d');
  });

  it('falls back to a dd/mm/yyyy date after a week and handles future or invalid input', () => {
    expect(formatRelativeTime('2026-11-02T12:00:00.000Z', NOW)).toBe('02/11/2026');
    expect(formatRelativeTime('2026-12-20T12:00:00.000Z', NOW)).toBe('recién');
    expect(formatRelativeTime('not-a-date', NOW)).toBe('');
  });

  it('reads reduced motion preference safely', () => {
    expect(prefersReducedMotion()).toBe(false);
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal('window', { matchMedia });
    expect(prefersReducedMotion()).toBe(true);
    vi.unstubAllGlobals();
    expect(prefersReducedMotion()).toBe(false);
  });
});
