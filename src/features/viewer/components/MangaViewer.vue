<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRecentManga } from '@/features/catalog/composables/useRecentMangas';
import { useViewerController } from '@/features/viewer/composables/useViewerController';
import { VIEWER_CONFIG, type ReadingMode } from '@/config/index.config';
import { generatePages } from '@/lib/page-placeholder';
import { createDriverTourEngine } from '@/features/viewer/tour/tour.driver';
import { useViewerTour } from '@/features/viewer/tour/useViewerTour';
import type { ViewerProps } from '@/types/viewer';
import ViewerHeader from './ViewerHeader.vue';
import ViewerStage from './ViewerStage.vue';
import ViewerIndicator from './ViewerIndicator.vue';
import ViewerControls from './ViewerControls.vue';
import ViewerChapterNav from './ViewerChapterNav.vue';
import ViewerFeedback from './ViewerFeedback.vue';
import ChatDock from '@/features/chat/components/ChatDock.vue';
import FragmentDock from '@/features/fragments/components/FragmentDock.vue';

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
    if (isActive) {
      autoScroll.setPanelOpen(false);
      autoScroll.pause('onboarding', false);
    } else {
      autoScroll.setPanelOpen(false);
    }
  },
  // The settings step is only honest if the panel is open while it points there.
  // On compact the panel fills most of the screen, so opening it would put the
  // popover on top of the very content it is describing.
  onStepReveal: (item) => {
    if (!item.openSettings) return;
    if (window.innerWidth < 768) return;
    autoScroll.setPanelOpen(true);
  },
});

// The tour owns first-run guidance; the settings panel replays it on demand.
watch(
  () => state.isOnboardingVisible.value,
  (requested) => {
    if (!requested) return;
    state.isOnboardingVisible.value = false;
    autoScroll.setPanelOpen(false);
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
      :manga-slug="props.mangaSlug"
      :chapter-title="props.chapterTitle"
      :chapter-number="props.chapterNumber"
      @close="onClose"
    />

    <main id="main" class="vp-stage-wrapper" tabindex="-1">
      <ViewerStage ref="stageComp" />
    </main>

    <footer class="vp-dock">
      <ViewerChapterNav
        :prev-chapter-href="props.prevChapterHref"
        :next-chapter-href="props.nextChapterHref"
        :prev-chapter-label="props.prevChapterLabel"
        :next-chapter-label="props.nextChapterLabel"
        :compact="state.mode.value !== 'cascade'"
      />

      <div class="vp-dock__bar">
        <ViewerIndicator />
        <ViewerControls />
        <FragmentDock
          :manga-slug="props.mangaSlug"
          :manga-title="props.mangaTitle"
          :chapter-number="props.chapterNumber"
          :chapter-title="props.chapterTitle"
          :user-id="props.userId"
          :username="props.userUsername ?? null"
        />
        <ChatDock
          v-if="props.userId"
          :manga-slug="props.mangaSlug"
          :manga-title="props.mangaTitle"
        />
      </div>
    </footer>

    <ViewerFeedback />
  </div>
</template>

<style scoped>
.vp-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--color-paper);
  color: var(--color-ink);
}

.vp-stage-wrapper {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--color-paper);
}

/* Two bands: chapter context above, page + settings below. */
.vp-dock {
  flex: 0 0 auto;
  background: var(--color-paper);
}

.vp-dock__bar {
  display: flex;
  align-items: stretch;
  border-top: 3px solid var(--color-ink);
}
</style>
