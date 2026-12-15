/**
 * Servicio HTTP de fragmentos. El endpoint interno resuelve la sesión con la
 * cookie de Clerk; la factoría no captura tokens ni estado reactivo.
 */
import type { AxiosRequestConfig } from 'axios';
import { api } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { Fragment, FragmentDraft, FragmentUpdate } from '@/types/fragments';
import {
  isDeletedFragmentResponse,
  isFragmentResponse,
  isFragmentsListResponse,
} from './fragments.mapper';

export interface FragmentsHttpClient {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ) => Promise<{ data: T }>;
  patch: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ) => Promise<{ data: T }>;
  delete: <T = unknown>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
}

export interface FragmentsService {
  listMine: (options?: { signal?: AbortSignal }) => Promise<ServiceResult<Fragment[]>>;
  createFragment: (
    draft: FragmentDraft,
    options?: { signal?: AbortSignal }
  ) => Promise<ServiceResult<Fragment>>;
  updateFragment: (
    id: string,
    patch: FragmentUpdate,
    options?: { signal?: AbortSignal }
  ) => Promise<ServiceResult<Fragment>>;
  deleteFragment: (id: string) => Promise<ServiceResult<{ id: string }>>;
}

export function useFragmentsService(
  options: { client?: FragmentsHttpClient } = {}
): FragmentsService {
  const client = options.client ?? (api as unknown as FragmentsHttpClient);

  async function listMine(request: { signal?: AbortSignal } = {}) {
    try {
      const response = await client.get<unknown>('/fragments', { signal: request.signal });
      if (!isFragmentsListResponse(response.data)) {
        return failure(
          createServiceError('validation', 'El servidor devolvió fragmentos inválidos.')
        );
      }
      return success(response.data.fragments);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function createFragment(draft: FragmentDraft, request: { signal?: AbortSignal } = {}) {
    try {
      const response = await client.post<unknown>('/fragments', draft, {
        signal: request.signal,
      });
      if (!isFragmentResponse(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió el fragmento.'));
      }
      return success(response.data.fragment);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function updateFragment(
    id: string,
    patch: FragmentUpdate,
    request: { signal?: AbortSignal } = {}
  ) {
    try {
      const response = await client.patch<unknown>(`/fragments/${encodeURIComponent(id)}`, patch, {
        signal: request.signal,
      });
      if (!isFragmentResponse(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió el fragmento.'));
      }
      return success(response.data.fragment);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function deleteFragment(id: string) {
    try {
      const response = await client.delete<unknown>(`/fragments/${encodeURIComponent(id)}`);
      if (!isDeletedFragmentResponse(response.data)) {
        return failure(
          createServiceError('validation', 'El servidor no confirmó el borrado del fragmento.')
        );
      }
      return success({ id: response.data.id });
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { listMine, createFragment, updateFragment, deleteFragment };
}
