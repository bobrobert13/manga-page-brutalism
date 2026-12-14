/**
 * Campana de notificaciones: lista paginada (últimas 20), contador de no
 * leídas y suscripción Centrifugo al canal privado del usuario. La publicación
 * recibida solo dispara un refresh: la verdad siempre es SQLite.
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue';
import { useChatTokenService } from '@/composables/services/chat/useChatTokenService';
import {
  useNotificationsService,
  type NotificationsService,
} from '@/composables/services/comments/useNotificationsService';
import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { CommentNotification } from '@/types/comments';

export interface NotificationSubscriptionPort {
  on: (event: string, handler: (ctx: unknown) => void) => void;
  subscribe: () => void;
  unsubscribe?: () => void;
}

export interface NotificationClientPort {
  connect: () => void;
  disconnect: () => void;
  newSubscription: (channel: string, token: string) => NotificationSubscriptionPort;
  removeSubscription: (sub: NotificationSubscriptionPort) => void;
}

export interface UseNotificationCenterOptions {
  userId: string;
  /** URL del WebSocket; vacía deja solo la carga HTTP. */
  url: string;
  getConnectionToken?: () => Promise<ServiceResult<{ token: string }>>;
  service?: NotificationsService;
  createClient?: (url: string, token: string) => Promise<NotificationClientPort>;
}

export interface NotificationCenter {
  items: Ref<CommentNotification[]>;
  unreadCount: Ref<number>;
  open: Ref<boolean>;
  loading: Ref<boolean>;
  error: Ref<string>;
  connected: Ref<boolean>;
  load: () => Promise<void>;
  markRead: (notification: CommentNotification) => Promise<void>;
  markAllRead: () => Promise<void>;
  togglePanel: () => void;
  closePanel: () => void;
}

async function loadCentrifuge(
  url: string,
  token: string,
  refreshToken: () => Promise<string>
): Promise<NotificationClientPort> {
  // El SDK toca WebSocket/window: se importa solo en el navegador al conectar.
  const { Centrifuge } = await import('centrifuge');
  return new Centrifuge(url, {
    token,
    getToken: refreshToken,
  }) as unknown as NotificationClientPort;
}

export function useNotificationCenter(options: UseNotificationCenterOptions): NotificationCenter {
  const service = options.service ?? useNotificationsService();
  const getConnectionToken = options.getConnectionToken ?? (() => useChatTokenService().getToken());

  const items = ref<CommentNotification[]>([]);
  const unreadCount = ref(0);
  const open = ref(false);
  const loading = ref(false);
  const error = ref('');
  const connected = ref(false);

  let client: NotificationClientPort | null = null;
  let subscription: NotificationSubscriptionPort | null = null;
  let disposed = false;

  async function load(): Promise<void> {
    if (!options.userId) return;
    loading.value = true;
    const result = await service.list();
    if (disposed) return;
    loading.value = false;

    if (!result.ok) {
      error.value = result.error.message;
      return;
    }
    error.value = '';
    items.value = result.data.items;
    unreadCount.value = result.data.unreadCount;
  }

  async function markRead(notification: CommentNotification): Promise<void> {
    if (notification.read) return;
    const previous = unreadCount.value;
    items.value = items.value.map((entry) =>
      entry.id === notification.id ? { ...entry, read: true } : entry
    );
    unreadCount.value = Math.max(0, previous - 1);

    const result = await service.markRead({ id: notification.id });
    if (result.ok) {
      unreadCount.value = result.data.unreadCount;
    } else {
      await load();
      error.value = result.error.message;
    }
  }

  async function markAllRead(): Promise<void> {
    if (unreadCount.value === 0) return;
    const result = await service.markRead({ all: true });
    if (!result.ok) {
      error.value = result.error.message;
      return;
    }
    items.value = items.value.map((entry) => ({ ...entry, read: true }));
    unreadCount.value = result.data.unreadCount;
  }

  function togglePanel(): void {
    open.value = !open.value;
    if (open.value) void load();
  }

  function closePanel(): void {
    open.value = false;
  }

  async function connect(): Promise<void> {
    if (!options.url || !options.userId) return;

    const connection = await getConnectionToken();
    if (disposed || !connection.ok) return;
    const subscriptionToken = await service.getSubscriptionToken();
    if (disposed || !subscriptionToken.ok) return;

    const refreshToken = async (): Promise<string> => {
      const refreshed = await getConnectionToken();
      if (!refreshed.ok) throw new Error('No se pudo renovar la sesión.');
      return refreshed.data.token;
    };

    try {
      client = options.createClient
        ? await options.createClient(options.url, connection.data.token)
        : await loadCentrifuge(options.url, connection.data.token, refreshToken);
    } catch {
      return;
    }
    if (disposed) return;

    subscription = client.newSubscription(
      subscriptionToken.data.channel,
      subscriptionToken.data.token
    );
    subscription.on('publication', () => {
      void load();
    });
    subscription.on('subscribed', () => {
      connected.value = true;
    });
    subscription.on('unsubscribed', () => {
      connected.value = false;
    });
    subscription.subscribe();
    client.connect();
  }

  function stop(): void {
    disposed = true;
    subscription?.unsubscribe?.();
    if (client && subscription) client.removeSubscription(subscription);
    client?.disconnect();
    subscription = null;
    client = null;
  }

  onMounted(() => {
    void load();
    void connect();
  });

  onUnmounted(stop);

  return {
    items,
    unreadCount,
    open,
    loading,
    error,
    connected,
    load,
    markRead,
    markAllRead,
    togglePanel,
    closePanel,
  };
}
