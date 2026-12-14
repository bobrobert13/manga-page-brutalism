<script setup lang="ts">
/**
 * Botón de emojis con picker emoji-mart cargado solo al abrirse (cliente).
 * Emite el emoji nativo para insertarlo en el texto del comentario.
 */
import { nextTick, onUnmounted, ref } from 'vue';
import CommentIcon from './CommentIcon.vue';

const emit = defineEmits<{ pick: [unicode: string] }>();

const open = ref(false);
const loading = ref(false);
const host = ref<HTMLDivElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
let outsideHandler: ((event: PointerEvent) => void) | null = null;

function close(): void {
  open.value = false;
  removeOutsideListener();
}

function removeOutsideListener(): void {
  if (outsideHandler) {
    document.removeEventListener('pointerdown', outsideHandler);
    outsideHandler = null;
  }
}

async function mountPicker(): Promise<void> {
  if (!host.value) return;
  loading.value = true;
  try {
    const [{ default: data }, { Picker }] = await Promise.all([
      import('@emoji-mart/data'),
      import('emoji-mart'),
    ]);
    if (!open.value || !host.value) return;

    // `Picker` de emoji-mart 5 es un elemento con shadow DOM; se instancia y
    // se inserta, no se usa como componente Vue.
    const picker = new Picker({
      data,
      locale: 'es',
      theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
      previewPosition: 'none',
      skinTonePosition: 'none',
      perLine: 8,
      onEmojiSelect: (emoji: { native?: string }) => {
        if (emoji.native) emit('pick', emoji.native);
        close();
      },
    });
    if (host.value) host.value.replaceChildren(picker as unknown as Node);
  } catch {
    // Sin picker el teclado del sistema sigue insertando emojis en el texto.
    close();
  } finally {
    loading.value = false;
  }
}

async function toggle(): Promise<void> {
  if (open.value) {
    close();
    return;
  }
  open.value = true;
  outsideHandler = (event: PointerEvent) => {
    const target = event.target as Node | null;
    if (host.value?.contains(target) || trigger.value?.contains(target)) return;
    close();
  };
  document.addEventListener('pointerdown', outsideHandler);
  await nextTick();
  await mountPicker();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) {
    close();
    trigger.value?.focus();
  }
}

onUnmounted(removeOutsideListener);
</script>

<template>
  <div class="relative" @keydown="onKeydown">
    <button
      ref="trigger"
      type="button"
      class="brutal-border bg-paper px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] inline-flex items-center gap-2 hover:bg-ink hover:text-paper"
      aria-label="Insertar emoji"
      aria-haspopup="dialog"
      :aria-expanded="open"
      aria-controls="comments-emoji-popover"
      data-emoji-trigger
      @click="toggle"
    >
      <CommentIcon name="smile" :size="16" />
      <span aria-hidden="true">Emoji</span>
    </button>

    <div
      v-if="open"
      id="comments-emoji-popover"
      class="absolute right-0 bottom-full mb-2 z-30 brutal-border brutal-shadow bg-paper p-2"
      role="dialog"
      aria-label="Selector de emojis"
      data-emoji-popover
    >
      <p v-if="loading" class="font-mono text-[11px] uppercase tracking-[0.12em] p-2">
        Cargando emojis…
      </p>
      <div
        ref="host"
        class="w-[320px] max-w-[calc(100vw-3rem)] h-[435px] max-h-[60vh] overflow-y-auto comments-scrollbar"
      />
    </div>
  </div>
</template>
