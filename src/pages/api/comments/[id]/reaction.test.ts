import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestCommentsRuntime,
  jsonRequest,
  localsFor,
  type TestCommentsRuntime,
} from '../../../../../tests/fixtures/comments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestCommentsRuntime['runtime'] | null,
  getProfile: vi.fn(),
}));
vi.mock('@/features/comments/server/comments-runtime', () => ({
  getCommentsRuntime: () => hoisted.runtime,
}));
vi.mock('@/composables/services/account/useAccountService', () => ({
  useAccountService: () => ({ getProfile: hoisted.getProfile }),
}));

import { PUT } from './reaction';

let fixture: TestCommentsRuntime;

beforeEach(() => {
  fixture = createTestCommentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.getProfile.mockImplementation(async (userId: string) => ({
    ok: true,
    data: {
      id: userId,
      username: 'casca',
      firstName: 'Casca',
      lastName: null,
      primaryEmail: null,
      imageUrl: '',
      createdAt: 0,
    },
  }));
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

describe('PUT /api/comments/[id]/reaction', () => {
  it('validates auth, id, body and reaction type', async () => {
    const id = seed();
    expect(
      (
        await PUT({
          params: { id },
          request: jsonRequest({ type: 'like' }, 'PUT'),
          locals: localsFor(null),
        } as never)
      ).status
    ).toBe(401);
    expect(
      (
        await PUT({
          params: {},
          request: jsonRequest({ type: 'like' }, 'PUT'),
          locals: localsFor('user_2'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PUT({
          params: { id },
          request: jsonRequest('bad', 'PUT'),
          locals: localsFor('user_2'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PUT({
          params: { id },
          request: jsonRequest({ type: 'angry' }, 'PUT'),
          locals: localsFor('user_2'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PUT({
          params: { id: 'missing' },
          request: jsonRequest({ type: 'like' }, 'PUT'),
          locals: localsFor('user_2'),
        } as never)
      ).status
    ).toBe(404);
  });

  it('saves a reaction, updates it and removes it with null', async () => {
    const id = seed();
    const first = await PUT({
      params: { id },
      request: jsonRequest({ type: 'heart' }, 'PUT'),
      locals: localsFor('user_2'),
    } as never);
    expect(first.status).toBe(200);
    expect((await first.json()).reaction).toEqual({
      commentId: id,
      reactions: [{ type: 'heart', count: 1 }],
      myReaction: 'heart',
    });
    expect(fixture.publish).toHaveBeenCalledWith({
      userId: 'user_1',
      commentId: id,
      type: 'reaction',
    });

    const removed = await PUT({
      params: { id },
      request: jsonRequest({ type: null }, 'PUT'),
      locals: localsFor('user_2'),
    } as never);
    expect((await removed.json()).reaction.reactions).toEqual([]);
  });

  it('rejects reactions on deleted comments and falls back without Clerk profile', async () => {
    const id = seed();
    fixture.repository.deleteComment({ id, actorId: 'user_1', now: 2 });
    const deleted = await PUT({
      params: { id },
      request: jsonRequest({ type: 'like' }, 'PUT'),
      locals: localsFor('user_2'),
    } as never);
    expect(deleted.status).toBe(409);

    const liveId = seed();
    hoisted.getProfile.mockResolvedValueOnce({ ok: false, error: {} });
    const fallback = await PUT({
      params: { id: liveId },
      request: jsonRequest({ type: 'like' }, 'PUT'),
      locals: localsFor('user_3'),
    } as never);
    expect(fallback.status).toBe(200);
  });
});
