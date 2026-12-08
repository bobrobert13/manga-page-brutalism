/**
 * Chat en tiempo real — valores de comportamiento.
 *
 * Todo lo que la UI o el transporte necesitan decidir (canal, umbrales,
 * límites, eventos y tiempos) vive acá: los componentes no llevan literales
 * mágicos y cambiar el alcance del chat (por manga → por capítulo, nuevos
 * límites) es editar este archivo, no reescribir la feature.
 */

/** Namespace de Centrifugo para las salas del chat. */
export const CHAT_NAMESPACE = 'manga';

export const CHAT_CONFIG = {
  /**
   * Lectores necesarios para habilitar la conversación. Con 1 sola persona no
   * hay con quién hablar, así que el panel queda cerrado (el contador sí se ve).
   */
  presenceThreshold: 2,
  /** Longitud máxima de un mensaje, alineada con el length de la UI. */
  maxMessageLength: 500,
  /** Ventana mínima entre envíos del mismo lector. */
  sendThrottleMs: 1_000,
  /** Mensajes que se piden al historial para el backlog inicial. */
  historyLimit: 50,
  /** Minutos de validez del token de conexión; el SDK lo refresca solo. */
  tokenTtlMinutes: 15,
  /** Reintento de presenceStats tras un join/leave, para no golpear el server. */
  presenceRefreshMs: 250,
} as const;

/** Canal de una obra: `manga:{slug}`. */
export function chatChannel(mangaSlug: string): string {
  return `${CHAT_NAMESPACE}:${mangaSlug}`;
}

/** URL del WebSocket de Centrifugo; vacío desactiva la feature completa. */
export function readChatUrl(): string {
  return import.meta.env.PUBLIC_CENTRIFUGO_URL ?? '';
}
