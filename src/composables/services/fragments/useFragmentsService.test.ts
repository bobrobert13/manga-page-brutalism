import { describe, expect, it, vi } from 'vitest';
import {
  isDeletedFragmentResponse,
  isFragment,
  isFragmentResponse,
  isFragmentsListResponse,
} from './fragments.mapper';
import { useFragmentsService, type FragmentsHttpClient } from './useFragmentsService';

const FRAGMENT = {
  id: 'f1',
  author: { id: 'u1', handle: 'guts', name: 'Guts', avatarUrl: null },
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
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const DRAFT = {
  mangaSlug: 'berserk',
  chapterNumber: 374,
  layout: 'vertical' as const,
  thought: 'Una página brutal.',
  crops: FRAGMENT.crops,
};

function client(overrides: Partial<FragmentsHttpClient> = {}): FragmentsHttpClient {
  return {
    get: vi.fn().mockResolvedValue({ data: { fragments: [FRAGMENT] } }),
    post: vi.fn().mockResolvedValue({ data: { fragment: FRAGMENT } }),
    patch: vi
      .fn()
      .mockResolvedValue({ data: { fragment: { ...FRAGMENT, visibility: 'private' } } }),
    delete: vi.fn().mockResolvedValue({ data: { ok: true, id: 'f1' } }),
    ...overrides,
  };
}

describe('fragments mapper', () => {
  it('accepts a valid fragment and rejects broken shapes', () => {
    expect(isFragment(FRAGMENT)).toBe(true);
    expect(isFragment({ ...FRAGMENT, layout: 'grid' })).toBe(false);
    expect(isFragment({ ...FRAGMENT, crops: [{ page: 1.5 }] })).toBe(false);
    expect(isFragment({ ...FRAGMENT, source: { ...FRAGMENT.source, coverPattern: 'nope' } })).toBe(
      false
    );
    expect(isFragmentsListResponse({ fragments: [FRAGMENT] })).toBe(true);
    expect(isFragmentsListResponse({ fragments: [{}] })).toBe(false);
    expect(isFragmentResponse({ fragment: FRAGMENT })).toBe(true);
    expect(isFragmentResponse({ fragment: null })).toBe(false);
    expect(isDeletedFragmentResponse({ ok: true, id: 'f1' })).toBe(true);
    expect(isDeletedFragmentResponse({ ok: false })).toBe(false);
  });
});

describe('useFragmentsService', () => {
  it('lists, creates, updates and deletes fragments with encoded ids', async () => {
    const http = client();
    const service = useFragmentsService({ client: http });
    const signal = new AbortController().signal;

    expect(await service.listMine({ signal })).toEqual({ ok: true, data: [FRAGMENT] });
    expect(http.get).toHaveBeenCalledWith('/fragments', { signal });

    expect(await service.createFragment(DRAFT, { signal })).toEqual({
      ok: true,
      data: FRAGMENT,
    });
    expect(http.post).toHaveBeenCalledWith('/fragments', DRAFT, { signal });

    expect(await service.updateFragment('f 1', { thought: 'hola' })).toEqual({
      ok: true,
      data: { ...FRAGMENT, visibility: 'private' },
    });
    expect(http.patch).toHaveBeenCalledWith(
      '/fragments/f%201',
      { thought: 'hola' },
      {
        signal: undefined,
      }
    );

    expect(await service.deleteFragment('f 1')).toEqual({ ok: true, data: { id: 'f1' } });
    expect(http.delete).toHaveBeenCalledWith('/fragments/f%201');
  });

  it('maps invalid payloads and transport failures to ServiceError', async () => {
    const http = client({
      get: vi.fn().mockResolvedValue({ data: { nope: true } }),
      post: vi.fn().mockRejectedValue(new Error('offline')),
      patch: vi.fn().mockResolvedValue({ data: { fragment: null } }),
      delete: vi.fn().mockResolvedValue({ data: { ok: false } }),
    });
    const service = useFragmentsService({ client: http });

    const listed = await service.listMine();
    expect(listed.ok).toBe(false);
    if (!listed.ok) expect(listed.error.code).toBe('validation');

    const created = await service.createFragment(DRAFT);
    expect(created.ok).toBe(false);
    if (!created.ok) expect(created.error.code).toBe('unknown');

    const updated = await service.updateFragment('f1', { visibility: 'private' });
    expect(updated.ok).toBe(false);
    if (!updated.ok) expect(updated.error.code).toBe('validation');

    const deleted = await service.deleteFragment('f1');
    expect(deleted.ok).toBe(false);
    if (!deleted.ok) expect(deleted.error.code).toBe('validation');
  });

  it('uses the shared Axios api client by default', () => {
    const service = useFragmentsService();
    expect(typeof service.listMine).toBe('function');
  });
});
