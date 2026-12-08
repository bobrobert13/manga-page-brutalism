import { describe, expect, it } from 'vitest';
import { normalizeOrigin, resolveDefaultSiteOrigin, resolveSiteOrigin } from './site-origin';

describe('normalizeOrigin', () => {
  it('strips the trailing slash Astro adds to Astro.site', () => {
    expect(normalizeOrigin('https://sitio.com/')).toBe('https://sitio.com');
  });

  it('keeps the port when present', () => {
    expect(normalizeOrigin('http://localhost:4321')).toBe('http://localhost:4321');
  });

  it('accepts a URL instance', () => {
    expect(normalizeOrigin(new URL('https://sitio.com/catalogo'))).toBe('https://sitio.com');
  });

  it('rejects empty, non-http and malformed values', () => {
    expect(normalizeOrigin(null)).toBeNull();
    expect(normalizeOrigin(undefined)).toBeNull();
    expect(normalizeOrigin('')).toBeNull();
    expect(normalizeOrigin('ftp://sitio.com')).toBeNull();
    expect(normalizeOrigin('not a url')).toBeNull();
  });
});

describe('resolveSiteOrigin', () => {
  it('uses the first real domain', () => {
    expect(resolveSiteOrigin('https://sitio.com', 'https://fallback.com')).toEqual({
      origin: 'https://sitio.com',
      isPlaceholder: false,
    });
  });

  it('skips placeholders and keeps looking for a real domain', () => {
    expect(resolveSiteOrigin('https://inkpxl.example', 'https://sitio.com')).toEqual({
      origin: 'https://sitio.com',
      isPlaceholder: false,
    });
  });

  it('treats localhost as a non-publishable origin', () => {
    expect(resolveSiteOrigin('http://localhost:4321')).toEqual({
      origin: null,
      isPlaceholder: true,
    });
  });

  it('treats common example hosts as placeholders', () => {
    for (const host of ['https://inkpxl.local', 'https://example.com', 'https://www.example.com']) {
      expect(resolveSiteOrigin(host).isPlaceholder).toBe(true);
    }
  });

  it('falls back to placeholder when nothing usable is given', () => {
    expect(resolveSiteOrigin(undefined, null, '')).toEqual({
      origin: null,
      isPlaceholder: true,
    });
  });
});

describe('resolveDefaultSiteOrigin', () => {
  it('prefers the environment over the static config', () => {
    expect(resolveDefaultSiteOrigin('https://sitio.com').origin).toBe('https://sitio.com');
  });

  it('is a placeholder today, because the project ships inkpxl.local', () => {
    expect(resolveDefaultSiteOrigin(undefined)).toEqual({
      origin: null,
      isPlaceholder: true,
    });
  });
});
