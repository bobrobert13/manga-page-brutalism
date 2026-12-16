import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestFragmentsRuntime,
  testFragmentInput,
  type TestFragmentsRuntime,
} from '../../../../../tests/fixtures/fragments';

const hoisted = vi.hoisted(() => ({
  runtime: null as TestFragmentsRuntime['runtime'] | null,
  render: vi.fn(),
}));

vi.mock('@/features/fragments/server/fragments-runtime', () => ({
  getFragmentsRuntime: () => hoisted.runtime,
}));
vi.mock('@/features/fragments/server/og-card', () => ({
  renderFragmentOgCard: (...args: unknown[]) => hoisted.render(...args),
}));

import { GET } from './[id]';

let fixture: TestFragmentsRuntime;

beforeEach(() => {
  fixture = createTestFragmentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.render.mockResolvedValue(new Uint8Array([137, 80, 78, 71]));
});

function seed(visibility: 'public' | 'private' = 'public') {
  return fixture.repository.createFragment(testFragmentInput({ visibility })).id;
}

describe('GET /api/og/fragment/[id]', () => {
  it('rejects missing, unknown and private fragments', async () => {
    expect((await GET({ params: {} } as never)).status).toBe(400);
    expect((await GET({ params: { id: 'missing' } } as never)).status).toBe(404);

    const hiddenId = seed('private');
    expect((await GET({ params: { id: hiddenId } } as never)).status).toBe(404);
    expect(hoisted.render).not.toHaveBeenCalled();
  });

  it('renders a public PNG without caching mutable visibility', async () => {
    const id = seed();
    const response = await GET({ params: { id } } as never);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(hoisted.render).toHaveBeenCalledWith(expect.objectContaining({ id }));
  });
});
