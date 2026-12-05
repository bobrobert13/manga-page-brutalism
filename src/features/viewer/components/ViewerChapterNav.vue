<script setup lang="ts">
const props = defineProps<{
  prevChapterHref?: string | null;
  nextChapterHref?: string | null;
  prevChapterLabel?: string | null;
  nextChapterLabel?: string | null;
  /**
   * In page and slider modes the page controls are what the reader touches, so
   * the chapter row gives up room instead of competing with them.
   */
  compact?: boolean;
}>();
</script>

<template>
  <nav
    class="vp-chapters"
    :class="{ 'vp-chapters--compact': props.compact }"
    aria-label="Navegación entre capítulos"
    data-tour="chapter"
  >
    <a
      v-if="props.prevChapterHref"
      :href="props.prevChapterHref"
      class="vp-chapters__link"
      :aria-label="'Capítulo anterior: ' + (props.prevChapterLabel || '')"
    >
      <span class="vp-chapters__arrow" aria-hidden="true">‹</span>
      <span class="vp-chapters__label">{{ props.prevChapterLabel || 'Anterior' }}</span>
    </a>
    <span v-else class="vp-chapters__link vp-chapters__link--empty">
      <span class="vp-chapters__arrow" aria-hidden="true">‹</span>
      <span class="vp-chapters__label">Sin anterior</span>
    </span>

    <a
      v-if="props.nextChapterHref"
      :href="props.nextChapterHref"
      class="vp-chapters__link vp-chapters__link--next"
      :aria-label="'Capítulo siguiente: ' + (props.nextChapterLabel || '')"
    >
      <span class="vp-chapters__label">{{ props.nextChapterLabel || 'Siguiente' }}</span>
      <span class="vp-chapters__arrow" aria-hidden="true">›</span>
    </a>
    <span v-else class="vp-chapters__link vp-chapters__link--next vp-chapters__link--empty">
      <span class="vp-chapters__label">Sin siguiente</span>
      <span class="vp-chapters__arrow" aria-hidden="true">›</span>
    </span>
  </nav>
</template>

<style scoped>
.vp-chapters {
  display: flex;
  align-items: stretch;
  gap: 0;
  border-top: 3px solid var(--color-ink);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

/* Real 44px targets: the previous arrows were 6x20px and read as broken. */
.vp-chapters__link {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: var(--vp-chapter-row, 44px);
  padding: 0 14px;
  color: var(--color-ink);
  text-decoration: none;
  transition: background-color 120ms ease;
}

.vp-chapters__link--next {
  justify-content: flex-end;
  border-left: 3px solid var(--color-ink);
}

.vp-chapters__link:not(.vp-chapters__link--empty):hover,
.vp-chapters__link:not(.vp-chapters__link--empty):focus-visible {
  background: var(--color-ink);
  color: var(--color-paper);
  outline: none;
}

.vp-chapters__link--empty {
  color: var(--color-muted);
  pointer-events: none;
}

.vp-chapters__arrow {
  flex: 0 0 auto;
  font-size: 20px;
  line-height: 1;
  letter-spacing: 0;
}

.vp-chapters__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Page and slider modes own the touch target there, so this row stays a thin
   context strip: still tappable, no longer taking half the dock. */
.vp-chapters--compact .vp-chapters__link {
  min-height: 38px;
  padding: 0 12px;
}

.vp-chapters--compact .vp-chapters__arrow {
  font-size: 16px;
}

@media (min-width: 480px) {
  .vp-chapters {
    font-size: 11px;
  }

  .vp-chapters__link {
    padding: 0 20px;
  }
}
</style>
