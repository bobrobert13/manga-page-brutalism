import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestCommentsRuntime,
  jsonRequest,
  localsFor,
  type TestCommentsRuntime,
} from '../../../../tests/fixtures/comments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestCommentsRuntime['runtime'] | null,
  secret: 'unit-test-secret',
}));
vi.mock('@/features/comments/server/comments-runtime', () => ({
  getCommentsRuntime: () => hoisted.runtime,
}));
vi.mock('astro:env/server', () => ({
  get CENTRIFUGO_TOKEN_SECRET() {
    return hoisted.secret;
  },
}));

import { GET as listNotifications } from './index';
import { POST as markRead } from './read';
import { GET as getToken } from './token';

let fixture: TestCommentsRuntime;

beforeEach(() => {
  fixture = createTestCommentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.secret = 'unit-test-secret';
});

function seedReply() {
  const root = fixture.repository.createComment({
    slug: 'berserk',
    actor: { id: 'user_1', name: 'Guts', avatarUrl: null },
    body: 'hola',
    favoriteChapter: null,
    parentId: null,
    now: 1,
  });
  if (!root.ok) throw new Error('seed');
  fixture.repository.createComment({
    slug: 'berserk',
    actor: { id: 'user_2', name: 'Casca', avatarUrl: null },
    body: 'respuesta',
    favoriteChapter: null,
    parentId: root.data.comment.id,
    now: 2,
  });
}

describe('notifications endpoints', () => {
  it('lists notifications only for the signed-in user', async () => {
    seedReply();
    expect((await listNotifications({ locals: localsFor(null) } as never)).status).toBe(401);
    const response = await listNotifications({ locals: localsFor('user_1') } as never);
    const body = await response.json();
    expect(body.unreadCount).toBe(1);
    expect(body.items[0].type).toBe('reply');
  });

  it('marks one or all notifications as read', async () => {
    seedReply();
    const id = fixture.repository.listNotifications('user_1').items[0].id;

    expect(
      (await markRead({ request: jsonRequest({}), locals: localsFor(null) } as never)).status
    ).toBe(401);
    expect(
      (await markRead({ request: jsonRequest('bad'), locals: localsFor('user_1') } as never)).status
    ).toBe(400);
    expect(
      (await markRead({ request: jsonRequest({}), locals: localsFor('user_1') } as never)).status
    ).toBe(400);

    const one = await markRead({
      request: jsonRequest({ id }),
      locals: localsFor('user_1'),
    } as never);
    expect(await one.json()).toEqual({ updated: 1, unreadCount: 0 });

    const all = await markRead({
      request: jsonRequest({ all: true }),
      locals: localsFor('user_1'),
    } as never);
    expect(await all.json()).toEqual({ updated: 0, unreadCount: 0 });
  });

  it('issues a notification subscription token or fails without secret', async () => {
    expect((await getToken({ locals: localsFor(null) } as never)).status).toBe(401);
    const ok = await getToken({ locals: localsFor('user_1') } as never);
    const body = await ok.json();
    expect(ok.status).toBe(200);
    expect(body.channel).toBe('notifications:user_1');
    expect(body.token.split('.')).toHaveLength(3);

    hoisted.secret = '';
    expect((await getToken({ locals: localsFor('user_1') } as never)).status).toBe(503);
  });
});
