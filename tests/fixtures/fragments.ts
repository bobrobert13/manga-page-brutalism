import { openFragmentsDatabase } from '@/features/fragments/server/fragments-db';
import {
  createFragmentsRepository,
  type CreateFragmentInput,
  type FragmentsRepository,
} from '@/features/fragments/server/fragments.repository';
import type { FragmentsRuntime } from '@/features/fragments/server/fragments-runtime';
import type { DatabaseSync } from 'node:sqlite';

export interface TestFragmentsRuntime {
  db: DatabaseSync;
  repository: FragmentsRepository;
  runtime: FragmentsRuntime;
}

export function testFragmentInput(
  overrides: Partial<CreateFragmentInput> = {}
): CreateFragmentInput {
  return {
    actor: {
      id: 'user_1',
      handle: 'guts',
      name: 'Guts',
      avatarUrl: 'https://images.test/guts.png',
    },
    source: {
      mangaSlug: 'berserk',
      mangaTitle: 'Berserk',
      chapterNumber: 374,
      chapterTitle: 'El fin de un viaje',
      coverColor: '1a0a0a',
      coverPattern: 'cross',
      acronym: 'BK',
      pageCount: 18,
    },
    layout: 'vertical',
    thought: 'Una página brutal.',
    visibility: 'public',
    crops: [{ page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 }],
    now: 1_700_000_000_000,
    ...overrides,
  };
}

export function createTestFragmentsRuntime(): TestFragmentsRuntime {
  const db = openFragmentsDatabase(':memory:');
  const repository = createFragmentsRepository(db);
  return { db, repository, runtime: { db, repository } };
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
