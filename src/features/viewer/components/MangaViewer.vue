<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRecentManga } from '@/features/catalog/composables/useRecentMangas';
import { useViewerController } from '@/features/viewer/composables/useViewerController';
import { VIEWER_CONFIG, type ReadingMode } from '@/config/index.config';
import { generatePages } from '@/features/viewer/lib/page-placeholder';
import { createDriverTourEngine } from '@/features/viewer/tour/tour.driver';
import { useViewerTour } from '@/features/viewer/tour/useViewerTour';
import type { ViewerProps } from '@/types/viewer';
import ViewerHeader from './ViewerHeader.vue';
import ViewerStage from './ViewerStage.vue';
import ViewerIndicator from './ViewerIndicator.vue';
import ViewerControls from './ViewerControls.vue';
import ViewerFeedback from './ViewerFeedback.vue';

const props = withDefaults(defineProps<ViewerProps>(), {
  initialMode: VIEWER_CONFIG.defaultMode,
  storageKey: 'default',
  chapterPosition: 1,
  chapterTotal: 0,
});

const emit = defineEmits<{
  close: [];
}>();

// Generate placeholder SVGs
const pages = generatePages(
  props.totalPages,
  props.coverColor,
  props.coverPattern,
  props.acronym,
  props.mangaTitle + ' — ' + props.chapterTitle
);

// Stage ref for gestures — ViewerStage exposes { stageElement }
const stageComp = ref<InstanceType<typeof ViewerStage> | null>(null);
const stageElement = computed(() => stageComp.value?.stageElement ?? null);
const { state, autoScroll } = useViewerController({
  pages,
  initialMode: props.initialMode as ReadingMode,
  storageKey: props.storageKey,
  stageElement,
});
useRecentManga(props.userId, props.recentManga, props.chapterNumber);

const tour = useViewerTour({
  state,
  context: {
    mangaTitle: props.mangaTitle,
    chapterNumber: props.chapterNumber,
    chapterPosition: props.chapterPosition,
    chapterTotal: props.chapterTotal,
    hasChapterNav: Boolean(props.prevChapterHref || props.nextChapterHref),
  },
  createEngine: createDriverTourEngine,
  onActiveChange: (isActive) => {
    if (isActive) autoScroll.pause('onboarding', false);
  },
});

// The tour owns first-run guidance; the controls replay it on demand.
watch(
  () => state.isOnboardingVisible.value,
  (requested) => {
    if (!requested) return;
    state.isOnboardingVisible.value = false;
    tour.start();
  }
);

function onClose() {
  if (history.length > 1) history.back();
  else emit('close');
}
</script>

<template>
  <div class="vp-shell">
    <ViewerHeader
      :manga-title="props.mangaTitle"
      :chapter-title="props.chapterTitle"
      :chapter-number="props.chapterNumber"
      :prev-chapter-href="props.prevChapterHref"
      :next-chapter-href="props.nextChapterHref"
      :prev-chapter-label="props.prevChapterLabel"
      :next-chapter-label="props.nextChapterLabel"
      @close="onClose"
    />

    <main id="stage" class="vp-stage-wrapper" tabindex="-1">
      <span class="vp-stage__counter" aria-hidden="true">
        {{ state.currentIndex.value + 1 }}/{{ state.totalPages.value }}
      </span>
      <ViewerStage ref="stageComp" />
    </main>

    <ViewerIndicator />
    <ViewerControls />
    <ViewerFeedback />
  </div>
</template>

<style scoped>
.vp-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--color-paper);
  color: var(--color-ink);
}

.vp-stage-wrapper {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--color-paper);
}

.vp-stage__counter {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 5;
  padding: 4px 10px;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  box-shadow: 3px 3px 0 0 var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.18em;
}
</style>
