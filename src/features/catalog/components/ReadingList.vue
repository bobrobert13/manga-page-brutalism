<script setup lang="ts">
/**
 * ReadingList — local saved titles, resolved against the catalog passed by the
 * page. Unknown slugs are dropped so a stale storage entry cannot render a
 * broken card.
 */
import { computed } from 'vue';
import { ROUTES } from '@/config/index.config';
import { readingList } from '@/features/catalog/composables/useReadingList';
import type { Manga } from '@/types/manga';

const props = defineProps<{ scope: string; mangas: readonly Manga[] }>();

const saved = computed(() =>
  readingList
    .read(props.scope)
    .map((slug) => props.mangas.find((manga) => manga.slug === slug))
    .filter((manga): manga is Manga => manga !== undefined)
);
</script>

<template>
  <div v-if="saved.length === 0" class="text-center py-16">
    <p class="font-display text-2xl tracking-tighter">Sin títulos guardados</p>
    <p class="font-mono text-[11px] uppercase tracking-[0.2em] text-muted mt-2">
      Guardá una obra desde su ficha para verla acá.
    </p>
    <a
      :href="ROUTES.catalog"
      class="cta-primary inline-flex items-center gap-2 px-6 py-3 mt-6 font-display text-base"
    >
      Explorar catálogo <span aria-hidden="true">→</span>
    </a>
  </div>

  <ul v-else class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
    <li v-for="manga in saved" :key="manga.slug">
      <a
        :href="ROUTES.title(manga.slug)"
        class="group card-hover brutal-border bg-paper overflow-hidden block"
      >
        <div
          class="cover-frame aspect-[3/4] relative"
          :style="{ backgroundColor: manga.coverColor }"
        >
          <div :class="['absolute inset-0 pointer-events-none', `pat-${manga.coverPattern}`]" />
          <div class="absolute inset-0 grid place-items-center">
            <span class="font-display text-5xl text-white/20">{{ manga.acronym }}</span>
          </div>
        </div>
        <div class="p-3 md:p-4">
          <h2 class="font-display text-base md:text-xl leading-tight">{{ manga.title }}</h2>
          <p class="font-mono text-[10px] uppercase tracking-[0.15em] text-muted mt-0.5">
            {{ manga.author }}
          </p>
        </div>
      </a>
    </li>
  </ul>
</template>
