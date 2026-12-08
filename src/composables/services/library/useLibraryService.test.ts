import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import type { ApiClient } from '@/composables/services/shared/api.client';
import { libraryServiceContract } from '../../../../tests/contracts/libraryService.contract';
import {
  LIBRARY_API_URL,
  LIBRARY_FIXED_NOW,
  libraryHandlers,
} from '../../../../tests/mocks/library.handlers';
import { mockServer } from '../../../../tests/mocks/server';
import { useLibraryService } from './useLibraryService';

libraryServiceContract('HTTP', () => {
  mockServer.use(...libraryHandlers);
  return useLibraryService({
    client: axios.create({ baseURL: LIBRARY_API_URL }),
    getToken: () => 'reader-contract',
  });
});

function clientReturning(payload: unknown): ApiClient {
  return {
    async get<T>() {
      return { data: payload as T };
    },
  };
}

const VALID_SUMMARY = {
  reading: [
    {
      manga: MANGAS[0],
      shelf: LIBRARY_SHELF.reading,
      lastChapter: 374,
      progress: { page: 11, total: 18 },
      updatedAt: new Date(LIBRARY_FIXED_NOW).toISOString(),
    },
  ],
  saved: [],
  source: 'api',
};

describe('useLibraryService', () => {
  it('resolves the token for each request and sends the auth header', async () => {
    let receivedAuthorization: unknown;
    const client: ApiClient = {
      async get<T>(_url: string, config?: AxiosRequestConfig) {
        receivedAuthorization = config?.headers?.Authorization;
        return { data: VALID_SUMMARY as T };
      },
    };
    const getToken = vi.fn().mockResolvedValue('session-token');
    const service = useLibraryService({ client, getToken });

    const result = await service.getSummary();

    expect(result.ok).toBe(true);
    expect(getToken).toHaveBeenCalledOnce();
    expect(receivedAuthorization).toBe('Bearer session-token');
  });

  it('omits authorization when no token provider is configured', async () => {
    let receivedAuthorization: unknown = 'not-called';
    const client: ApiClient = {
      async get<T>(_url: string, config?: AxiosRequestConfig) {
        receivedAuthorization = config?.headers?.Authorization;
        return { data: VALID_SUMMARY as T };
      },
    };

    const result = await useLibraryService({ client }).getSummary();

    expect(result.ok).toBe(true);
    expect(receivedAuthorization).toBeUndefined();
  });

  it('rejects a payload that is not a library summary', async () => {
    const service = useLibraryService({ client: clientReturning({ reading: [], saved: [] }) });

    const result = await service.getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('validation');
  });

  it('rejects entries with an out-of-range progress', async () => {
    const service = useLibraryService({
      client: clientReturning({
        ...VALID_SUMMARY,
        reading: [{ ...VALID_SUMMARY.reading[0], progress: { page: 99, total: 18 } }],
      }),
    });

    const result = await service.getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('validation');
  });

  it('forwards the caller abort signal to the HTTP client', async () => {
    const controller = new AbortController();
    let receivedSignal: AxiosRequestConfig['signal'];
    const client: ApiClient = {
      async get<T>(_url: string, config?: AxiosRequestConfig) {
        receivedSignal = config?.signal;
        return { data: VALID_SUMMARY as T };
      },
    };

    await useLibraryService({ client }).getSummary({ signal: controller.signal });

    expect(receivedSignal).toBe(controller.signal);
  });

  it('normalizes a missing session to an authorization error', async () => {
    mockServer.use(...libraryHandlers);
    const service = useLibraryService({ client: axios.create({ baseURL: LIBRARY_API_URL }) });

    const result = await service.getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('unauthorized');
      expect(result.error.status).toBe(401);
    }
  });

  it('normalizes transport failures', async () => {
    const client: ApiClient = {
      async get() {
        throw new AxiosError('Network unavailable');
      },
    };

    const result = await useLibraryService({ client }).getSummary();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('network');
  });
});
