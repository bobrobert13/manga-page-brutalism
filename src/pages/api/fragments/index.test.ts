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
  catalog: {
    getBySlug: vi.fn(),
    getChapters: vi.fn(),
    getChapterPageCount: vi.fn(),
  },
  getProfile: vi.fn(),
}));

vi.mock('@/features/fragments/server/fragments-runtime', () => ({
  getFragmentsRuntime: () => hoisted.runtime,
}));
vi.mock('@/composables/services/catalog', () => ({
  useConfiguredCatalogService: () => hoisted.catalog,
}));
vi.mock('@/composables/services/account/useAccountService', () => ({
  useAccountService: () => ({ getProfile: hoisted.getProfile }),
}));

import { GET, POST } from './index';

let fixture: TestFragmentsRuntime;

const MANGA = {
  slug: 'berserk',
  title: 'Berserk',
  coverColor: '1a0a0a',
  coverPattern: 'cross',
  acronym: 'BK',
};

function profileFor(userId: string, username: string | null = 'guts') {
  return {
    ok: true,
    data: {
      id: userId,
      username,
      firstName: 'Guts',
      lastName: null,
      primaryEmail: null,
      imageUrl: '',
      createdAt: 0,
    },
  };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    mangaSlug: 'berserk',
    chapterNumber: 374,
    layout: 'vertical',
    thought: '  Una página brutal.  ',
    crops: [{ page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 }],
    ...overrides,
  };
}

beforeEach(() => {
  fixture = createTestFragmentsRuntime();
  hoisted.runtime = fixture.runtime;
  hoisted.catalog.getBySlug.mockResolvedValue({ ok: true, data: MANGA });
  hoisted.catalog.getChapters.mockResolvedValue({
    ok: true,
    data: [{ number: '374', title: 'El fin de un viaje' }],
  });
  hoisted.catalog.getChapterPageCount.mockResolvedValue({ ok: true, data: 18 });
  hoisted.getProfile.mockImplementation(async (userId: string) => profileFor(userId));
});

describe('GET /api/fragments', () => {
  it('requires a session and lists all own fragments newest first', async () => {
    expect((await GET({ locals: localsFor(null) } as never)).status).toBe(401);

    fixture.repository.createFragment(testFragmentInput({ now: 100 }));
    fixture.repository.createFragment(
      testFragmentInput({ now: 200, visibility: 'private', thought: null })
    );

    const response = await GET({ locals: localsFor('user_1') } as never);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await response.json();
    expect(body.fragments).toHaveLength(2);
    expect(body.fragments[0].visibility).toBe('private');

    const other = await GET({ locals: localsFor('user_2') } as never);
    expect((await other.json()).fragments).toEqual([]);
  });
});

describe('POST /api/fragments', () => {
  it('rejects anonymous, malformed and incomplete requests before touching the catalog', async () => {
    expect(
      (await POST({ request: jsonRequest({}), locals: localsFor(null) } as never)).status
    ).toBe(401);
    expect(
      (await POST({ request: jsonRequest('nope'), locals: localsFor('user_1') } as never)).status
    ).toBe(400);
    expect(
      (
        await POST({
          request: jsonRequest(validPayload({ mangaSlug: ' ' })),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(
      (
        await POST({
          request: jsonRequest(validPayload({ chapterNumber: 0 })),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(400);
    expect(hoisted.catalog.getBySlug).not.toHaveBeenCalled();
  });

  it('maps catalog failures to 404/503 without writing', async () => {
    hoisted.catalog.getBySlug.mockResolvedValueOnce({
      ok: false,
      error: { status: 404, message: 'no' },
    });
    expect(
      (
        await POST({
          request: jsonRequest(validPayload()),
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
          request: jsonRequest(validPayload()),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(503);

    hoisted.catalog.getChapters.mockResolvedValueOnce({
      ok: false,
      error: { status: 404, message: 'no' },
    });
    expect(
      (
        await POST({
          request: jsonRequest(validPayload()),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(404);

    hoisted.catalog.getChapters.mockResolvedValueOnce({
      ok: true,
      data: [{ number: '373', title: 'Otro' }],
    });
    expect(
      (
        await POST({
          request: jsonRequest(validPayload()),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(404);

    hoisted.catalog.getChapterPageCount.mockResolvedValueOnce({
      ok: false,
      error: { status: 500, message: 'boom' },
    });
    expect(
      (
        await POST({
          request: jsonRequest(validPayload()),
          locals: localsFor('user_1'),
        } as never)
      ).status
    ).toBe(503);
  });

  it('validates crops/draft against the chapter page count', async () => {
    const response = await POST({
      request: jsonRequest(
        validPayload({ crops: [{ page: 99, x: 0, y: 0, width: 1, height: 1 }] })
      ),
      locals: localsFor('user_1'),
    } as never);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('invalid_fragment');
  });

  it('requires a resolvable Clerk profile with username and reports lookup failure', async () => {
    hoisted.getProfile.mockResolvedValueOnce({
      ok: false,
      error: { code: 'unavailable', message: 'no', status: 503 },
    });
    const unavailable = await POST({
      request: jsonRequest(validPayload()),
      locals: localsFor('user_1'),
    } as never);
    expect(unavailable.status).toBe(503);
    expect((await unavailable.json()).error).toBe('profile_unavailable');

    hoisted.getProfile.mockResolvedValueOnce(profileFor('user_1', null));
    const missingUsername = await POST({
      request: jsonRequest(validPayload()),
      locals: localsFor('user_1'),
    } as never);
    expect(missingUsername.status).toBe(400);
    expect((await missingUsername.json()).error).toBe('username_required');
  });

  it('stores canonical catalog metadata, normalized thought and returns 201', async () => {
    const response = await POST({
      request: jsonRequest(
        validPayload({
          title: 'Título falso',
          crops: [
            { page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 },
            { page: 3, x: 0, y: 0, width: 1, height: 1 },
          ],
          layout: 'horizontal',
        })
      ),
      locals: localsFor('user_1'),
    } as never);

    expect(response.status).toBe(201);
    const { fragment } = await response.json();
    expect(fragment).toMatchObject({
      author: { id: 'user_1', handle: 'guts', name: 'Guts' },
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
      layout: 'horizontal',
      thought: 'Una página brutal.',
      visibility: 'public',
      crops: [
        { page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 },
        { page: 3, x: 0, y: 0, width: 1, height: 1 },
      ],
    });
    expect(fixture.repository.listByAuthor('user_1')).toHaveLength(1);
  });

  it('falls back to a neutral chapter title if the chapter has none', async () => {
    hoisted.catalog.getChapters.mockResolvedValueOnce({
      ok: true,
      data: [{ number: '374', title: '' }],
    });
    const response = await POST({
      request: jsonRequest(validPayload()),
      locals: localsFor('user_1'),
    } as never);
    const { fragment } = await response.json();
    expect(fragment.source.chapterTitle).toBe('Capítulo 374');
  });
});
