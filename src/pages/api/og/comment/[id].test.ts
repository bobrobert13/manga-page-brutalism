import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestCommentsRuntime,
  type TestCommentsRuntime,
} from '../../../../../tests/fixtures/comments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestCommentsRuntime['runtime'] | null,
  getBySlug: vi.fn(),
  render: vi.fn(),
}));

vi.mock('@/features/comments/server/comments-runtime', () => ({
  getCommentsRuntime: () => hoisted.runtime,
}));
vi.mock('@/composables/services/catalog', () => ({
  useConfiguredCatalogService: () => ({ getBySlug: hoisted.getBySlug }),
}));
vi.mock('@/features/comments/server/og-card', () => ({
  renderCommentCard: (...args: unknown[]) => hoisted.render(...args),
}));

import { GET } from './[id]';

let fixture: TestCommentsRuntime;

beforeEach(() => {
  fixture = createTestCommentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.getBySlug.mockResolvedValue({ ok: true, data: { title: 'Berserk' } });
  hoisted.render.mockResolvedValue(new Uint8Array([137, 80, 78, 71]));
});

function seed() {
  const created = fixture.repository.createComment({
    slug: 'berserk',
    actor: { id: 'user_1', name: 'Guts', avatarUrl: null },
    body: 'hola',
    favoriteChapter: '2',
    parentId: null,
    now: 1,
  });
  if (!created.ok) throw new Error('seed');
  return created.data.comment.id;
}

describe('GET /api/og/comment/[id]', () => {
  it('rejects missing, unknown and deleted comments', async () => {
    expect((await GET({ params: {} } as never)).status).toBe(400);
    expect((await GET({ params: { id: 'missing' } } as never)).status).toBe(404);

    const id = seed();
    fixture.repository.deleteComment({ id, actorId: 'user_1', now: 2 });
    expect((await GET({ params: { id } } as never)).status).toBe(404);
    expect(hoisted.render).not.toHaveBeenCalled();
  });

  it('renders a PNG with public caching and falls back to the slug title', async () => {
    const id = seed();
    hoisted.getBySlug.mockResolvedValueOnce({ ok: false, error: {} });

    const response = await GET({ params: { id } } as never);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toContain('public');
    expect(hoisted.render).toHaveBeenCalledWith({
      meta: expect.objectContaining({ id, authorName: 'Guts' }),
      mangaTitle: 'berserk',
    });
  });
});
