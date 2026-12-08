<script setup lang="ts">
/**
 * ChatDock — sala de chat de un manga.
 *
 * Se monta como cuarto control de `.vp-dock__bar` dentro de `MangaViewer`, así
 * comparte la altura táctil de la barra, el auto-hide del chrome y deja el
 * panel anclado al control en vez de flotar sobre el arte.
 *
 * El contador "N leyendo" siempre está visible; el panel de conversación solo se
 * habilita con dos lectores o más (con una sola persona no hay con quién hablar).
 */
import { computed, nextTick, ref, watch } from 'vue';
import { CHAT_CONFIG, readChatUrl } from '@/config/index.config';
import { useChatChannel } from '../composables/useChatChannel';
import { useChatTokenService } from '@/composables/services/chat/useChatTokenService';
import { useViewerChromeVisible } from '@/features/viewer/composables/useViewerChromeVisible';

const props = defineProps<{
  mangaSlug: string;
  mangaTitle: string;
}>();

const chatUrl = readChatUrl();
const enabled = chatUrl.length > 0;
const isChromeVisible = useViewerChromeVisible();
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

/**
 * Motivo visible del gate: con una sola persona el control dice cuántos
 * lectores faltan, en vez de esconder la regla en el `aria-label`.
 */
const gateLabel = computed(() => {
  const missing = CHAT_CONFIG.presenceThreshold - readerCount.value;
  if (missing <= 0) return 'Leyendo';
  return missing === 1 ? 'Falta 1' : `Faltan ${missing}`;
});
const toggleLabel = computed(() => (canOpen.value ? 'Leyendo' : gateLabel.value));

const announcement = ref('');
watch(canOpen, (open) => {
  if (!open) {
    announcement.value = '';
    return;
  }
  announcement.value = `Hay ${readerCount.value} lectores. El chat está disponible.`;
});
const isConnected = computed(() => state.value === 'connected');
const sendPending = ref(false);
const sendNotice = ref<{ tone: 'error' | 'info'; text: string } | null>(null);

const canSend = computed(
  () =>
    enabled &&
    isConnected.value &&
    !sendPending.value &&
    draft.value.length <= CHAT_CONFIG.maxMessageLength &&
    draft.value.trim().length > 0
);

const sendButtonLabel = computed(() => {
  if (sendPending.value) return 'Enviando…';
  if (!isConnected.value) return 'Sin conexión';
  return 'Enviar';
});

const connectionHint = computed(() => {
  switch (state.value) {
    case 'connecting':
      return 'Conectando…';
    case 'reconnecting':
      return 'Reconectando… vas a poder enviar al volver.';
    case 'error':
      return 'Sin conexión. Recargá para reintentar.';
    default:
      return '';
  }
});

watch(draft, () => {
  if (sendNotice.value) sendNotice.value = null;
});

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

  sendPending.value = true;
  sendNotice.value = null;
  const result = await channel.send(draft.value);
  sendPending.value = false;

  if (result === 'sent') {
    draft.value = '';
    await nextTick();
    inputElement.value?.focus();
    return;
  }

  sendNotice.value =
    result === 'throttled'
      ? { tone: 'info', text: 'Esperá un segundo antes de enviar otro.' }
      : result === 'invalid'
        ? { tone: 'error', text: 'Escribí un mensaje para enviar.' }
        : { tone: 'error', text: 'No se envió. Probá de nuevo.' };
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
    class="vp-chat"
    :class="{ 'vp-chrome--hidden': !isChromeVisible && !isOpen }"
  >
    <button
      ref="toggleElement"
      type="button"
      data-chat-toggle
      class="vp-chat__btn"
      :disabled="!canOpen"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? 'chat-panel' : undefined"
      :aria-label="
        canOpen
          ? `Chat de ${mangaTitle}, ${readerLabel}`
          : `Chat de ${mangaTitle}: ${readerLabel}. Se habilita con dos lectores.`
      "
      :title="
        canOpen
          ? `Chat de ${mangaTitle}: ${readerLabel}`
          : `Se habilita con dos lectores (${readerLabel})`
      "
      @click="togglePanel"
    >
      <span class="vp-chat__count" aria-hidden="true">{{ readerCount }}</span>
      <span class="vp-chat__label">{{ toggleLabel }}</span>
    </button>

    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

    <section
      v-if="isOpen && canOpen"
      id="chat-panel"
      data-chat-panel
      role="region"
      class="vp-chat__panel brutal-border flex max-h-[min(60vh,460px)] w-[min(340px,calc(100vw-28px))] flex-col bg-paper font-mono text-ink shadow-[6px_6px_0_0_var(--color-ink)]"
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

      <p v-if="connectionHint" class="vp-chat__hint" role="status">{{ connectionHint }}</p>
      <p v-if="sendNotice" class="vp-chat__notice" :data-tone="sendNotice.tone" role="status">
        {{ sendNotice.text }}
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
          {{ sendButtonLabel }}
        </button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.vp-chat {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: stretch;
  transition: opacity 200ms ease;
}

.vp-chat.vp-chrome--hidden {
  opacity: 0;
  pointer-events: none;
}

/* Same grammar as the settings control: a band cell, not a floating pill. */
.vp-chat__btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 56px;
  min-height: 48px;
  padding: 4px 10px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  border-left: 3px solid var(--color-ink);
  font-family: var(--font-mono);
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}

.vp-chat__btn:hover:not(:disabled),
.vp-chat__btn:focus-visible:not(:disabled) {
  background: var(--color-ink);
  color: var(--color-paper);
  outline: none;
}

.vp-chat__btn[aria-expanded='true'] {
  background: var(--color-yellow);
  color: var(--color-ink);
}

/* Disabled is a state, not a dimmer yellow: muted text and a diagonal plate. */
.vp-chat__btn:disabled {
  cursor: not-allowed;
  color: var(--color-muted-on-paper);
  background-image: repeating-linear-gradient(
    -45deg,
    transparent 0 4px,
    var(--color-ink-alpha-06) 4px 8px
  );
}

.vp-chat__count {
  font-size: 18px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.vp-chat__label {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.vp-chat__hint,
.vp-chat__notice {
  margin: 0;
  padding: 6px 12px;
  border-top: 2px solid var(--color-ink);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.vp-chat__hint {
  color: var(--color-muted-on-paper);
}

.vp-chat__notice[data-tone='error'] {
  color: var(--color-red-text);
}

.vp-chat__notice[data-tone='info'] {
  color: var(--color-muted-on-paper);
}

/* Panel anchored to the control, like the settings panel. */
.vp-chat__panel {
  position: absolute;
  right: 0;
  bottom: calc(100% + 14px);
  z-index: 40;
}

@media (max-width: 479px) {
  .vp-chat__panel {
    position: fixed;
    /* Inset by the shadow offset so the 6px block shadow is never clipped. */
    inset: auto 14px 14px;
    width: auto;
    max-height: min(76dvh, 560px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .vp-chat,
  .vp-chat__btn {
    transition: none;
  }
}
</style>
