<script setup lang="ts">
/**
 * ShareButton — native share when available, clipboard otherwise.
 *
 * The confirmation is announced through a polite live region so a keyboard or
 * screen-reader user gets the same feedback as the visual label swap.
 */
import { ref } from 'vue';

const props = defineProps<{ title: string; url: string }>();

type ShareNavigator = Navigator & {
  share?: (data: { title: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (value: string) => Promise<void> };
};

const confirmation = ref('');

async function share(): Promise<void> {
  const nav = navigator as ShareNavigator;

  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: props.title, url: props.url });
      return;
    } catch {
      // The user dismissed the native sheet; fall through to the copy path.
    }
  }

  try {
    await nav.clipboard?.writeText(props.url);
    confirmation.value = 'Copiado';
    window.setTimeout(() => (confirmation.value = ''), 2000);
  } catch {
    confirmation.value = 'No se pudo copiar';
  }
}
</script>

<template>
  <button
    type="button"
    class="flex-1 brutal-border py-3 font-mono text-xs uppercase tracking-[0.15em] bg-paper btn-invert"
    @click="share"
  >
    {{ confirmation || 'Compartir' }}
  </button>
  <span class="sr-only" role="status" aria-live="polite">{{ confirmation }}</span>
</template>
