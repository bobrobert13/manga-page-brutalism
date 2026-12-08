import { describe, expect, it } from 'vitest';
import { CHAT_CONFIG } from '@/config/index.config';
import {
  isChatPayload,
  mergeMessages,
  normalizeText,
  toMessage,
  type NormalizedChatMessage,
} from './chat-message';

const author = { id: 'alice', name: 'Alicia' };

function message(offset: number, text = `msg ${offset}`): NormalizedChatMessage {
  return { offset, text, author, receivedAt: 1_000 + offset };
}

describe('normalizeText', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeText('  hola  ')).toBe('hola');
  });

  it('collapses runs of whitespace into a single space', () => {
    expect(normalizeText('hola\n\n   mundo')).toBe('hola mundo');
  });

  it('returns an empty string for whitespace-only input', () => {
    expect(normalizeText('   \n\t ')).toBe('');
  });

  it('caps the text at the configured maximum length', () => {
    const long = 'a'.repeat(CHAT_CONFIG.maxMessageLength + 50);

    expect(normalizeText(long)).toHaveLength(CHAT_CONFIG.maxMessageLength);
  });

  it('returns an empty string for non-string input', () => {
    expect(normalizeText(undefined as unknown as string)).toBe('');
    expect(normalizeText(42 as unknown as string)).toBe('');
  });
});

describe('isChatPayload', () => {
  it('accepts an object with a non-empty text', () => {
    expect(isChatPayload({ text: 'hola' })).toBe(true);
  });

  it('rejects an empty or whitespace-only text', () => {
    expect(isChatPayload({ text: '' })).toBe(false);
    expect(isChatPayload({ text: '   ' })).toBe(false);
  });

  it('rejects payloads without a string text', () => {
    expect(isChatPayload({})).toBe(false);
    expect(isChatPayload({ text: 1 })).toBe(false);
    expect(isChatPayload(null)).toBe(false);
    expect(isChatPayload('hola')).toBe(false);
  });
});

describe('toMessage', () => {
  it('builds a message from a publication with an offset and info', () => {
    const result = toMessage(
      { text: 'hola' },
      7,
      { user: 'alice', connInfo: { name: 'Alicia', avatar: 'x' } },
      2_000
    );

    expect(result).toEqual({
      offset: 7,
      text: 'hola',
      author: { id: 'alice', name: 'Alicia', avatar: 'x' },
      receivedAt: 2_000,
    });
  });

  it('falls back to a neutral author when info is missing', () => {
    const result = toMessage({ text: 'hola' }, 3, undefined, 1_000);

    expect(result?.author).toEqual({ id: '', name: 'Lector' });
  });

  it('returns null when the payload is not a chat message', () => {
    expect(toMessage({ text: '' }, 1, undefined, 1_000)).toBeNull();
    expect(toMessage(null, 1, undefined, 1_000)).toBeNull();
  });

  it('returns null when the publication has no offset', () => {
    expect(toMessage({ text: 'hola' }, undefined, undefined, 1_000)).toBeNull();
  });
});

describe('mergeMessages', () => {
  it('sorts by offset ascending', () => {
    expect(mergeMessages([message(3), message(1), message(2)]).map((m) => m.offset)).toEqual([
      1, 2, 3,
    ]);
  });

  it('drops duplicates by offset, keeping the first occurrence', () => {
    const merged = mergeMessages([message(1, 'original'), message(1, 'duplicado'), message(2)]);

    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ offset: 1, text: 'original' });
  });

  it('absorbs a replayed backlog that overlaps live messages', () => {
    const live = [message(4), message(5)];
    const backlog = [message(3), message(4), message(5)];

    expect(mergeMessages(live, backlog).map((m) => m.offset)).toEqual([3, 4, 5]);
  });

  it('returns an empty list when there is nothing to merge', () => {
    expect(mergeMessages([], [])).toEqual([]);
  });
});
