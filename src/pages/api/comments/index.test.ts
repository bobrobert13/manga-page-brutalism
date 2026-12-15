import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestCommentsRuntime,
  jsonRequest,
  localsFor,
  type TestCommentsRuntime,
} from '../../../../tests/fixtures/comments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestCommentsRuntime['runtime'] | null,
  catalog: {
    getBySlug: vi.fn(),
    getChapters: vi.fn(),
  },
  getProfile: vi.fn(),
}));

vi.mock('@/features/comments/server/comments-runtime', () => ({
  getCommentsRuntime: () => hoisted.runtime,
}));
vi.mock('@/composables/services/catalog', () => ({
  useConfiguredCatalogService: () => hoisted.catalog,
}));
vi.mock('@/composables/services/account/useAccountService', () => ({
  useAccountService: () => ({ getProfile: hoisted.getProfile }),
}));

import { GET, POST } from './index';

let fixture: TestCommentsRuntime;

function profileFor(userId: string) {
  return {
    ok: true,
    data: {
      id: userId,
      username: 'guts',
      firstName: 'Guts',
      lastName: null,
      primaryEmail: null,
      imageUrl: '',
      createdAt: 0,
    },
  };
}

beforeEach(() => {
  fixture = createTestCommentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.catalog.getBySlug.mockResolvedValue({ ok: true, data: { title: 'Berserk' } });
  hoisted.catalog.getChapters.mockResolvedValue({
    ok: true,
    data: [{ number: '1' }, { number: '3' }],
  });
  hoisted.getProfile.mockImplementation(async (userId: string) => profileFor(userId));
});

describe('GET /api/comments', () => {
  it('requires a manga slug and returns the page payload', async () => {
    const missing = await GET({
      url: new URL('http://test/api/comments'),
      locals: localsFor(null),
    } as never);
    expect(missing.status).toBe(400);

    fixture.repository.createComment({
      slug: 'berserk',
      actor: { id: 'user_1', name: 'Guts', avatarUrl: null },
      body: 'hola',
      favoriteChapter: '1',
      parentId: null,
      now: 1,
    });

    const response = await GET({
      url: new URL('http://test/api/comments?slug=berserk&sort=recent&page=1&comment=x'),
      locals: localsFor('user_1'),
    } as never);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.page).toBe(1);
    expect(body.comments[0].myReaction).toBeNull();
  });
});

describe('POST /api/comments', () => {
  it('rejects anonymous, malformed, and incomplete requests', async () => {
    expect(
      (await POST({ request: jsonRequest({}), locals: localsFor(null) } as never)).status
    ).toBe(401);
    expect(
      (await POST({ request: jsonRequest('nope'), locals: localsFor('user_1') } as never)).status
    ).toBe(400);
    expect(
      (await POST({ request: jsonRequest({ body: 'x' }), locals: localsFor('user_1') } as never))
        .status
    ).toBe(400);
    expect(
      (
        await POST({
          request: jsonRequest({ slug: 'berserk' }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
  });

  it('maps catalog and validation failures without writing', async () => {
    hoisted.catalog.getBySlug.mockResolvedValueOnce({
      ok: false,
      error: { status: 404, message: 'no' },
    });
    expect(
      (
        await POST({
          request: jsonRequest({ slug: 'nope', body: 'hola' }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(404);

    hoisted.catalog.getBySlug.mockResolvedValueOnce({
      ok: false,
      error: { status: 500, message: 'boom' },
    });
    expect(
      (
        await POST({
          request: jsonRequest({ slug: 'berserk', body: 'hola' }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(503);

    hoisted.catalog.getChapters.mockResolvedValueOnce({ ok: false, error: {} });
    const created = await POST({
      request: jsonRequest({ slug: 'berserk', body: '  hola  ', favoriteChapter: '3' }),
      locals: localsFor('user_1'),
    } as never);
    expect(created.status).toBe(201);

    const invalidChapter = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'hola', favoriteChapter: '99' }),
      locals: localsFor('user_1'),
    } as never);
    expect(invalidChapter.status).toBe(400);

    const empty = await POST({
      request: jsonRequest({ slug: 'berserk', body: '   ' }),
      locals: localsFor('user_1'),
    } as never);
    expect(empty.status).toBe(400);
  });

  it('creates a root comment and publishes when a reply notifies another reader', async () => {
    const first = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'primero', favoriteChapter: '1' }),
      locals: localsFor('user_1'),
    } as never);
    expect(first.status).toBe(201);
    const root = (await first.json()).comment;
    expect(root.body).toBe('primero');
    expect(root.favoriteChapter).toBe('1');

    const reply = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'respuesta', parentId: root.id }),
      locals: localsFor('user_2'),
    } as never);
    expect(reply.status).toBe(201);
    expect(fixture.publish).toHaveBeenCalledWith({
      userId: 'user_1',
      commentId: expect.any(String),
      type: 'reply',
    });
  });

  it('maps reply errors to conflict, not found and validation statuses', async () => {
    const first = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'primero' }),
      locals: localsFor('user_1'),
    } as never);
    const root = (await first.json()).comment;
    const reply = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'respuesta', parentId: root.id }),
      locals: localsFor('user_2'),
    } as never);
    const replyId = (await reply.json()).comment.id;

    const nested = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'x', parentId: replyId }),
      locals: localsFor('user_1'),
    } as never);
    expect(nested.status).toBe(400);

    fixture.repository.deleteComment({ id: root.id, actorId: 'user_1', now: Date.now() });
    const onDeleted = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'x', parentId: root.id }),
      locals: localsFor('user_2'),
    } as never);
    expect(onDeleted.status).toBe(409);

    const missingParent = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'x', parentId: 'missing' }),
      locals: localsFor('user_2'),
    } as never);
    expect(missingParent.status).toBe(404);
  });

  it('falls back to Lector when Clerk fails', async () => {
    hoisted.getProfile.mockResolvedValueOnce({ ok: false, error: {} });
    const response = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'hola' }),
      locals: localsFor('user_9'),
    } as never);
    expect((await response.json()).comment.author.name).toBe('Lector');
  });

  it('returns 429 after the rate limit window fills', async () => {
    for (let index = 0; index < 10; index += 1) {
      fixture.repository.createComment({
        slug: 'berserk',
        actor: { id: 'user_1', name: 'Guts', avatarUrl: null },
        body: `c${index}`,
        favoriteChapter: null,
        parentId: null,
        now: Date.now(),
      });
    }

    const blocked = await POST({
      request: jsonRequest({ slug: 'berserk', body: 'uno más' }),
      locals: localsFor('user_1'),
    } as never);
    expect(blocked.status).toBe(429);
  });
});
