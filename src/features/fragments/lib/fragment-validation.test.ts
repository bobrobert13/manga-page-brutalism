import { describe, expect, it } from 'vitest';
import {
  normalizeThought,
  validateCrop,
  validateCrops,
  validateFragmentDraft,
} from './fragment-validation';

const crop = { page: 2, x: 0.1, y: 0.2, width: 0.5, height: 0.4 };

function draft(overrides: Record<string, unknown> = {}) {
  return {
    mangaSlug: 'berserk',
    chapterNumber: 374,
    layout: 'vertical',
    crops: [crop],
    ...overrides,
  };
}

describe('normalizeThought', () => {
  it('trims text, drops empty values and rejects non-strings', () => {
    expect(normalizeThought('  hola  ')).toEqual({ ok: true, value: 'hola' });
    expect(normalizeThought('   ')).toEqual({ ok: true, value: null });
    expect(normalizeThought(null)).toEqual({ ok: true, value: null });
    expect(normalizeThought(undefined)).toEqual({ ok: true, value: null });
    expect(normalizeThought(42)).toEqual({ ok: false, message: 'El pensamiento no es válido.' });
  });

  it('enforces the 280 character ceiling', () => {
    expect(normalizeThought('a'.repeat(280))).toEqual({ ok: true, value: 'a'.repeat(280) });
    const tooLong = normalizeThought('a'.repeat(281));
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.message).toContain('280');
  });
});

describe('validateCrop / validateCrops', () => {
  it('accepts normalized crops and validates page bounds when known', () => {
    expect(validateCrop(crop)).toEqual({ ok: true, value: crop });
    const outOfChapter = validateCrop({ ...crop, page: 9 }, 4);
    expect(outOfChapter.ok).toBe(false);
  });

  it('rejects malformed or out-of-page geometry', () => {
    expect(validateCrop(null).ok).toBe(false);
    expect(validateCrop({ ...crop, page: 0 }).ok).toBe(false);
    expect(validateCrop({ ...crop, page: 1.5 }).ok).toBe(false);
    expect(validateCrop({ ...crop, x: Number.NaN }).ok).toBe(false);
    expect(validateCrop({ ...crop, width: 0.01 }).ok).toBe(false);
    expect(validateCrop({ ...crop, x: 0.8 }).ok).toBe(false);
    expect(validateCrop({ ...crop, y: -0.1 }).ok).toBe(false);
    expect(validateCrop({ ...crop, x: 0.5, width: 0.5 }).ok).toBe(true);
  });

  it('caps the collage at four crops and requires at least one', () => {
    expect(validateCrops([]).ok).toBe(false);
    expect(validateCrops(Array.from({ length: 5 }, () => crop)).ok).toBe(false);
    const four = validateCrops(Array.from({ length: 4 }, () => crop));
    expect(four.ok).toBe(true);
    expect(validateCrops([crop, { page: 1, x: 2, y: 0, width: 0.2, height: 0.2 }]).ok).toBe(false);
  });
});

describe('validateFragmentDraft', () => {
  it('normalizes a complete draft with sensible defaults', () => {
    const result = validateFragmentDraft(draft({ thought: '  epico  ' }), {
      pageCount: 18,
      chapterNumbers: ['374'],
    });
    expect(result).toEqual({
      ok: true,
      value: {
        mangaSlug: 'berserk',
        chapterNumber: 374,
        layout: 'vertical',
        thought: 'epico',
        visibility: 'public',
        crops: [crop],
      },
    });
  });

  it('rejects missing fields, invalid layout/visibility and unknown chapters', () => {
    expect(validateFragmentDraft({}, { pageCount: 18 }).ok).toBe(false);
    expect(validateFragmentDraft(draft({ mangaSlug: ' ' }), { pageCount: 18 }).ok).toBe(false);
    expect(validateFragmentDraft(draft({ chapterNumber: 0 }), { pageCount: 18 }).ok).toBe(false);
    expect(validateFragmentDraft(draft(), { pageCount: 18, chapterNumbers: ['373'] }).ok).toBe(
      false
    );
    expect(validateFragmentDraft(draft({ layout: 'grid' }), { pageCount: 18 }).ok).toBe(false);
    expect(validateFragmentDraft(draft({ visibility: 'friends' }), { pageCount: 18 }).ok).toBe(
      false
    );
    expect(validateFragmentDraft(draft({ crops: [] }), { pageCount: 18 }).ok).toBe(false);
  });
});
