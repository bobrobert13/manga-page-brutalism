<script setup lang="ts">
import { computed, ref } from 'vue';
import { useInjectedViewer } from '@/features/viewer/composables/useViewerState';
import { useViewerChromeVisible } from '@/features/viewer/composables/useViewerChromeVisible';
import { READING_MODE } from '@/config/index.config';

const state = useInjectedViewer();
const isChromeVisible = useViewerChromeVisible();

const total = computed(() => state.totalPages.value);
const cur = computed(() => state.currentIndex.value);
const progress = computed(() => {
  if (total.value === 0) return 0;
  return ((cur.value + 1) / total.value) * 100;
});

const chipRef = ref<HTMLButtonElement | null>(null);

function goPage(n: number) {
  const clamped = Math.max(0, Math.min(n, total.value - 1));
  if (clamped !== cur.value) state.goToPage(clamped);
}

function onChipKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault();
    goPage(cur.value - 1);
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault();
    goPage(cur.value + 1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    goPage(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    goPage(total.value - 1);
  }
}

const isCascade = computed(() => state.mode.value === READING_MODE.cascade);
</script>

<template>
  <nav
    :data-mode="state.mode.value"
    :aria-label="'Selector de página, modo ' + state.mode.value"
    aria-live="polite"
    aria-atomic="true"
    class="vp-indicator"
    :class="{ 'vp-chrome--hidden': !isChromeVisible }"
  >
    <!-- Screen-reader-only page announcement (forces re-announce on change) -->
    <span class="sr-only" aria-live="polite">Página {{ cur + 1 }} de {{ total }}</span>

    <button
      v-if="!isCascade"
      type="button"
      class="vp-indicator__nav"
      data-nav="prev"
      aria-label="Página anterior"
      :disabled="cur === 0"
      @click="goPage(cur - 1)"
    >
      ◀
    </button>

    <!-- Cascade advances by scrolling, so the chip becomes a readout rather
         than an empty bar with a hairline floating in it. -->
    <div v-if="isCascade" class="vp-indicator__chip vp-indicator__chip--readout">
      <span class="vp-indicator__chip-label">
        <span class="vp-indicator__cur">{{ cur + 1 }}</span>
        <span aria-hidden="true">/</span>
        <span class="vp-indicator__tot">{{ total }}</span>
      </span>
      <span class="vp-indicator__chip-bar" aria-hidden="true">
        <span class="vp-indicator__chip-fill" :style="{ width: progress + '%' }" />
      </span>
    </div>

    <button
      v-else
      ref="chipRef"
      type="button"
      class="vp-indicator__chip"
      :aria-label="
        'Página actual ' + (cur + 1) + ' de ' + total + '. Activar para escuchar posición.'
      "
      @keydown="onChipKeydown"
    >
      <span class="vp-indicator__chip-label">
        <span class="vp-indicator__cur">{{ cur + 1 }}</span>
        <span aria-hidden="true">/</span>
        <span class="vp-indicator__tot">{{ total }}</span>
      </span>
      <span class="vp-indicator__chip-bar" aria-hidden="true">
        <span class="vp-indicator__chip-fill" :style="{ width: progress + '%' }" />
      </span>
    </button>

    <button
      v-if="!isCascade"
      type="button"
      class="vp-indicator__nav"
      data-nav="next"
      aria-label="Página siguiente"
      :disabled="cur >= total - 1"
      @click="goPage(cur + 1)"
    >
      ▶
    </button>
  </nav>
</template>

<style scoped>
.vp-indicator {
  display: flex;
  flex: 1 1 auto;
  align-items: stretch;
  gap: 0;
  min-width: 0;
  padding: 0;
  background: var(--color-paper);
  border-top: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  transition: opacity 200ms ease;
}

.vp-indicator.vp-chrome--hidden {
  opacity: 0;
  pointer-events: none;
}

/* Cascade has no page-step buttons, so the readout keeps the bar legible. */
.vp-indicator__chip--readout {
  cursor: default;
  border-right: 0;
}

.vp-indicator__chip--readout:hover {
  background: var(--color-paper);
}

.vp-indicator__nav {
  appearance: none;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  border-right: 3px solid var(--color-ink);
  width: 48px;
  min-height: 48px;
  display: grid;
  place-items: center;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  flex: 0 0 auto;
}
.vp-indicator__nav:hover:not([disabled]) {
  background: var(--color-ink);
  color: var(--color-paper);
}
.vp-indicator__nav[disabled] {
  opacity: 0.35;
  cursor: not-allowed;
}

.vp-indicator__chip {
  flex: 1 1 auto;
  appearance: none;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 6px 12px;
  min-height: 48px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  border-right: 3px solid var(--color-ink);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  cursor: pointer;
  text-align: left;
}
.vp-indicator__chip:hover {
  background: var(--color-ink-alpha-08);
}

.vp-indicator__chip-label {
  flex: 0 0 auto;
  white-space: nowrap;
}
.vp-indicator__chip-bar {
  flex: 1 1 auto;
  position: relative;
  height: 8px;
  background: var(--color-ink-alpha-08);
  border: 2px solid var(--color-ink);
}
.vp-indicator__chip-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--color-ink);
  transition: width 220ms ease;
}

@media (max-width: 479px) {
  .vp-indicator__chip {
    padding: 4px 10px;
    font-size: 11px;
    gap: 8px;
  }
  .vp-indicator__chip-bar {
    height: 6px;
  }
  .vp-indicator__nav {
    width: 44px;
    min-height: 48px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .vp-indicator__edge-fill,
  .vp-indicator__chip-fill {
    transition: none;
  }
}
</style>
