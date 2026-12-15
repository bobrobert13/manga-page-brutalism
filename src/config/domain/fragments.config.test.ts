import { describe, expect, it } from 'vitest';
import {
  FRAGMENTS_CONFIG,
  FRAGMENT_LAYOUTS,
  FRAGMENT_VISIBILITIES,
  fragmentOgImagePath,
  normalizeHandle,
} from './fragments.config';

describe('fragments config', () => {
  it('locks the agreed limits and layouts', () => {
    expect(FRAGMENTS_CONFIG.maxTiles).toBe(4);
    expect(FRAGMENTS_CONFIG.maxThoughtLength).toBe(280);
    expect(FRAGMENT_LAYOUTS).toEqual(['vertical', 'horizontal']);
    expect(FRAGMENT_VISIBILITIES).toEqual(['public', 'private']);
  });

  it('encodes fragment OG image paths', () => {
    expect(fragmentOgImagePath('f 1')).toBe('/api/og/fragment/f%201');
  });

  it('normalizes valid Clerk usernames and rejects invalid ones', () => {
    expect(normalizeHandle('  Guts_01 ')).toBe('guts_01');
    expect(normalizeHandle(null)).toBeNull();
    expect(normalizeHandle('')).toBeNull();
    expect(normalizeHandle('con espacios')).toBeNull();
    expect(normalizeHandle('-inicio')).toBeNull();
  });
});
