/**
 * Publicación de señales de notificación en Centrifugo vía HTTP API.
 *
 * La fila ya quedó persistida en SQLite: el push en tiempo real es best-effort.
 * Un fallo de red no revierte la escritura ni filtra el secreto; el cliente
 * recarga la lista al abrir el panel y en el próximo evento.
 */
import { notificationChannel } from '@/config/index.config';
import type { NotificationDelivery } from './comments.repository';

export interface NotificationPublisher {
  publish: (delivery: NotificationDelivery) => Promise<void>;
}

export interface CentrifugoPublisherOptions {
  apiUrl: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
}

function publishEndpoint(apiUrl: string): string {
  const trimmed = apiUrl.trim().replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export function createNotificationPublisher(
  options: CentrifugoPublisherOptions
): NotificationPublisher {
  const endpoint = options.apiUrl.trim() ? publishEndpoint(options.apiUrl) : '';
  const apiKey = options.apiKey.trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  async function publish(delivery: NotificationDelivery): Promise<void> {
    if (!endpoint || !apiKey) return;

    try {
      await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify({
          method: 'publish',
          params: {
            channel: notificationChannel(delivery.userId),
            data: { type: delivery.type, commentId: delivery.commentId },
          },
        }),
      });
    } catch {
      // Intencional: entrega best-effort, nunca rompe la petición del usuario.
    }
  }

  return { publish };
}
