<script setup lang="ts">
import { computed, ref } from 'vue';
import { ROUTES } from '@/config/index.config';
import { useInjectedViewer } from '@/features/viewer/composables/useViewerState';
import FragmentStudio from './FragmentStudio.vue';

const props = defineProps<{
  mangaSlug: string;
  mangaTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  userId?: string | null;
  username?: string | null;
}>();

const state = useInjectedViewer();
const isOpen = ref(false);
const triggerRef = ref<HTMLButtonElement | HTMLAnchorElement | null>(null);
const initialPage = ref(0);
const loginUrl = computed(() =>
  ROUTES.withRedirect(ROUTES.login, ROUTES.chapter(props.mangaSlug, props.chapterNumber))
);

function openStudio(): void {
  initialPage.value = state.currentIndex.value;
  isOpen.value = true;
}

function closeStudio(): void {
  isOpen.value = false;
  triggerRef.value?.focus();
}
</script>

<template>
  <div class="vp-fragment">
    <a
      v-if="!props.userId"
      ref="triggerRef"
      class="vp-fragment__btn"
      :href="loginUrl"
      aria-label="Crear fragmento (iniciar sesión)"
      title="Iniciá sesión para crear un fragmento"
    >
      <span class="vp-fragment__glyph" aria-hidden="true">✂</span>
      <span class="vp-fragment__label">Fragmento</span>
    </a>
    <button
      v-else
      ref="triggerRef"
      type="button"
      class="vp-fragment__btn"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      aria-label="Crear fragmento"
      title="Crear fragmento"
      @click="openStudio"
    >
      <span class="vp-fragment__glyph" aria-hidden="true">✂</span>
      <span class="vp-fragment__label">Fragmento</span>
    </button>

    <FragmentStudio
      v-if="isOpen"
      :pages="state.pages.value"
      :initial-page-index="initialPage"
      :manga-slug="props.mangaSlug"
      :manga-title="props.mangaTitle"
      :chapter-number="props.chapterNumber"
      :chapter-title="props.chapterTitle"
      :initial-username="props.username ?? null"
      @close="closeStudio"
    />
  </div>
</template>

<style scoped>
.vp-fragment {
  flex: 0 0 auto;
  display: flex;
  align-items: stretch;
}

.vp-fragment__btn {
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

.vp-fragment__btn:hover,
.vp-fragment__btn:focus-visible {
  background: var(--color-ink);
  color: var(--color-paper);
  outline: none;
}

.vp-fragment__glyph {
  font-size: 18px;
  line-height: 1;
}

.vp-fragment__label {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
</style>
