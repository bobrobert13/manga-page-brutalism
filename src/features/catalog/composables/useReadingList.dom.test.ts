import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readingList as list } from './useReadingList';

const scope = 'user-1';

describe('reading list storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds a title once and removes it on toggle', () => {
    expect(list.toggle(scope, 'berserk')).toBe(true);
    expect(list.read(scope)).toEqual(['berserk']);

    expect(list.toggle(scope, 'berserk')).toBe(false);
    expect(list.read(scope)).toEqual([]);
  });

  it('dedupes by slug and keeps the most recent first', () => {
    list.toggle(scope, 'berserk');
    list.toggle(scope, 'watchmen');

    expect(list.read(scope)).toEqual(['watchmen', 'berserk']);
  });

  it('caps the list at the configured limit', () => {
    for (let index = 0; index < list.LIMIT + 3; index += 1) list.toggle(scope, `title-${index}`);

    expect(list.read(scope)).toHaveLength(list.LIMIT);
  });

  it('returns an empty list for corrupt storage instead of throwing', () => {
    localStorage.setItem(list.storageKey(scope), '{not json');

    expect(list.read(scope)).toEqual([]);
  });

  it('ignores non-string entries', () => {
    localStorage.setItem(list.storageKey(scope), JSON.stringify(['berserk', 42, null]));

    expect(list.read(scope)).toEqual(['berserk']);
  });

  it('does not throw when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(list.read(scope)).toEqual([]);
  });

  it('keeps lists isolated per scope', () => {
    list.toggle('a', 'berserk');
    list.toggle('b', 'watchmen');

    expect(list.read('a')).toEqual(['berserk']);
    expect(list.read('b')).toEqual(['watchmen']);
  });
});
