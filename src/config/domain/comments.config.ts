/**
 * Comentarios sociales — comportamiento compartido.
 *
 * Límites, paginación, reacciones y nombres de canal viven acá para que rutas,
 * repositorio y UI cuenten la misma historia y un cambio de alcance no obligue
 * a tocar componentes.
 */

/** Reacciones fijas del comentario: una por usuario y comentario. */
export const COMMENT_REACTIONS = ['like', 'heart'] as const;

/** Orden de la lista de comentarios raíz. */
export const COMMENT_SORTS = ['top', 'recent'] as const;

export const REACTION_LABELS = {
  like: 'Me gusta',
  heart: 'Corazón',
} as const;

/** Namespace de Centrifugo para las notificaciones personales. */
export const NOTIFICATIONS_NAMESPACE = 'notifications';

export const COMMENTS_CONFIG = {
  maxLength: 500,
  pageSize: 10,
  /** Ventana deslizante de escritura por usuario. */
  rateLimitWindowMs: 60_000,
  rateLimitMax: 10,
  notificationLimit: 20,
  notificationExcerptLength: 120,
  notificationTokenTtlMinutes: 15,
  ogWidth: 1200,
  ogHeight: 630,
  ogQuoteLength: 180,
} as const;

/** Canal privado de notificaciones de un usuario: `notifications:{userId}`. */
export function notificationChannel(userId: string): string {
  return `${NOTIFICATIONS_NAMESPACE}:${userId}`;
}

/** Ruta pública de la tarjeta OG PNG de un comentario. */
export function commentOgImagePath(commentId: string): string {
  return `/api/og/comment/${encodeURIComponent(commentId)}`;
}
