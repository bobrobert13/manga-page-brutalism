<script setup lang="ts">
/**
 * Settings entry point.
 *
 * The five floating buttons that used to sit over the artwork are now one
 * control in the bottom band. Everything they did lives inside the panel, so
 * the reader gains width and the tour has a single, stable anchor.
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useInjectedViewerAutoScroll } from '@/features/viewer/composables/useViewerAutoScroll';
import { useViewerChromeVisible } from '@/features/viewer/composables/useViewerChromeVisible';
import ViewerAutoScrollPanel from './ViewerAutoScrollPanel.vue';

const autoScroll = useInjectedViewerAutoScroll();
const isChromeVisible = useViewerChromeVisible();
const settingsButton = ref<HTMLButtonElement | null>(null);

function closePanel(restoreFocus = true): void {
  if (!autoScroll.isPanelOpen.value) return;
  autoScroll.setPanelOpen(false);
  if (restoreFocus) void nextTick(() => settingsButton.value?.focus());
}

function togglePanel(): void {
  autoScroll.setPanelOpen(!autoScroll.isPanelOpen.value);
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (!autoScroll.isPanelOpen.value) return;
  const target = event.target;
  if (!(target instanceof Node)) return;
  const panel = document.getElementById('vp-auto-scroll-panel');
  if (settingsButton.value?.contains(target) || panel?.contains(target)) return;
  closePanel(false);
}

onMounted(() => document.addEventListener('pointerdown', onDocumentPointerDown));
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  autoScroll.setPanelOpen(false);
});
</script>

<template>
  <div
    class="vp-settings"
    :class="{ 'vp-chrome--hidden': !isChromeVisible && !autoScroll.isPanelOpen.value }"
    data-tour="controls"
  >
    <button
      ref="settingsButton"
      type="button"
      class="vp-settings__btn"
      :class="{ 'vp-settings__btn--active': autoScroll.isPlaying.value }"
      aria-controls="vp-auto-scroll-panel"
      :aria-expanded="autoScroll.isPanelOpen.value"
      :aria-label="
        autoScroll.isPanelOpen.value ? 'Cerrar ajustes del visor' : 'Abrir ajustes del visor'
      "
      title="Ajustes (A para auto-scroll, Z zoom, T tema, F pantalla, ? guía)"
      @click="togglePanel"
    >
      <span class="vp-settings__glyph" aria-hidden="true">⚙</span>
      <span class="vp-settings__label">Ajustes</span>
    </button>

    <ViewerAutoScrollPanel v-if="autoScroll.isPanelOpen.value" @close="closePanel" />
  </div>
</template>

<style scoped>
.vp-settings {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: stretch;
}

.vp-settings__btn {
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

.vp-settings__btn:hover,
.vp-settings__btn:focus-visible {
  background: var(--color-ink);
  color: var(--color-paper);
  outline: none;
}

.vp-settings__btn--active {
  color: var(--color-red);
}

.vp-settings__btn[aria-expanded='true'] {
  background: var(--color-yellow);
  color: var(--color-ink);
}

.vp-settings__glyph {
  font-size: 18px;
  line-height: 1;
}

.vp-settings__label {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
</style>
