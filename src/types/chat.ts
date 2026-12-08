/**
 * Contratos del chat entre lectores.
 *
 * `ChatMessage` es la forma que consume la UI: viene de una publicación en
 * vivo o del historial, ya normalizada y con el autor resuelto.
 */

/** Autor de un mensaje, tomado del `info` de la conexión en Centrifugo. */
export interface ChatAuthor {
  /** `userId` de Clerk. */
  id: string;
  name: string;
  avatar?: string;
}

export interface ChatMessage {
  /** Offset del stream; identifica el mensaje para dedupe y orden. */
  offset: number;
  text: string;
  author: ChatAuthor;
  /** Epoch ms de recepción local (el protocolo no trae timestamp). */
  receivedAt: number;
}

/** Lo que se publica a Centrifugo. Solo el texto: el autor lo pone el server. */
export interface ChatPayload {
  text: string;
}

export type ChatConnectionState =
  'disabled' | 'connecting' | 'connected' | 'reconnecting' | 'error';
