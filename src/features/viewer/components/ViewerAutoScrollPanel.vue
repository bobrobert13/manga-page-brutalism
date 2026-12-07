<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { useInjectedViewerAutoScroll } from '@/features/viewer/composables/useViewerAutoScroll';
import { useInjectedViewer } from '@/features/viewer/composables/useViewerState';
import { TOUR_REPLAY_LABEL } from '@/features/viewer/tour/tour.constants';
import {
  AUTO_SCROLL_CONFIG,
  AUTO_SCROLL_MOTION,
  VIEWER_ZOOM,
  type AutoScrollMotion,
} from '@/config/index.config';

const emit = defineEmits<{
  close: [];
}>();

const state = useInjectedViewer();
const autoScroll = useInjectedViewerAutoScroll();
const panelElement = ref<HTMLElement | null>(null);
const playButton = ref<HTMLButtonElement | null>(null);

const intervalSeconds = computed(() => autoScroll.intervalMs.value / 1_000);
const paceLabel = computed(() => {
  if (intervalSeconds.value <= 5) return 'Rápido';
  if (intervalSeconds.value >= 15) return 'Lento';
  return 'Normal';
});
const statusLabel = computed(() => {
  switch (autoScroll.status.value) {
    case 'playing':
      return 'AUTO · ACTIVO';
    case 'paused':
      return 'AUTO · PAUSADO';
    case 'completed':
      return 'AUTO · FIN';
    default:
      return 'AUTO · DETENIDO';
  }
});
const toggleLabel = computed(() =>
  autoScroll.isPlaying.value ? 'Pausar auto-scroll' : 'Iniciar auto-scroll'
);
const zoomLabel = computed(() => {
  if (state.zoom.value === VIEWER_ZOOM.out) return '−';
  if (state.zoom.value === VIEWER_ZOOM.in) return '+';
  return '1:1';
});

function setIntervalValue(event: Event): void {
  const input = event.target as HTMLInputElement;
  autoScroll.setIntervalMs(Number(input.value) * 1_000);
}

function setMotion(motion: AutoScrollMotion): void {
  autoScroll.setMotion(motion);
}

function close(): void {
  emit('close');
}

onMounted(() => {
  void nextTick(() => playButton.value?.focus());
});

defineExpose({ panelElement });
</script>

<template>
  <section
    id="vp-auto-scroll-panel"
    ref="panelElement"
    class="vp-panel"
    role="region"
    aria-labelledby="vp-panel-title"
    @keydown.escape.stop.prevent="close"
  >
    <header class="vp-panel__header">
      <div>
        <h2 id="vp-panel-title" class="vp-panel__title">Ajustes</h2>
        <p class="vp-panel__status">{{ statusLabel }}</p>
      </div>
      <button type="button" class="vp-panel__close" aria-label="Cerrar ajustes" @click="close">
        ×
      </button>
    </header>

    <button
      ref="playButton"
      type="button"
      class="vp-panel__play"
      :class="{ 'vp-panel__play--active': autoScroll.isPlaying.value }"
      :disabled="!autoScroll.isPlaying.value && !autoScroll.canPlay.value"
      :aria-pressed="autoScroll.isPlaying.value"
      @click="autoScroll.toggle()"
    >
      <span aria-hidden="true">{{ autoScroll.isPlaying.value ? 'Ⅱ' : '▶' }}</span>
      {{ toggleLabel }}
    </button>

    <div class="vp-panel__section">
      <div class="vp-panel__label-row">
        <label for="vp-auto-interval">Tiempo por página</label>
        <output for="vp-auto-interval">{{ intervalSeconds }} s · {{ paceLabel }}</output>
      </div>
      <input
        id="vp-auto-interval"
        class="vp-panel__range"
        type="range"
        :min="AUTO_SCROLL_CONFIG.minIntervalMs / 1_000"
        :max="AUTO_SCROLL_CONFIG.maxIntervalMs / 1_000"
        :step="AUTO_SCROLL_CONFIG.intervalStepMs / 1_000"
        :value="intervalSeconds"
        :aria-valuetext="intervalSeconds + ' segundos por página, ' + paceLabel"
        @input="setIntervalValue"
      />
    </div>

    <fieldset class="vp-panel__section">
      <legend>Movimiento</legend>
      <div class="vp-panel__segments">
        <button
          type="button"
          :aria-pressed="autoScroll.motion.value === AUTO_SCROLL_MOTION.direct"
          @click="setMotion(AUTO_SCROLL_MOTION.direct)"
        >
          Directo
        </button>
        <button
          type="button"
          :aria-pressed="autoScroll.motion.value === AUTO_SCROLL_MOTION.smooth"
          @click="setMotion(AUTO_SCROLL_MOTION.smooth)"
        >
          Suave
        </button>
      </div>
      <p v-if="autoScroll.prefersReducedMotion.value" class="vp-panel__notice" role="status">
        {{
          autoScroll.motion.value === AUTO_SCROLL_MOTION.smooth
            ? 'Movimiento suave activado manualmente.'
            : 'Tu sistema prefiere menos movimiento. Podés activar Suave manualmente.'
        }}
      </p>
    </fieldset>

    <fieldset class="vp-panel__section">
      <legend>Vista</legend>
      <div class="vp-panel__zoom">
        <button
          type="button"
          class="vp-panel__step"
          aria-label="Alejar"
          :disabled="state.zoom.value <= VIEWER_ZOOM.out"
          @click="state.zoomOut()"
        >
          <span class="vp-panel__glyph" aria-hidden="true">−</span>
          <span class="vp-panel__cell-label">Alejar</span>
        </button>
        <output class="vp-panel__zoom-value">{{ zoomLabel }}</output>
        <button
          type="button"
          class="vp-panel__step"
          aria-label="Acercar"
          :disabled="state.zoom.value >= VIEWER_ZOOM.in"
          @click="state.zoomIn()"
        >
          <span class="vp-panel__glyph" aria-hidden="true">+</span>
          <span class="vp-panel__cell-label">Acercar</span>
        </button>
      </div>
      <div class="vp-panel__grid">
        <button
          type="button"
          class="vp-panel__cell"
          :aria-pressed="state.isDark.value"
          :aria-label="'Tema: ' + (state.isDark.value ? 'oscuro' : 'claro')"
          @click="state.toggleTheme()"
        >
          <span class="vp-panel__glyph" aria-hidden="true">{{
            state.isDark.value ? '◑' : '◐'
          }}</span>
          <span class="vp-panel__cell-label">Tema</span>
        </button>
        <button
          type="button"
          class="vp-panel__cell"
          :aria-pressed="state.isFullscreen.value"
          :aria-label="
            state.isFullscreen.value ? 'Salir de pantalla completa' : 'Pantalla completa'
          "
          @click="state.toggleFullscreen()"
        >
          <span class="vp-panel__glyph" aria-hidden="true">⛶</span>
          <span class="vp-panel__cell-label">Pantalla</span>
        </button>
        <button
          type="button"
          class="vp-panel__cell"
          :disabled="!state.isZoomed.value"
          aria-label="Centrar: restablecer zoom"
          @click="state.resetZoom()"
        >
          <span class="vp-panel__glyph" aria-hidden="true">⤢</span>
          <span class="vp-panel__cell-label">Centrar</span>
        </button>
      </div>
    </fieldset>

    <fieldset class="vp-panel__section">
      <legend>Ayuda</legend>
      <button
        type="button"
        class="vp-panel__guide"
        :aria-label="`${TOUR_REPLAY_LABEL} · Repetir tour`"
        @click="state.requestTour()"
      >
        {{ TOUR_REPLAY_LABEL }} · Repetir tour
      </button>
    </fieldset>
  </section>
</template>

<style scoped>
.vp-panel {
  position: absolute;
  right: 0;
  /* Clears the dock bar so the last section is never cut by the viewport. */
  bottom: calc(100% + 14px);
  width: min(340px, calc(100vw - 24px));
  max-height: min(66vh, 500px);
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  box-shadow: 8px 8px 0 0 var(--color-red);
  font-family: var(--font-mono);
}

.vp-panel__header,
.vp-panel__label-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.vp-panel__header {
  align-items: flex-start;
  padding-bottom: 12px;
  border-bottom: 3px solid var(--color-ink);
}

.vp-panel__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1;
}

.vp-panel__status {
  margin: 4px 0 0;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  opacity: 0.65;
}

.vp-panel__close {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  font-size: 24px;
  font-weight: 900;
  line-height: 1;
  cursor: pointer;
}

.vp-panel__close:hover,
.vp-panel__close:focus-visible {
  background: var(--color-ink);
  color: var(--color-paper);
}

.vp-panel__play {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  margin-top: 12px;
  padding: 8px 12px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  box-shadow: 4px 4px 0 0 var(--color-ink);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  cursor: pointer;
}

.vp-panel__play--active {
  background: var(--color-red);
  color: var(--color-paper);
}

.vp-panel__play:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.vp-panel__section {
  min-width: 0;
  margin: 16px 0 0;
  padding: 0;
  border: 0;
}

.vp-panel__section label,
.vp-panel__section legend {
  padding: 0;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  opacity: 0.7;
}

.vp-panel__label-row output {
  font-size: 11px;
  white-space: nowrap;
}

.vp-panel__range {
  width: 100%;
  min-height: 44px;
  margin: 4px 0 0;
  accent-color: var(--color-red);
  cursor: pointer;
}

.vp-panel__segments {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-top: 8px;
  border: 3px solid var(--color-ink);
}

.vp-panel__segments button {
  min-height: 44px;
  padding: 8px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  border-left: 3px solid var(--color-ink);
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  cursor: pointer;
}

.vp-panel__segments button:first-child {
  border-left: 0;
}

.vp-panel__segments button[aria-pressed='true'] {
  background: var(--color-ink);
  color: var(--color-paper);
}

.vp-panel__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
}

/* Zoom is a range, so it reads as one control with two ends, not two toggles. */
.vp-panel__zoom {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: stretch;
  margin-top: 8px;
  border: 3px solid var(--color-ink);
}

.vp-panel__step {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 52px;
  padding: 6px 4px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  font: inherit;
  cursor: pointer;
}

.vp-panel__step:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.vp-panel__step:not(:disabled):hover,
.vp-panel__step:not(:disabled):focus-visible {
  background: var(--color-ink);
  color: var(--color-paper);
  outline: none;
}

.vp-panel__zoom-value {
  display: grid;
  place-items: center;
  padding: 0 10px;
  background: var(--color-yellow);
  color: var(--color-ink);
  border-left: 3px solid var(--color-ink);
  border-right: 3px solid var(--color-ink);
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.vp-panel__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 60px;
  padding: 8px 4px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  font: inherit;
  cursor: pointer;
}

.vp-panel__cell[aria-pressed='true'] {
  background: var(--color-ink);
  color: var(--color-paper);
}

.vp-panel__cell:hover:not([aria-pressed='true']) {
  background: var(--color-ink-alpha-08);
}

.vp-panel__glyph {
  font-size: 18px;
  line-height: 1;
}

.vp-panel__cell-label {
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.vp-panel__guide {
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px dashed var(--color-ink);
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  cursor: pointer;
}

.vp-panel__guide:hover,
.vp-panel__guide:focus-visible {
  background: var(--color-yellow);
}

.vp-panel__notice {
  margin: 8px 0 0;
  padding: 8px;
  background: var(--color-yellow);
  color: var(--color-ink);
  border: 2px solid var(--color-ink);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

@media (max-width: 479px) {
  .vp-panel {
    position: fixed;
    /* Inset by the shadow offset so the 6px block shadow is never clipped. */
    inset: auto 14px 14px;
    width: auto;
    max-height: min(76dvh, 560px);
    padding: 12px;
    box-shadow: 6px 6px 0 0 var(--color-red);
  }
}

@media (prefers-reduced-motion: reduce) {
  .vp-panel__play:hover:not(:disabled) {
    transform: none;
  }
}
</style>
