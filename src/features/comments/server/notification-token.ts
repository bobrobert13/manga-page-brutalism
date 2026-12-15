/**
 * Token de suscripción para el canal privado de notificaciones.
 *
 * Firma un JWT HS256 con `sub` = usuario y `channel` = `notifications:{userId}`.
 * Centrifugo solo acepta la suscripción a ese canal: otro lector no puede
 * escuchar notificaciones ajenas aunque conozca el id.
 */
import { SignJWT } from 'jose';
import { COMMENTS_CONFIG, notificationChannel } from '@/config/index.config';
import { createServiceError } from '@/composables/services/shared/service-error';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { NotificationSubscriptionToken } from '@/types/comments';

export interface IssueNotificationTokenOptions {
  userId: string;
  secret: string;
  /** Segundos Unix; inyectable para pruebas deterministas. */
  now: number;
}

export async function issueNotificationToken(
  options: IssueNotificationTokenOptions
): Promise<ServiceResult<NotificationSubscriptionToken>> {
  const secret = options.secret.trim();
  if (secret.length === 0) {
    return failure(
      createServiceError(
        'unavailable',
        'Las notificaciones no están configuradas en este servidor.'
      )
    );
  }

  const channel = notificationChannel(options.userId);
  const expiresAt = options.now + COMMENTS_CONFIG.notificationTokenTtlMinutes * 60;

  try {
    const token = await new SignJWT({ channel })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(options.userId)
      .setExpirationTime(expiresAt)
      .sign(new TextEncoder().encode(secret));

    return success({ token, channel, expiresAt });
  } catch {
    return failure(
      createServiceError('unavailable', 'No pudimos firmar la suscripción de notificaciones.', {
        retryable: true,
      })
    );
  }
}
