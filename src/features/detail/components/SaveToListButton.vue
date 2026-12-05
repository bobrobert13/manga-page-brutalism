<script setup lang="ts">
/**
 * SaveToListButton — toggles the title in the local reading list.
 * State is read on mount only; the list is a local enhancement until accounts
 * own it, so there is nothing to watch.
 */
import { ref } from 'vue';
import { readingList } from '@/features/catalog/composables/useReadingList';

const props = defineProps<{ scope: string; slug: string }>();

const saved = ref(readingList.isSaved(props.scope, props.slug));

function toggle(): void {
  saved.value = readingList.toggle(props.scope, props.slug);
}
</script>

<template>
  <button
    type="button"
    :aria-pressed="saved"
    class="flex-1 brutal-border py-3 font-mono text-xs uppercase tracking-[0.15em] bg-paper btn-invert"
    @click="toggle"
  >
    {{ saved ? 'Guardado' : 'Añadir' }}
  </button>
</template>
