/**
 * Normalización pura de mensajes del chat.
 *
 * Nada acá toca Vue ni el cliente de Centrifugo: recibe payloads desconocidos
 * (de una publicación en vivo o del historial) y devuelve la forma que consume
 * la UI, o `null` si no es un mensaje válido.
 */
import { CHAT_CONFIG } from '@/config/index.config';
import type { ChatAuthor, ChatMessage, ChatPayload } from '@/types/chat';

/** Autor por defecto cuando la conexión no trajo `info`. */
export const FALLBACK_AUTHOR_NAME = 'Lector';

/** Forma mínima de un mensaje mientras se construye (sin `receivedAt`). */
export type NormalizedChatMessage = Omit<ChatMessage, 'receivedAt'> & { receivedAt: number };

/** Colapsa espacios y recorta al máximo permitido. No lanza nunca. */
export function normalizeText(value: unknown): string {
  if (typeof value !== 'string') return '';

  return value.replace(/\s+/g, ' ').trim().slice(0, CHAT_CONFIG.maxMessageLength);
}

/** Valida que un payload desconocido sea un mensaje enviable. */
export function isChatPayload(value: unknown): value is ChatPayload {
  if (typeof value !== 'object' || value === null) return false;

  const candidate = value as Partial<ChatPayload>;
  return typeof candidate.text === 'string' && normalizeText(candidate.text).length > 0;
}

interface PublicationInfo {
  user?: string;
  connInfo?: { name?: string; avatar?: string };
}

function readAuthor(info: PublicationInfo | undefined): ChatAuthor {
  if (!info) return { id: '', name: FALLBACK_AUTHOR_NAME };

  return {
    id: info.user ?? '',
    name: info.connInfo?.name ?? FALLBACK_AUTHOR_NAME,
    ...(info.connInfo?.avatar ? { avatar: info.connInfo.avatar } : {}),
  };
}

/**
 * Convierte una publicación de Centrifugo en un mensaje de UI.
 *
 * El historial y las publicaciones en vivo traen `info` con el autor (lo
 * inyecta el servidor desde el JWT de conexión), así que el nombre no se
 * puede falsificar desde el cliente. Sin offset no hay identidad estable
 * para deduplicar, y el mensaje se descarta.
 */
export function toMessage(
  payload: unknown,
  offset: number | undefined,
  info: PublicationInfo | undefined,
  receivedAt: number
): NormalizedChatMessage | null {
  if (!isChatPayload(payload)) return null;
  if (typeof offset !== 'number' || !Number.isFinite(offset) || offset <= 0) return null;

  return {
    offset,
    text: normalizeText(payload.text),
    author: readAuthor(info),
    receivedAt,
  };
}

/**
 * Une listas de mensajes deduplicando por `offset` y ordenando por offset.
 *
 * El primer valor de un offset gana, así una recuperación que reenvía lo ya
 * visto no duplica ni reordena la conversación. Acepta varias listas porque el
 * backlog inicial y las publicaciones en vivo llegan por caminos distintos.
 */
export function mergeMessages(
  ...groups: readonly (readonly NormalizedChatMessage[])[]
): NormalizedChatMessage[] {
  const byOffset = new Map<number, NormalizedChatMessage>();

  for (const group of groups) {
    for (const message of group) {
      if (!byOffset.has(message.offset)) byOffset.set(message.offset, message);
    }
  }

  return [...byOffset.values()].toSorted((a, b) => a.offset - b.offset);
}
