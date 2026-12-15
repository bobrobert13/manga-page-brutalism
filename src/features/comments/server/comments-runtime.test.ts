import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('astro:env/server', () => ({
  COMMENTS_DB_PATH: ':memory:',
  CENTRIFUGO_API_URL: '',
  CENTRIFUGO_API_KEY: '',
}));

import {
  createCommentsRuntime,
  getCommentsRuntime,
  resetCommentsRuntime,
} from './comments-runtime';

afterEach(() => {
  resetCommentsRuntime();
});

describe('comments runtime', () => {
  it('creates a repository and publisher over memory SQLite', () => {
    const runtime = createCommentsRuntime({ dbPath: ':memory:', apiUrl: '', apiKey: '' });
    expect(
      runtime.repository.listComments({ slug: 'x', sort: 'top', page: 1, viewerId: null }).total
    ).toBe(0);
    runtime.db.close();
  });

  it('reuses one singleton per process and can be reset', () => {
    const first = getCommentsRuntime();
    const second = getCommentsRuntime();
    expect(first).toBe(second);
    resetCommentsRuntime();
    expect(getCommentsRuntime()).not.toBe(first);
  });

  it('falls back to memory when the configured path is empty', () => {
    const runtime = createCommentsRuntime({ dbPath: '', apiUrl: '', apiKey: '' });
    expect(runtime.repository.listNotifications('u')).toEqual({ items: [], unreadCount: 0 });
    runtime.db.close();
  });
});
