import { beforeEach, describe, expect, it } from 'vitest';
import {
  createTestFragmentsRuntime,
  testFragmentInput,
  type TestFragmentsRuntime,
} from '../../../../tests/fixtures/fragments';

let fixture: TestFragmentsRuntime;

beforeEach(() => {
  fixture = createTestFragmentsRuntime();
});

describe('fragments repository', () => {
  it('creates a fragment with canonical metadata and defaults to newest first', () => {
    const first = fixture.repository.createFragment(testFragmentInput({ now: 100 }));
    const second = fixture.repository.createFragment(
      testFragmentInput({
        now: 200,
        crops: [
          { page: 3, x: 0, y: 0, width: 1, height: 1 },
          { page: 4, x: 0.2, y: 0.2, width: 0.6, height: 0.6 },
        ],
        layout: 'horizontal',
      })
    );

    expect(first.author).toEqual({
      id: 'user_1',
      handle: 'guts',
      name: 'Guts',
      avatarUrl: 'https://images.test/guts.png',
    });
    expect(first.source).toMatchObject({ mangaSlug: 'berserk', pageCount: 18 });
    expect(first.createdAt).toBe(new Date(100).toISOString());
    expect(first.updatedAt).toBe(new Date(100).toISOString());

    const mine = fixture.repository.listByAuthor('user_1');
    expect(mine.map((item) => item.id)).toEqual([second.id, first.id]);
    expect(mine[0].crops).toHaveLength(2);
    expect(mine[0].layout).toBe('horizontal');
  });

  it('builds a public profile with only public fragments and hides private ones', () => {
    const visible = fixture.repository.createFragment(testFragmentInput({ now: 100 }));
    const hidden = fixture.repository.createFragment(
      testFragmentInput({ now: 200, visibility: 'private' })
    );

    const profile = fixture.repository.getProfile('guts');
    expect(profile?.author).toEqual({
      handle: 'guts',
      name: 'Guts',
      avatarUrl: 'https://images.test/guts.png',
    });
    expect(profile?.fragments.map((item) => item.id)).toEqual([visible.id]);
    expect(fixture.repository.getPublicFragment(visible.id)?.id).toBe(visible.id);
    expect(fixture.repository.getPublicFragment(hidden.id)).toBeNull();
    expect(fixture.repository.getProfile('nobody')).toBeNull();
    expect(fixture.repository.listByAuthor('user_1').map((item) => item.id)).toEqual([
      hidden.id,
      visible.id,
    ]);
  });

  it('lets only the author edit thought/visibility and delete', () => {
    const created = fixture.repository.createFragment(testFragmentInput({ now: 100 }));

    const updated = fixture.repository.updateFragment({
      id: created.id,
      authorId: 'user_1',
      thought: '  corregido  ',
      visibility: 'private',
      now: 300,
    });
    expect(updated?.thought).toBe('  corregido  ');
    expect(updated?.visibility).toBe('private');
    expect(updated?.updatedAt).toBe(new Date(300).toISOString());

    expect(
      fixture.repository.updateFragment({
        id: created.id,
        authorId: 'user_2',
        thought: 'ajeno',
        now: 400,
      })
    ).toBeNull();
    expect(
      fixture.repository.updateFragment({ id: 'missing', authorId: 'user_1', now: 400 })
    ).toBeNull();

    expect(fixture.repository.deleteFragment({ id: created.id, authorId: 'user_2' })).toBe(false);
    expect(fixture.repository.deleteFragment({ id: created.id, authorId: 'user_1' })).toBe(true);
    expect(fixture.repository.deleteFragment({ id: created.id, authorId: 'user_1' })).toBe(false);
    expect(fixture.repository.getProfile('guts')).toBeNull();
  });

  it('can clear a thought while keeping visibility', () => {
    const created = fixture.repository.createFragment(testFragmentInput({ now: 100 }));
    const updated = fixture.repository.updateFragment({
      id: created.id,
      authorId: 'user_1',
      thought: null,
      now: 200,
    });
    expect(updated?.thought).toBeNull();
    expect(updated?.visibility).toBe('public');
  });
});
