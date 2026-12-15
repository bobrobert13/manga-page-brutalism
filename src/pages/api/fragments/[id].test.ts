import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestFragmentsRuntime,
  jsonRequest,
  localsFor,
  testFragmentInput,
  type TestFragmentsRuntime,
} from '../../../../tests/fixtures/fragments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestFragmentsRuntime['runtime'] | null,
}));
vi.mock('@/features/fragments/server/fragments-runtime', () => ({
  getFragmentsRuntime: () => hoisted.runtime,
}));

import { DELETE, PATCH } from './[id]';

let fixture: TestFragmentsRuntime;

beforeEach(() => {
  fixture = createTestFragmentsRuntime();
  hoisted.runtime = fixture.runtime;
});

function seed(authorId = 'user_1') {
  const actor = {
    id: authorId,
    handle: authorId === 'user_1' ? 'guts' : 'casca',
    name: 'Lector',
    avatarUrl: null,
  };
  return fixture.repository.createFragment(testFragmentInput({ actor, now: 100 })).id;
}

describe('PATCH /api/fragments/[id]', () => {
  it('guards session, id, body, fields and ownership', async () => {
    const id = seed();
    expect(
      (await PATCH({ params: { id }, request: jsonRequest({}), locals: localsFor(null) } as never))
        .status
    ).toBe(401);
    expect(
      (await PATCH({ params: {}, request: jsonRequest({}), locals: localsFor('user_1') } as never))
        .status
    ).toBe(400);
    expect(
      (
        await PATCH({
          params: { id },
          request: jsonRequest('nope', 'PATCH'),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PATCH({
          params: { id },
          request: jsonRequest({}),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PATCH({
          params: { id },
          request: jsonRequest({ visibility: 'friends' }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PATCH({
          params: { id },
          request: jsonRequest({ thought: 'x'.repeat(281) }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await PATCH({
          params: { id },
          request: jsonRequest({ thought: 'ajeno' }),
          locals: localsFor('user_2'),
        } as never)
      ).status
    ).toBe(404);
    expect(
      (
        await PATCH({
          params: { id: 'missing' },
          request: jsonRequest({ thought: 'x' }),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(404);
  });

  it('updates thought (including clearing it) and visibility for the owner', async () => {
    const id = seed();
    const updated = await PATCH({
      params: { id },
      request: jsonRequest({ thought: '  nuevo pensamiento  ', visibility: 'private' }),
      locals: localsFor('user_1'),
    } as never);
    expect(updated.status).toBe(200);
    const { fragment } = await updated.json();
    expect(fragment.thought).toBe('nuevo pensamiento');
    expect(fragment.visibility).toBe('private');
    expect(fixture.repository.getPublicFragment(id)).toBeNull();

    const cleared = await PATCH({
      params: { id },
      request: jsonRequest({ thought: '   ' }),
      locals: localsFor('user_1'),
    } as never);
    expect((await cleared.json()).fragment).toMatchObject({ thought: null, visibility: 'private' });
  });
});

describe('DELETE /api/fragments/[id]', () => {
  it('guards session and id, and only deletes owned fragments', async () => {
    const id = seed();
    expect((await DELETE({ params: { id }, locals: localsFor(null) } as never)).status).toBe(401);
    expect((await DELETE({ params: {}, locals: localsFor('user_1') } as never)).status).toBe(400);
    expect((await DELETE({ params: { id }, locals: localsFor('user_2') } as never)).status).toBe(
      404
    );

    const response = await DELETE({ params: { id }, locals: localsFor('user_1') } as never);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, id });
    expect(fixture.repository.listByAuthor('user_1')).toEqual([]);
    expect((await DELETE({ params: { id }, locals: localsFor('user_1') } as never)).status).toBe(
      404
    );
  });
});
