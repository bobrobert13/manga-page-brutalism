<script setup lang="ts">
/**
 * ChatDock — isla de chat de un manga.
 *
 * Vive fuera del árbol de `MangaViewer`: el visor es fullscreen y el chat es un
 * dock flotante independiente, así que solo necesita el slug y el título.
 *
 * El contador "N leyendo" siempre está visible; el panel de conversación solo se
 * habilita con dos lectores o más (con una sola persona no hay con quién hablar).
 */
import { computed, nextTick, ref } from 'vue';
import { CHAT_CONFIG, readChatUrl } from '@/config/index.config';
import { useChatChannel } from '../composables/useChatChannel';
import { useChatTokenService } from '@/composables/services/chat/useChatTokenService';

const props = defineProps<{
  mangaSlug: string;
  mangaTitle: string;
}>();

const chatUrl = readChatUrl();
const enabled = chatUrl.length > 0;
const isOpen = ref(false);
const draft = ref('');
const inputElement = ref<HTMLTextAreaElement | null>(null);
const toggleElement = ref<HTMLButtonElement | null>(null);

const tokenService = useChatTokenService();
const channel = enabled
  ? useChatChannel({
      mangaSlug: props.mangaSlug,
      url: chatUrl,
      getToken: () => tokenService.getToken(),
    })
  : null;

const readerCount = channel?.readerCount ?? ref(0);
const isActive = channel?.isActive ?? ref(false);
const messages = channel?.messages ?? ref([]);
const state = channel?.state ?? ref('disabled');

const readerLabel = computed(() => `${readerCount.value} leyendo`);
const canOpen = computed(() => enabled && isActive.value);
const canSend = computed(
  () => draft.value.length <= CHAT_CONFIG.maxMessageLength && draft.value.trim().length > 0
);

const statusLabel = computed(() => {
  switch (state.value) {
    case 'connected':
      return 'Conectado';
    case 'connecting':
      return 'Conectando';
    case 'reconnecting':
      return 'Reconectando';
    case 'error':
      return 'Sin conexión';
    default:
      return '';
  }
});

async function togglePanel(): Promise<void> {
  if (!canOpen.value) return;

  isOpen.value = !isOpen.value;
  if (!isOpen.value) return;

  await nextTick();
  inputElement.value?.focus();
}

function closePanel(): void {
  isOpen.value = false;
  toggleElement.value?.focus();
}

async function submit(): Promise<void> {
  if (!channel || !canSend.value) return;
  if (!(await channel.send(draft.value))) return;

  draft.value = '';
  await nextTick();
  inputElement.value?.focus();
}

function onKeydown(event: KeyboardEvent): void {
  // Enter sends; Shift+Enter remains available for line breaks.
  if (event.key !== 'Enter' || event.shiftKey) return;

  event.preventDefault();
  void submit();
}
</script>

<template>
  <div
    v-if="enabled"
    data-chat-dock
    class="fixed right-3.5 bottom-[calc(env(safe-area-inset-bottom,0px)+14px)] z-40 flex flex-col items-end gap-2.5 font-mono"
  >
    <button
      ref="toggleElement"
      type="button"
      data-chat-toggle
      class="brutal-border flex min-h-11 items-center gap-2 bg-yellow px-3 py-2 text-[10px] font-bold tracking-[0.14em] text-brand-ink uppercase shadow-[4px_4px_0_0_var(--color-ink)] disabled:cursor-not-allowed disabled:bg-paper disabled:text-ink"
      :disabled="!canOpen"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? 'chat-panel' : undefined"
      :aria-label="
        canOpen
          ? `Chat de ${mangaTitle}, ${readerLabel}`
          : `Chat de ${mangaTitle}: ${readerLabel}. Se habilita con dos lectores.`
      "
      @click="togglePanel"
    >
      <span class="nums text-sm" aria-hidden="true">{{ readerCount }}</span>
      <span>{{ readerLabel }}</span>
    </button>

    <section
      v-if="isOpen && canOpen"
      id="chat-panel"
      data-chat-panel
      role="region"
      class="brutal-border flex max-h-[min(60vh,460px)] w-[min(340px,calc(100vw-28px))] flex-col bg-paper text-ink shadow-[6px_6px_0_0_var(--color-ink)]"
      :aria-label="`Chat de ${mangaTitle}`"
      @keydown.escape.stop.prevent="closePanel"
    >
      <header
        class="flex items-start justify-between gap-2.5 border-b-[3px] border-ink px-3 py-2.5"
      >
        <div>
          <h2 class="font-display m-0 text-base leading-none tracking-tight">Sala del manga</h2>
          <p class="mt-1 text-[9px] font-bold tracking-[0.12em] uppercase opacity-65">
            {{ readerLabel }} · {{ statusLabel }}
          </p>
        </div>
        <button
          type="button"
          class="brutal-border h-8 w-8 shrink-0 bg-paper text-lg leading-none font-bold text-ink hover:bg-ink hover:text-paper focus-visible:bg-ink focus-visible:text-paper"
          aria-label="Cerrar chat"
          @click="closePanel"
        >
          ×
        </button>
      </header>

      <ul
        v-if="messages.length > 0"
        class="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain px-3 py-2.5"
        role="log"
        aria-live="polite"
      >
        <li
          v-for="message in messages"
          :key="message.offset"
          class="flex flex-col gap-px border-b border-ink-alpha-10 py-1.5 last:border-b-0"
        >
          <span class="text-[9px] font-bold tracking-[0.12em] uppercase opacity-65">
            {{ message.author.name }}
          </span>
          <span class="text-xs leading-snug break-words">{{ message.text }}</span>
        </li>
      </ul>
      <p v-else class="m-0 flex-1 px-3 py-4 text-[11px] leading-normal opacity-70">
        Nadie habló todavía. Escribí lo primero, se borra en tres días.
      </p>

      <form
        class="flex items-stretch gap-1.5 border-t-[3px] border-ink px-3 py-2.5"
        @submit.prevent="submit"
      >
        <label class="sr-only" for="chat-input">Mensaje para la sala</label>
        <textarea
          id="chat-input"
          ref="inputElement"
          v-model="draft"
          data-chat-input
          class="min-w-0 flex-1 resize-none border-2 border-ink bg-paper px-2 py-1.5 font-mono text-xs leading-snug text-ink"
          rows="2"
          :maxlength="CHAT_CONFIG.maxMessageLength + 1"
          placeholder="Escribí un mensaje…"
          @keydown="onKeydown"
        ></textarea>
        <button
          type="submit"
          data-chat-send
          class="min-w-16 shrink-0 border-[3px] border-ink bg-red px-2.5 py-1.5 text-[10px] font-bold tracking-[0.1em] text-brand-ink uppercase disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canSend"
        >
          Enviar
        </button>
      </form>
    </section>
  </div>
</template>
