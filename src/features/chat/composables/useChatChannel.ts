/**
 * Canal de chat de un manga.
 *
 * Envuelve `centrifuge-js` detrás de un port mínimo (`ChatClientPort`), así que
 * el composable es testeable con un cliente falso y el SDK se importa de forma
 * dinámica — el módulo nunca toca `WebSocket` ni `window` al cargarse (SSR).
 *
 * Responsabilidades:
 * - conectar y suscribir una sola vez al canal `manga:{slug}`
 * - precargar el backlog cuando el subscribe no fue una recuperación
 * - mantener lectores presentes y decidir si se habilita la conversación
 * - enviar con throttle y descartar textos inválidos
 * - limpiar cliente, suscripción y timers al desmontar
 */
import { computed, onUnmounted, ref, shallowRef, type Ref } from 'vue';
import { CHAT_CONFIG, chatChannel } from '@/config/index.config';
import {
  isChatPayload,
  mergeMessages,
  normalizeText,
  toMessage,
} from '@/features/chat/lib/chat-message';
import { parsePresenceStats, shouldOpenChat } from '@/features/chat/lib/chat-presence';
import type { ChatConnectionState, ChatMessage } from '@/types/chat';
import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { ChatToken } from '@/composables/services/chat/useChatTokenService';

type EventHandler = (ctx: unknown) => void;

/** Superficie de `Subscription` que este composable usa. */
export interface ChatSubscriptionPort {
  on(event: string, handler: EventHandler): void;
  subscribe(): void;
  publish(data: unknown): Promise<unknown>;
  history(options: { limit: number; reverse?: boolean }): Promise<{ publications: unknown[] }>;
  presenceStats(): Promise<unknown>;
}

/** Superficie de `Centrifuge` que este composable usa. */
export interface ChatClientPort {
  connect(): void;
  disconnect(): void;
  getSubscription(channel: string): ChatSubscriptionPort | null;
  newSubscription(channel: string): ChatSubscriptionPort;
  removeSubscription(sub: ChatSubscriptionPort | null): void;
}

export interface UseChatChannelOptions {
  mangaSlug: string;
  /** URL del WebSocket; vacía deja el canal en `disabled`. */
  url: string;
  getToken: () => Promise<ServiceResult<ChatToken>>;
  /** Inyectable en tests; en producción se importa `centrifuge` en runtime. */
  createClient?: (url: string, token: string) => ChatClientPort;
}

/** Por qué un envío no llegó: la UI necesita distinguir throttle de falla. */
export type ChatSendResult = 'sent' | 'throttled' | 'invalid' | 'offline' | 'failed';

export interface ChatChannel {
  channel: string;
  state: Ref<ChatConnectionState>;
  messages: Ref<ChatMessage[]>;
  readerCount: Ref<number>;
  /** `true` cuando hay con quién conversar (≥ umbral de presencia). */
  isActive: Ref<boolean>;
  send: (text: string) => Promise<ChatSendResult>;
}

/**
 * Cliente real: `centrifuge` se carga acá y no en el scope del módulo para no
 * arrastrar una dependencia de navegador al grafo del servidor.
 */
async function loadCentrifugeClient(
  url: string,
  token: string,
  refreshToken: () => Promise<string>
): Promise<ChatClientPort> {
  const { Centrifuge } = await import('centrifuge');
  return new Centrifuge(url, {
    token,
    // El SDK pide un token nuevo cuando el actual está por expirar: hay que
    // volver al servicio, no devolver el token que ya venció.
    getToken: refreshToken,
  }) as unknown as ChatClientPort;
}

interface PublicationLike {
  offset?: number;
  data?: unknown;
  info?: { user?: string; connInfo?: { name?: string; avatar?: string } };
}

export function useChatChannel(options: UseChatChannelOptions): ChatChannel {
  const channel = chatChannel(options.mangaSlug);
  const enabled = options.url.length > 0;

  const state = ref<ChatConnectionState>(enabled ? 'connecting' : 'disabled');
  const messages = shallowRef<ChatMessage[]>([]);
  const readerCount = ref(0);
  const isActive = computed(() => shouldOpenChat(readerCount.value));

  let client: ChatClientPort | null = null;
  let subscription: ChatSubscriptionPort | null = null;
  let disposed = false;
  let lastSentAt = 0;
  let presenceTimer: ReturnType<typeof setTimeout> | null = null;

  function appendMessage(published: PublicationLike): void {
    const message = toMessage(published.data, published.offset, published.info, Date.now());
    if (!message) return;

    const next = mergeMessages(messages.value, [message]);
    if (next.length === messages.value.length) return;

    messages.value = next;
  }

  async function refreshPresence(): Promise<void> {
    if (!subscription) return;

    try {
      readerCount.value = parsePresenceStats(await subscription.presenceStats());
    } catch {
      // La presencia es un extra: un fallo no debe romper la lectura ni el chat.
    }
  }

  function schedulePresenceRefresh(): void {
    if (presenceTimer) clearTimeout(presenceTimer);
    presenceTimer = setTimeout(() => {
      presenceTimer = null;
      void refreshPresence();
    }, CHAT_CONFIG.presenceRefreshMs);
  }

  async function loadBacklog(): Promise<void> {
    if (!subscription) return;

    try {
      const history = await subscription.history({
        limit: CHAT_CONFIG.historyLimit,
        reverse: true,
      });

      // `reverse: true` devuelve lo más nuevo primero; `mergeMessages` ordena.
      const backlog = history.publications
        .map((publication) =>
          toMessage(
            (publication as PublicationLike).data,
            (publication as PublicationLike).offset,
            (publication as PublicationLike).info,
            Date.now()
          )
        )
        .filter((message): message is NonNullable<typeof message> => message !== null);

      messages.value = mergeMessages(messages.value, backlog);
    } catch {
      // El chat sigue en vivo aunque el historial no esté disponible.
    }
  }

  function wireSubscription(sub: ChatSubscriptionPort): void {
    sub.on('publication', ((ctx: PublicationLike) => {
      appendMessage(ctx);
    }) as EventHandler);

    sub.on('subscribed', ((ctx: { wasRecovering?: boolean }) => {
      state.value = 'connected';
      schedulePresenceRefresh();
      // Recovery solo cubre reconexiones: en el primer subscribe hay que pedir
      // el backlog o la sala aparecería vacía.
      if (!ctx.wasRecovering) void loadBacklog();
    }) as EventHandler);

    sub.on('join', (() => schedulePresenceRefresh()) as EventHandler);
    sub.on('leave', (() => schedulePresenceRefresh()) as EventHandler);

    sub.on('unsubscribed', ((ctx: { code?: number }) => {
      // Los códigos < 2500 son definitivos; el resto son reintentos del SDK.
      if (typeof ctx.code === 'number' && ctx.code < 2_500) state.value = 'error';
    }) as EventHandler);
  }

  async function start(): Promise<void> {
    if (!enabled) return;

    const tokenResult = await options.getToken();
    if (disposed) return;

    if (!tokenResult.ok) {
      state.value = 'error';
      return;
    }

    const refreshToken = async (): Promise<string> => {
      const result = await options.getToken();
      if (!result.ok) throw new Error('No se pudo renovar el token del chat.');
      return result.data.token;
    };

    try {
      client =
        options.createClient?.(options.url, tokenResult.data.token) ??
        (await loadCentrifugeClient(options.url, tokenResult.data.token, refreshToken));
    } catch {
      state.value = 'error';
      return;
    }

    if (disposed) return;

    // `newSubscription` lanza si el canal ya está registrado: reusar el existente
    // permite navegar entre capítulos del mismo manga sin duplicar el canal.
    subscription = client.getSubscription(channel) ?? client.newSubscription(channel);

    wireSubscription(subscription);
    subscription.subscribe();
    client.connect();
  }

  async function send(text: string): Promise<ChatSendResult> {
    if (!subscription) return 'offline';
    if (!isChatPayload({ text })) return 'invalid';

    const now = Date.now();
    if (now - lastSentAt < CHAT_CONFIG.sendThrottleMs) return 'throttled';
    lastSentAt = now;

    try {
      await subscription.publish({ text: normalizeText(text) });
      return 'sent';
    } catch {
      return 'failed';
    }
  }

  void start();

  onUnmounted(() => {
    disposed = true;
    if (presenceTimer) clearTimeout(presenceTimer);
    presenceTimer = null;

    client?.disconnect();
    client?.removeSubscription(subscription);
    client = null;
    subscription = null;
  });

  return { channel, state, messages, readerCount, isActive, send };
}
