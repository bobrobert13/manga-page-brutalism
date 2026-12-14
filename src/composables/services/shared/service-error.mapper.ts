import axios from 'axios';
import { createServiceError, type ServiceError } from './service-error';

/** Mensaje de dominio que el API ya redactó en español, si vino en el cuerpo. */
function serverMessage(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const data: unknown = error.response?.data;
  if (typeof data !== 'object' || data === null || !('message' in data)) return null;
  return typeof data.message === 'string' && data.message.trim().length > 0
    ? data.message.trim()
    : null;
}

export function toServiceError(error: unknown): ServiceError {
  if (!axios.isAxiosError(error)) {
    return createServiceError('unknown', 'Ocurrió un error inesperado.');
  }

  if (error.code === 'ERR_CANCELED') {
    return createServiceError('cancelled', 'La solicitud fue cancelada.');
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return createServiceError('timeout', 'El servicio tardó demasiado en responder.', {
      retryable: true,
    });
  }

  const status = error.response?.status;
  const custom = serverMessage(error);
  if (status === 401) {
    return createServiceError(
      'unauthorized',
      custom ?? 'Necesitas iniciar sesión para continuar.',
      { status }
    );
  }
  if (status === 403) {
    return createServiceError(
      'forbidden',
      custom ?? 'No tienes permiso para realizar esta acción.',
      { status }
    );
  }
  if (status === 404) {
    return createServiceError('not_found', custom ?? 'No encontramos el recurso solicitado.', {
      status,
    });
  }
  if (status !== undefined && status >= 500) {
    return createServiceError(
      'unavailable',
      custom ?? 'El servicio no está disponible temporalmente.',
      { status, retryable: true }
    );
  }
  if (!error.response) {
    return createServiceError('network', 'No pudimos conectar con el servicio.', {
      retryable: true,
    });
  }

  return createServiceError('unknown', custom ?? 'No pudimos completar la solicitud.', { status });
}
