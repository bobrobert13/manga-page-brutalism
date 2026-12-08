/**
 * Reglas puras de presencia: contar lectores y decidir si se conversa.
 */
import { CHAT_CONFIG } from '@/config/index.config';

/** La conversación se habilita recién cuando hay con quién hablar. */
export function shouldOpenChat(readerCount: number): boolean {
  if (!Number.isFinite(readerCount) || readerCount < 0) return false;

  return readerCount >= CHAT_CONFIG.presenceThreshold;
}

interface PresenceStatsReply {
  numUsers?: number;
  numClients?: number;
}

/**
 * Lectores únicos presentes en la sala a partir de la respuesta de
 * `presenceStats`. Una misma persona con dos pestañas cuenta una vez.
 */
export function parsePresenceStats(reply: unknown): number {
  if (typeof reply !== 'object' || reply === null) return 0;

  const value = (reply as PresenceStatsReply).numUsers;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}
