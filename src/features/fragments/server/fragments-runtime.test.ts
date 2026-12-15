import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('astro:env/server', () => ({
  FRAGMENTS_DB_PATH: ':memory:',
}));

import {
  createFragmentsRuntime,
  getFragmentsRuntime,
  resetFragmentsRuntime,
} from './fragments-runtime';

afterEach(() => {
  resetFragmentsRuntime();
});

describe('fragments runtime', () => {
  it('creates a repository over memory SQLite and can be reset', () => {
    const runtime = createFragmentsRuntime({ dbPath: ':memory:' });
    expect(runtime.repository.listByAuthor('user_1')).toEqual([]);
    runtime.db.close();

    const first = getFragmentsRuntime();
    expect(getFragmentsRuntime()).toBe(first);
    resetFragmentsRuntime();
    expect(getFragmentsRuntime()).not.toBe(first);
  });
});
