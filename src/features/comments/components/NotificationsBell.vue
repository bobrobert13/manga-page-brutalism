<script setup lang="ts">
/**
 * Campana de notificaciones en SiteHeader para lectores autenticados. Muestra
 * no leídas, panel con últimas 20 y navega directo a la respuesta o reacción.
 */
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { readChatUrl } from '@/config/index.config';
import type { CommentNotification } from '@/types/comments';
import { useNotificationCenter } from '../composables/useNotificationCenter';
import { notificationTargetPath, describeNotification } from '../lib/share';
import { formatRelativeTime } from '../lib/format';
import CommentIcon from './CommentIcon.vue';

const props = defineProps<{ userId: string }>();

const { items, unreadCount, open, loading, error, markRead, markAllRead, togglePanel, closePanel } =
  useNotificationCenter({ userId: props.userId, url: readChatUrl() });

const root = ref<HTMLDivElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLDivElement | null>(null);

const triggerLabel = computed(() =>
  unreadCount.value > 0 ? `Notificaciones (${unreadCount.value} sin leer)` : 'Notificaciones'
);
const badgeLabel = computed(() => (unreadCount.value > 9 ? '9+' : String(unreadCount.value)));

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  closePanel();
  trigger.value?.focus();
}

function onDocumentPointerdown(event: PointerEvent): void {
  const target = event.target as Node | null;
  if (target && root.value?.contains(target)) return;
  closePanel();
}

function detachListeners(): void {
  document.removeEventListener('keydown', onDocumentKeydown);
  document.removeEventListener('pointerdown', onDocumentPointerdown);
}

watch(open, (isOpen) => {
  detachListeners();
  if (!isOpen) return;
  document.addEventListener('keydown', onDocumentKeydown);
  document.addEventListener('pointerdown', onDocumentPointerdown);
  void nextTick(() => panel.value?.focus());
});

function onNotificationClick(event: MouseEvent, notification: CommentNotification): void {
  // Clicks con modificador abren pestaña nueva: el ancla sigue su curso.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    void markRead(notification);
    return;
  }

  // Se espera la lectura antes de navegar: si no, el navegador cancela el POST.
  event.preventDefault();
  const href = notificationTargetPath(notification);
  void markRead(notification).finally(() => {
    window.location.href = href;
  });
}

function markAll(): void {
  void markAllRead();
}

onUnmounted(detachListeners);
</script>

<template>
  <div ref="root" class="relative" data-notifications-bell>
    <button
      ref="trigger"
      type="button"
      class="brutal-border bg-paper p-2 relative inline-flex items-center justify-center hover:bg-ink hover:text-paper"
      :aria-label="triggerLabel"
      :aria-expanded="open"
      aria-controls="notifications-panel"
      data-notifications-trigger
      @click="togglePanel"
    >
      <CommentIcon name="bell" :size="18" />
      <span
        v-if="unreadCount > 0"
        class="absolute -top-2 -right-2 min-w-5 h-5 px-1 grid place-items-center bg-red text-brand-ink border-[2px] border-ink font-mono text-[10px] font-bold leading-none"
        aria-hidden="true"
        data-unread-badge
      >
        {{ badgeLabel }}
      </span>
    </button>

    <div
      v-if="open"
      id="notifications-panel"
      ref="panel"
      tabindex="-1"
      role="dialog"
      aria-label="Notificaciones"
      class="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] brutal-border brutal-shadow bg-paper z-50"
      data-notifications-panel
    >
      <div class="flex items-center justify-between gap-2 p-3 border-b-[3px] border-ink">
        <p class="font-display text-lg tracking-tighter">Avisos</p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="brutal-border bg-paper px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] disabled:opacity-40 disabled:cursor-not-allowed"
            :disabled="unreadCount === 0"
            data-mark-all
            @click="markAll"
          >
            Marcar leídas
          </button>
          <button
            type="button"
            class="brutal-border bg-paper p-1.5 inline-flex hover:bg-ink hover:text-paper"
            aria-label="Cerrar notificaciones"
            data-notifications-close
            @click="closePanel"
          >
            <CommentIcon name="close" :size="14" />
          </button>
        </div>
      </div>

      <p
        v-if="error"
        class="p-3 text-sm font-bold text-red-text border-b-[3px] border-ink"
        role="alert"
      >
        {{ error }}
      </p>

      <p
        v-if="loading && items.length === 0"
        class="p-4 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
      >
        Cargando avisos…
      </p>
      <p v-else-if="items.length === 0" class="p-4 text-sm text-muted-on-paper">
        No tenés avisos por ahora.
      </p>
      <ul
        v-else
        class="divide-y-[3px] divide-ink max-h-[70vh] overflow-y-auto comments-scrollbar"
        data-notifications-list
      >
        <li
          v-for="item in items"
          :key="item.id"
          :style="
            item.read
              ? undefined
              : {
                  backgroundColor:
                    'color-mix(in srgb, var(--color-yellow) 22%, var(--color-paper))',
                }
          "
        >
          <a
            :href="notificationTargetPath(item)"
            class="block p-3 no-underline text-ink hover:bg-ink hover:text-paper group"
            :data-notification-id="item.id"
            @click="onNotificationClick($event, item)"
          >
            <span v-if="!item.read" class="sr-only">Sin leer: </span>
            <span class="text-sm leading-snug font-semibold">{{ describeNotification(item) }}</span>
            <span
              class="mt-1 block font-mono text-[11px] text-muted-on-paper group-hover:text-paper"
            >
              “{{ item.excerpt }}”
            </span>
            <time
              :datetime="item.createdAt"
              class="mt-1 block font-mono text-[10px] text-muted-on-paper group-hover:text-paper"
            >
              {{ formatRelativeTime(item.createdAt) }}
            </time>
          </a>
        </li>
      </ul>
    </div>
  </div>
</template>
