import { describe, expect, it } from 'vitest';
import { absoluteUrl, buildPageTitle, buildCanonical } from './metadata';

describe('buildPageTitle', () => {
  it('adds the site name when the page title does not include it', () => {
    expect(buildPageTitle('Catálogo', 'INK/PXL')).toBe('Catálogo — INK/PXL');
  });

  it('does not duplicate a site name that is already in the title', () => {
    expect(buildPageTitle('Catálogo — INK/PXL', 'INK/PXL')).toBe('Catálogo — INK/PXL');
  });

  it('uses the site name alone for the home page', () => {
    expect(buildPageTitle('INK/PXL', 'INK/PXL')).toBe('INK/PXL');
  });

  it('does not append twice when the page title only ends with the name', () => {
    expect(buildPageTitle('Guía de INK/PXL', 'INK/PXL')).toBe('Guía de INK/PXL');
  });
});

describe('absoluteUrl', () => {
  it('resolves a root-relative path against the site URL', () => {
    expect(absoluteUrl('/og-default.png', 'https://inkpxl.example')).toBe(
      'https://inkpxl.example/og-default.png'
    );
  });

  it('keeps an already absolute URL untouched', () => {
    expect(absoluteUrl('https://cdn.example/og.png', 'https://inkpxl.example')).toBe(
      'https://cdn.example/og.png'
    );
  });

  it('normalizes a missing leading slash', () => {
    expect(absoluteUrl('og-default.png', 'https://inkpxl.example/')).toBe(
      'https://inkpxl.example/og-default.png'
    );
  });
});

describe('buildCanonical', () => {
  it('builds an absolute canonical for an indexable page', () => {
    expect(buildCanonical('/catalogo', 'https://inkpxl.example', false)).toBe(
      'https://inkpxl.example/catalogo'
    );
  });

  it('returns null for a noindex page so the layout omits the tag', () => {
    expect(buildCanonical('/login', 'https://inkpxl.example', true)).toBeNull();
  });

  it('collapses duplicate slashes and keeps the root canonical minimal', () => {
    expect(buildCanonical('/', 'https://inkpxl.example', false)).toBe('https://inkpxl.example/');
    expect(buildCanonical('//catalogo//', 'https://inkpxl.example', false)).toBe(
      'https://inkpxl.example/catalogo'
    );
  });

  it('matches trailingSlash: never so both slash forms never split', () => {
    const withSlash = buildCanonical('/catalogo/', 'https://inkpxl.example', false);
    const withoutSlash = buildCanonical('/catalogo', 'https://inkpxl.example', false);

    expect(withSlash).toBe(withoutSlash);
  });
});
