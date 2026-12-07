<script setup lang="ts">
import { useInjectedViewer } from '@/features/viewer/composables/useViewerState';
import { READING_MODE, ROUTES, type ReadingMode } from '@/config/index.config';

const props = defineProps<{
  mangaTitle: string;
  mangaSlug: string;
  chapterTitle: string;
  chapterNumber: number;
}>();

const emit = defineEmits<{
  close: [];
}>();

const state = useInjectedViewer();

const tabs: { id: ReadingMode; label: string }[] = [
  { id: READING_MODE.cascade, label: 'Cascada' },
  { id: READING_MODE.page, label: 'Página' },
  { id: READING_MODE.slider, label: 'Slider' },
];

function pickMode(mode: ReadingMode) {
  state.setMode(mode);
  state.showFeedback('Modo ' + mode);
}

function onTabKeydown(e: KeyboardEvent, idx: number) {
  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!dir) return;
  e.preventDefault();
  const next = tabs[(idx + dir + tabs.length) % tabs.length];
  pickMode(next.id);
  // Focus the newly-selected tab
  const btn = document.getElementById('vp-tab-' + next.id);
  btn?.focus();
}
</script>

<template>
  <header class="vp-header">
    <!-- Document heading: the chapter route has no other h1, and the crumb is
         navigation, not a title. Visually hidden so the chrome stays compact. -->
    <h1 class="sr-only">{{ props.mangaTitle }} — Cap. {{ props.chapterNumber }}</h1>

    <nav class="vp-header__crumb" aria-label="Ruta del capítulo">
      <a class="vp-header__crumb-link" :href="ROUTES.catalog">Biblioteca</a>
      <span class="vp-header__crumb-sep" aria-hidden="true">/</span>
      <a
        class="vp-header__crumb-link vp-header__crumb-link--title"
        :href="ROUTES.title(props.mangaSlug)"
      >
        {{ props.mangaTitle }}
      </a>
      <span class="vp-header__crumb-sep" aria-hidden="true">/</span>
      <span class="vp-header__crumb-current" aria-current="page">
        Cap. {{ props.chapterNumber }}
      </span>
    </nav>

    <div class="vp-header__tabs" role="tablist" aria-label="Modo de lectura" data-tour="modes">
      <button
        v-for="(tab, i) in tabs"
        :key="tab.id"
        :id="'vp-tab-' + tab.id"
        type="button"
        role="tab"
        :aria-selected="state.mode.value === tab.id"
        :tabindex="state.mode.value === tab.id ? 0 : -1"
        @click="pickMode(tab.id)"
        @keydown="onTabKeydown($event, i)"
      >
        {{ tab.label }}
      </button>
    </div>

    <button
      type="button"
      class="vp-header__close"
      aria-label="Cerrar visor y volver atrás"
      title="Cerrar (Esc)"
      data-tour="close"
      @click="emit('close')"
    >
      Cerrar
    </button>
  </header>
</template>

<style scoped>
.vp-header {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  /* Height is content-driven: the crumb wraps to its own row on small screens,
     and a fixed min-height left it overlapping the artwork. */
  background: var(--color-paper);
  border-bottom: 3px solid var(--color-ink);
  transition:
    background-color 200ms ease,
    color 200ms ease;
}

.vp-header__crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink);
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.vp-header__crumb-link,
.vp-header__crumb-current {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vp-header__crumb-link {
  color: var(--color-ink);
  text-decoration: none;
  text-underline-offset: 3px;
}

.vp-header__crumb-link--title {
  font-family: var(--font-display);
  font-size: 12px;
  letter-spacing: -0.01em;
  flex: 0 1 auto;
}

.vp-header__crumb-link:hover,
.vp-header__crumb-link:focus-visible {
  text-decoration: underline;
  text-decoration-thickness: 2px;
}

.vp-header__crumb-sep {
  opacity: 0.4;
  flex: 0 0 auto;
}

.vp-header__crumb-current {
  flex: 0 0 auto;
  opacity: 0.75;
}

.vp-header__tabs {
  display: inline-flex;
  flex: 0 0 auto;
  border: 3px solid var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.18em;
}
.vp-header__tabs [role='tab'] {
  appearance: none;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 0;
  border-left: 3px solid var(--color-ink);
  padding: 8px 12px;
  min-width: 44px;
  min-height: 44px;
  cursor: pointer;
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}
.vp-header__tabs [role='tab']:first-child {
  border-left: 0;
}
.vp-header__tabs [role='tab'][aria-selected='true'] {
  background: var(--color-ink);
  color: var(--color-paper);
}
.vp-header__tabs [role='tab']:hover:not([aria-selected='true']) {
  background: var(--color-ink-alpha-08);
}

.vp-header__close {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
  padding: 8px 12px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}
.vp-header__close:hover {
  background: var(--color-ink);
  color: var(--color-paper);
}

@media (max-width: 767px) {
  .vp-header {
    flex-wrap: wrap;
    padding: 6px 8px;
    gap: 6px;
  }

  /* The breadcrumb earns its own row on small screens: it is the only way back
     to the library and to the title, so hiding it removed navigation entirely. */
  .vp-header__crumb {
    order: 2;
    flex: 1 0 100%;
    padding: 0 2px 2px;
    font-size: 10px;
  }

  .vp-header__crumb-link--title {
    font-size: 11px;
  }

  .vp-header__tabs {
    order: 1;
    flex: 1 1 auto;
  }

  .vp-header__close {
    order: 1;
  }
}

@media (min-width: 480px) and (max-width: 767px) {
  .vp-header {
    padding: 8px 12px;
  }
}

@media (min-width: 480px) {
  .vp-header {
    padding: 8px 16px;
  }
}

@media (min-width: 768px) {
  .vp-header__tabs [role='tab'] {
    padding: 10px 16px;
  }
}
</style>
