import type { AxiosRequestConfig } from 'axios';
import { api } from '@/composables/services/shared/api.client';
import { createServiceError } from '@/composables/services/shared/service-error';
import { toServiceError } from '@/composables/services/shared/service-error.mapper';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { NotificationSubscriptionToken, NotificationsPayload } from '@/types/comments';
import { isMarkReadResult, isNotificationsPayload, isNotificationToken } from './comments.mapper';

export interface NotificationsHttpClient {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig) => Promise<{ data: T }>;
  post: <T = unknown>(url: string, data?: unknown) => Promise<{ data: T }>;
}

export interface MarkReadInput {
  id?: string;
  all?: boolean;
}

export interface NotificationsService {
  list: (signal?: AbortSignal) => Promise<ServiceResult<NotificationsPayload>>;
  markRead: (
    input: MarkReadInput
  ) => Promise<ServiceResult<{ updated: number; unreadCount: number }>>;
  getSubscriptionToken: () => Promise<ServiceResult<NotificationSubscriptionToken>>;
}

export function useNotificationsService(
  options: { client?: NotificationsHttpClient } = {}
): NotificationsService {
  const client = options.client ?? (api as unknown as NotificationsHttpClient);

  async function list(signal?: AbortSignal): Promise<ServiceResult<NotificationsPayload>> {
    try {
      const response = await client.get<unknown>('/notifications', { signal });
      if (!isNotificationsPayload(response.data)) {
        return failure(
          createServiceError('validation', 'El servidor devolvió notificaciones inválidas.')
        );
      }
      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function markRead(
    input: MarkReadInput
  ): Promise<ServiceResult<{ updated: number; unreadCount: number }>> {
    try {
      const response = await client.post<unknown>('/notifications/read', input);
      if (!isMarkReadResult(response.data)) {
        return failure(createServiceError('validation', 'El servidor no confirmó la lectura.'));
      }
      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  async function getSubscriptionToken(): Promise<ServiceResult<NotificationSubscriptionToken>> {
    try {
      const response = await client.get<unknown>('/notifications/token');
      if (!isNotificationToken(response.data)) {
        return failure(createServiceError('validation', 'El servidor no devolvió un token.'));
      }
      return success(response.data);
    } catch (error) {
      return failure(toServiceError(error));
    }
  }

  return { list, markRead, getSubscriptionToken };
}
