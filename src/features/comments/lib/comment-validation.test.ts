import { describe, expect, it } from 'vitest';
import { COMMENTS_CONFIG } from '@/config/index.config';
import {
  countCharacters,
  isReactionType,
  normalizeCommentBody,
  parseCommentSort,
  parsePage,
  truncateText,
  validateCommentDraft,
} from './comment-validation';

describe('comment validation', () => {
  it('normalizes line endings and trims edges', () => {
    expect(normalizeCommentBody('  hola\r\nmundo  ')).toBe('hola\nmundo');
  });

  it('counts emojis as single visible characters', () => {
    expect(countCharacters('🔥')).toBe(1);
    expect(countCharacters('hola 🔥')).toBe(6);
  });

  it('truncates long text with an ellipsis', () => {
    expect(truncateText('abcdef', 4)).toBe('abc…');
    expect(truncateText('abc', 4)).toBe('abc');
    expect(truncateText('abcdef', 0)).toBe('…');
  });

  it('rejects empty and overlong comments', () => {
    expect(validateCommentDraft({ body: '   ' })).toEqual({
      ok: false,
      message: 'Escribí un comentario antes de enviarlo.',
    });
    const overlong = 'a'.repeat(COMMENTS_CONFIG.maxLength + 1);
    expect(validateCommentDraft({ body: overlong })).toEqual({
      ok: false,
      message: `El comentario no puede superar los ${COMMENTS_CONFIG.maxLength} caracteres.`,
    });
  });

  it('accepts a valid draft with and without favourite chapter', () => {
    expect(validateCommentDraft({ body: '  gran arco  ', favoriteChapter: ' 3 ' })).toEqual({
      ok: true,
      value: { body: 'gran arco', favoriteChapter: '3' },
    });
    expect(validateCommentDraft({ body: 'texto', favoriteChapter: '  ' })).toEqual({
      ok: true,
      value: { body: 'texto', favoriteChapter: null },
    });
  });

  it('rejects a chapter outside the manga when a list is supplied', () => {
    expect(
      validateCommentDraft({ body: 'texto', favoriteChapter: '99' }, { chapterNumbers: ['1', '2'] })
    ).toEqual({ ok: false, message: 'Ese capítulo no pertenece a esta obra.' });
    expect(
      validateCommentDraft({ body: 'texto', favoriteChapter: '2' }, { chapterNumbers: ['1', '2'] })
    ).toEqual({ ok: true, value: { body: 'texto', favoriteChapter: '2' } });
  });

  it('accepts an empty chapter list without validating membership', () => {
    expect(
      validateCommentDraft({ body: 'texto', favoriteChapter: '2' }, { chapterNumbers: [] })
    ).toEqual({ ok: true, value: { body: 'texto', favoriteChapter: '2' } });
  });

  it('parses sort and page defensively', () => {
    expect(parseCommentSort('recent')).toBe('recent');
    expect(parseCommentSort('nope')).toBe('top');
    expect(parseCommentSort(undefined)).toBe('top');
    expect(parsePage('3')).toBe(3);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('x')).toBe(1);
  });

  it('recognizes only the fixed reactions', () => {
    expect(isReactionType('like')).toBe(true);
    expect(isReactionType('heart')).toBe(true);
    expect(isReactionType('angry')).toBe(false);
    expect(isReactionType(null)).toBe(false);
  });
});
