<script setup lang="ts">
import { computed } from 'vue';
import { useInjectedViewer } from '@/features/viewer/composables/useViewerState';
import { useViewerChromeVisible } from '@/features/viewer/composables/useViewerChromeVisible';

const props = defineProps<{
  prevChapterHref?: string | null;
  nextChapterHref?: string | null;
  prevChapterLabel?: string | null;
  nextChapterLabel?: string | null;
}>();

const state = useInjectedViewer();
const isChromeVisible = useViewerChromeVisible();

const cur = computed(() => state.currentIndex.value);
const total = computed(() => state.totalPages.value);
</script>

<template>
  <nav
    class="vp-chapterbar"
    :class="{ 'vp-chrome--hidden': !isChromeVisible }"
    aria-label="Navegación entre capítulos"
  >
    <a
      v-if="props.prevChapterHref"
      :href="props.prevChapterHref"
      class="vp-chapterbar__link"
      :aria-label="'Capítulo anterior: ' + (props.prevChapterLabel || '')"
      title="Capítulo anterior"
    >
      ‹ Anterior
    </a>
    <span class="vp-chapterbar__counter" aria-live="polite">{{ cur + 1 }}/{{ total }}</span>
    <a
      v-if="props.nextChapterHref"
      :href="props.nextChapterHref"
      class="vp-chapterbar__link"
      :aria-label="'Capítulo siguiente: ' + (props.nextChapterLabel || '')"
      title="Capítulo siguiente"
    >
      Siguiente ›
    </a>
  </nav>
</template>

<style scoped>
.vp-chapterbar {
  position: fixed;
  left: 50%;
  bottom: calc(12px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  box-shadow: 4px 4px 0 0 var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  transition: opacity 200ms ease;
}

.vp-chapterbar.vp-chrome--hidden {
  opacity: 0;
  pointer-events: none;
}

.vp-chapterbar__link {
  min-height: 44px;
  display: inline-grid;
  align-items: center;
  color: var(--color-ink);
  text-decoration: none;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}

.vp-chapterbar__link:hover {
  background: var(--color-ink);
  color: var(--color-paper);
}

.vp-chapterbar__counter {
  white-space: nowrap;
}
</style>
