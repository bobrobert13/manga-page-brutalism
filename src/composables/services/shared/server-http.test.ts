import { describe, expect, it } from 'vitest';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sessionUserId,
  unauthorizedResponse,
} from './server-http';

describe('comment API http helpers', () => {
  it('serializes private JSON with no-store caching', async () => {
    const response = jsonResponse({ ok: true }, 201);
    expect(response.status).toBe(201);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ ok: true });
  });

  it('builds error bodies', async () => {
    const response = errorResponse('bad_request', 'Falta el slug.', 400);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'bad_request', message: 'Falta el slug.' });
  });

  it('parses only JSON objects', async () => {
    expect(
      await readJsonBody(new Request('http://test', { method: 'POST', body: '{"a":1}' }))
    ).toEqual({
      a: 1,
    });
    expect(
      await readJsonBody(new Request('http://test', { method: 'POST', body: '[1]' }))
    ).toBeNull();
    expect(
      await readJsonBody(new Request('http://test', { method: 'POST', body: 'not json' }))
    ).toBeNull();
  });

  it('reads the session user defensively', () => {
    expect(sessionUserId({ auth: () => ({ userId: 'user_1' }) } as never)).toBe('user_1');
    expect(sessionUserId({ auth: () => ({ userId: null }) } as never)).toBeNull();
    expect(sessionUserId({} as never)).toBeNull();
    expect(unauthorizedResponse().status).toBe(401);
  });
});
