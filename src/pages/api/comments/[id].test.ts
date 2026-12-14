import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestCommentsRuntime,
  localsFor,
  type TestCommentsRuntime,
} from '../../../../tests/fixtures/comments';

const hoisted = vi.hoisted(() => ({ runtime: null as TestCommentsRuntime['runtime'] | null }));
vi.mock('@/features/comments/server/comments-runtime', () => ({
  getCommentsRuntime: () => hoisted.runtime,
}));

import { DELETE } from './[id]';

let fixture: TestCommentsRuntime;

beforeEach(() => {
  fixture = createTestCommentsRuntime();
  hoisted.runtime = fixture.runtime;
});

function seed(actorId = 'user_1') {
  const created = fixture.repository.createComment({
    slug: 'berserk',
    actor: { id: actorId, name: 'Guts', avatarUrl: null },
    body: 'hola',
    favoriteChapter: null,
    parentId: null,
    now: 1,
  });
  if (!created.ok) throw new Error('seed failed');
  return created.data.comment.id;
}

describe('DELETE /api/comments/[id]', () => {
  it('guards session, id, existence and ownership', async () => {
    const id = seed();
    expect((await DELETE({ params: { id }, locals: localsFor(null) } as never)).status).toBe(401);
    expect((await DELETE({ params: {}, locals: localsFor('user_1') } as never)).status).toBe(400);
    expect(
      (await DELETE({ params: { id: 'missing' }, locals: localsFor('user_1') } as never)).status
    ).toBe(404);
    expect((await DELETE({ params: { id }, locals: localsFor('user_2') } as never)).status).toBe(
      403
    );
  });

  it('soft-deletes an own comment', async () => {
    const id = seed();
    const response = await DELETE({ params: { id }, locals: localsFor('user_1') } as never);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, id });
    expect(fixture.repository.getMeta(id)?.deleted).toBe(true);
  });
});
