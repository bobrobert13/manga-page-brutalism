import { vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openCommentsDatabase } from '@/features/comments/server/comments-db';
import {
  createCommentsRepository,
  type CommentsRepository,
} from '@/features/comments/server/comments.repository';
import type { CommentsRuntime } from '@/features/comments/server/comments-runtime';

export interface TestCommentsRuntime {
  db: DatabaseSync;
  repository: CommentsRepository;
  publish: ReturnType<typeof vi.fn>;
  runtime: CommentsRuntime;
}

export function createTestCommentsRuntime(): TestCommentsRuntime {
  const db = openCommentsDatabase(':memory:');
  const repository = createCommentsRepository(db);
  const publish = vi.fn().mockResolvedValue(undefined);
  return {
    db,
    repository,
    publish,
    runtime: {
      db,
      repository,
      publisher: { publish },
    },
  };
}

export function jsonRequest(body: unknown, method = 'POST'): Request {
  return new Request('http://localhost/api/test', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

export function localsFor(userId: string | null) {
  return { auth: () => ({ userId }) } as never;
}
