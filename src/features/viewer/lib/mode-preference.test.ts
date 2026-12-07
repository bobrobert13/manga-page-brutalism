import { describe, expect, it } from 'vitest';
import { READING_MODE, VIEWER_MODE_COOKIE } from '@/config/index.config';
import {
  parseReadingMode,
  readModeFromCookieString,
  resolveInitialReadingMode,
} from './mode-preference';

describe('parseReadingMode', () => {
  it('accepts only known modes', () => {
    expect(parseReadingMode('slider')).toBe(READING_MODE.slider);
    expect(parseReadingMode('page')).toBe(READING_MODE.page);
    expect(parseReadingMode('book')).toBeNull();
    expect(parseReadingMode('')).toBeNull();
    expect(parseReadingMode(null)).toBeNull();
    expect(parseReadingMode(undefined)).toBeNull();
  });
});

describe('readModeFromCookieString', () => {
  it('finds the value among other cookies', () => {
    const header = `theme=dark; ${VIEWER_MODE_COOKIE}=slider; other=1`;
    expect(readModeFromCookieString(header)).toBe('slider');
  });

  it('returns null when the cookie is absent', () => {
    expect(readModeFromCookieString('theme=dark')).toBeNull();
    expect(readModeFromCookieString('')).toBeNull();
  });

  it('does not mistake a prefix for the cookie itself', () => {
    expect(readModeFromCookieString(`${VIEWER_MODE_COOKIE}-old=slider`)).toBeNull();
  });

  it('decodes a percent-encoded value', () => {
    expect(readModeFromCookieString(`${VIEWER_MODE_COOKIE}=${encodeURIComponent('page')}`)).toBe(
      'page'
    );
  });
});

describe('resolveInitialReadingMode', () => {
  const cookie = (mode: string) => `${VIEWER_MODE_COOKIE}=${mode}`;

  it('uses the cookie as live truth so a stale page self-corrects', () => {
    // The server painted cascade from a prefetched page; the cookie moved on.
    expect(
      resolveInitialReadingMode({
        cookieHeader: cookie('slider'),
        serverMode: READING_MODE.cascade,
      })
    ).toBe(READING_MODE.slider);
  });

  it('agrees with the server when they match, so nothing repaints', () => {
    expect(
      resolveInitialReadingMode({ cookieHeader: cookie('page'), serverMode: READING_MODE.page })
    ).toBe(READING_MODE.page);
  });

  it('falls back to the server mode when there is no client cookie', () => {
    expect(resolveInitialReadingMode({ serverMode: READING_MODE.slider })).toBe(
      READING_MODE.slider
    );
  });

  it('migrates a pre-cookie localStorage preference', () => {
    expect(resolveInitialReadingMode({ legacyStorageMode: 'slider' })).toBe(READING_MODE.slider);
  });

  it('prefers the cookie over a stale legacy value', () => {
    expect(
      resolveInitialReadingMode({ cookieHeader: cookie('page'), legacyStorageMode: 'slider' })
    ).toBe(READING_MODE.page);
  });

  it('ignores invalid values at every level', () => {
    expect(
      resolveInitialReadingMode({
        cookieHeader: cookie('book'),
        serverMode: null,
        legacyStorageMode: 'nope',
      })
    ).toBe(READING_MODE.cascade);
  });
});
